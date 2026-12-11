
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import pdf from "pdf-parse";
import { z } from "zod";

import { config } from "./config";
import { pool, initDb } from "./db";
import { AuthRequest, requireAuth, signToken } from "./auth";
import { askDocuments, indexPages } from "./rag";

// --------------------------------------------------
// EXPRESS APPLICATION
// --------------------------------------------------

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: config.webOrigin,
    credentials: false,
  })
);

app.use(express.json({ limit: "1mb" }));

app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// --------------------------------------------------
// FILE UPLOAD CONFIGURATION
// --------------------------------------------------

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: config.maxFileMb * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_req, file, cb) => {
    const valid =
      file.mimetype === "application/pdf" &&
      file.originalname.toLowerCase().endsWith(".pdf");

    if (!valid) {
      return cb(null, false);
    }

    return cb(null, true);
  },
});

// --------------------------------------------------
// HEALTH CHECK
// --------------------------------------------------

app.get("/health", (_req: Request, res: Response) => {
  return res.json({
    status: "ok",
    service: "documind-api",
  });
});

// --------------------------------------------------
// USER SIGNUP
// --------------------------------------------------

app.post(
  "/auth/signup",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = z
        .object({
          email: z.string().email().max(254),
          password: z.string().min(10).max(100),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error:
            "Enter a valid email and a password of at least 10 characters.",
        });
      }

      const email = parsed.data.email.toLowerCase().trim();
      const hash = await bcrypt.hash(parsed.data.password, 12);
      const id = randomUUID();

      await pool.query(
        `INSERT INTO users(id, email, password_hash)
         VALUES($1, $2, $3)`,
        [id, email, hash]
      );

      return res.status(201).json({
        token: signToken(id),
        user: { id, email },
      });
    } catch (error: any) {
      if (error.code === "23505") {
        return res.status(409).json({
          error: "An account with this email already exists.",
        });
      }

      return next(error);
    }
  }
);

// --------------------------------------------------
// USER LOGIN
// --------------------------------------------------

app.post(
  "/auth/login",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = z
        .object({
          email: z.string().email(),
          password: z.string().min(1),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: "Enter your email and password.",
        });
      }

      const result = await pool.query(
        `SELECT id, email, password_hash
         FROM users
         WHERE email = $1`,
        [parsed.data.email.toLowerCase().trim()]
      );

      const user = result.rows[0];

      if (
        !user ||
        !(await bcrypt.compare(
          parsed.data.password,
          user.password_hash
        ))
      ) {
        return res.status(401).json({
          error: "Email or password is incorrect.",
        });
      }

      return res.json({
        token: signToken(user.id),
        user: {
          id: user.id,
          email: user.email,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

app.use(requireAuth);

// --------------------------------------------------
// CURRENT USER
// --------------------------------------------------

app.get(
  "/me",
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await pool.query(
        `SELECT id, email
         FROM users
         WHERE id = $1`,
        [req.userId]
      );

      if (!result.rows[0]) {
        return res.status(404).json({
          error: "Account not found.",
        });
      }

      return res.json({
        user: result.rows[0],
      });
    } catch (error) {
      return next(error);
    }
  }
);

// --------------------------------------------------
// GET USER DOCUMENTS
// --------------------------------------------------

app.get(
  "/documents",
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await pool.query(
        `SELECT
           d.id,
           d.filename,
           d.size_bytes,
           d.page_count,
           d.status,
           d.created_at,
           d.updated_at,
           (
             SELECT COUNT(*)
             FROM chunks c
             WHERE c.document_id = d.id
           ) AS chunk_count
         FROM documents d
         WHERE d.user_id = $1
         ORDER BY d.updated_at DESC`,
        [req.userId]
      );

      return res.json({
        documents: result.rows,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// --------------------------------------------------
// PDF UPLOAD AND PROCESSING
// --------------------------------------------------

app.post(
  "/documents",
  upload.single("file"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    let storedPath = "";

    try {
      if (!req.file) {
        return res.status(400).json({
          error: "Choose a valid PDF file to upload.",
        });
      }

      // Extract PDF text page by page.
      const parsedPdf = await pdf(req.file.buffer, {
        pagerender: async (pageData: any) => {
          const textContent = await pageData.getTextContent({
            normalizeWhitespace: true,
          });

          let pageText = "";
          let previousY: number | undefined;

          for (const item of textContent.items as Array<any>) {
            if (!item.str) continue;

            const y = item.transform?.[5] as
              | number
              | undefined;

            if (
              previousY !== undefined &&
              y !== undefined &&
              Math.abs(previousY - y) > 3
            ) {
              pageText += "\n";
            }

            pageText += `${item.str} `;
            previousY = y;
          }

          return `${pageText}\f`;
        },
      } as any);

      const pages = parsedPdf.text
        .split(/\f/)
        .map((page) => page.trim());

      const pageCount = Math.max(
        parsedPdf.numpages || 0,
        pages.length
      );

      if (!pages.some((page) => page.length > 20)) {
        return res.status(422).json({
          error:
            "No readable text was found in this PDF. Scanned PDFs need OCR before they can be searched.",
        });
      }

      const id = randomUUID();
      const storageName = `${req.userId}-${id}.pdf`;

      storedPath = path.join(
        config.storageDir,
        storageName
      );

      // Store PDF privately.
      await fs.writeFile(
        storedPath,
        req.file.buffer,
        {
          flag: "wx",
          mode: 0o600,
        }
      );

      // Create the new document record.
      await pool.query(
        `INSERT INTO documents(
           id,
           user_id,
           filename,
           size_bytes,
           storage_name,
           status,
           page_count
         )
         VALUES($1, $2, $3, $4, $5, 'processing', $6)`,
        [
          id,
          req.userId,
          req.file.originalname,
          req.file.size,
          storageName,
          pageCount,
        ]
      );

      try {
        // Generate and save embeddings.
        const chunks = await indexPages(
          id,
          req.userId!,
          pages
        );

        await pool.query(
          `UPDATE documents
           SET status = 'ready',
               updated_at = NOW()
           WHERE id = $1 AND user_id = $2`,
          [id, req.userId]
        );

        // Delete older versions only after successful indexing.
        const old = await pool.query(
          `DELETE FROM documents
           WHERE user_id = $1
             AND filename = $2
             AND id <> $3
           RETURNING storage_name`,
          [
            req.userId,
            req.file.originalname,
            id,
          ]
        );

        for (const item of old.rows) {
          await fs
            .unlink(
              path.join(config.storageDir, item.storage_name)
            )
            .catch(() => {});
        }

        return res.status(201).json({
          document: {
            id,
            filename: req.file.originalname,
            page_count: pageCount,
            chunk_count: chunks,
            status: "ready",
          },
        });
      } catch (error) {
        await pool.query(
          `DELETE FROM documents
           WHERE id = $1 AND user_id = $2`,
          [id, req.userId]
        );

        await fs.unlink(storedPath).catch(() => {});
        storedPath = "";

        throw error;
      }
    } catch (error) {
      if (storedPath) {
        await fs.unlink(storedPath).catch(() => {});
      }

      return next(error);
    }
  }
);

// --------------------------------------------------
// DOWNLOAD DOCUMENT
// --------------------------------------------------

app.get(
  "/documents/:id/file",
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await pool.query(
        `SELECT filename, storage_name
         FROM documents
         WHERE id = $1 AND user_id = $2`,
        [req.params.id, req.userId]
      );

      if (!result.rows[0]) {
        return res.status(404).json({
          error: "Document not found.",
        });
      }

      const filePath = path.join(
        config.storageDir,
        result.rows[0].storage_name
      );

      res.setHeader("Content-Type", "application/pdf");

      res.setHeader(
        "Content-Disposition",
        `attachment; filename*=UTF-8''${encodeURIComponent(
          result.rows[0].filename
        )}`
      );

      return res.sendFile(filePath);
    } catch (error) {
      return next(error);
    }
  }
);

// --------------------------------------------------
// DELETE DOCUMENT
// --------------------------------------------------

app.delete(
  "/documents/:id",
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await pool.query(
        `DELETE FROM documents
         WHERE id = $1 AND user_id = $2
         RETURNING storage_name`,
        [req.params.id, req.userId]
      );

      if (!result.rows[0]) {
        return res.status(404).json({
          error: "Document not found.",
        });
      }

      await fs
        .unlink(
          path.join(
            config.storageDir,
            result.rows[0].storage_name
          )
        )
        .catch(() => {});

      return res.json({
        success: true,
        message: "Document and indexed content deleted.",
      });
    } catch (error) {
      return next(error);
    }
  }
);

// --------------------------------------------------
// CHAT WITH DOCUMENTS - RAG
// --------------------------------------------------

app.post(
  "/chat",
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = z
        .object({
          question: z.string().trim().min(3).max(2000),
          documentId: z.string().uuid().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error:
            "Enter a question between 3 and 2,000 characters.",
        });
      }

      const count = await pool.query(
        `SELECT COUNT(*)
         FROM documents
         WHERE user_id = $1 AND status = 'ready'`,
        [req.userId]
      );

      if (Number(count.rows[0].count) === 0) {
        return res.status(400).json({
          error: "Upload a document before asking a question.",
        });
      }

      // Verify selected document ownership.
      if (parsed.data.documentId) {
        const owned = await pool.query(
          `SELECT 1
           FROM documents
           WHERE id = $1
             AND user_id = $2
             AND status = 'ready'`,
          [parsed.data.documentId, req.userId]
        );

        if (!owned.rowCount) {
          return res.status(404).json({
            error: "Selected document was not found.",
          });
        }
      }

      const result = await askDocuments(
        req.userId!,
        parsed.data.question,
        parsed.data.documentId
      );

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  }
);

// --------------------------------------------------
// CENTRAL ERROR HANDLER
// --------------------------------------------------

app.use(
  (
    error: any,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    console.error(
      "API error:",
      error?.message || error
    );

    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        error:
          error.code === "LIMIT_FILE_SIZE"
            ? `PDF must be smaller than ${config.maxFileMb} MB.`
            : "Upload failed.",
      });
    }

    if (error?.message?.includes("Only PDF")) {
      return res.status(400).json({
        error: error.message,
      });
    }

    return res.status(500).json({
      error: "Something went wrong. Please try again.",
    });
  }
);

// --------------------------------------------------
// SERVER INITIALIZATION
// --------------------------------------------------

async function bootstrap(): Promise<void> {
  // Create private storage directory.
  await fs.mkdir(config.storageDir, {
    recursive: true,
  });

  // Initialize database before starting the API.
  await initDb();

  app.listen(config.port, () => {
    console.log(
      `DocuMind API listening on port ${config.port}`
    );
  });
}

bootstrap().catch((error: unknown) => {
  console.error(
    "Failed to start API:",
    error
  );

  process.exit(1);
});
