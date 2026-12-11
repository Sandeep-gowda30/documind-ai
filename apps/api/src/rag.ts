
import { randomUUID } from "node:crypto";
import { pool } from "./db";
import { embedText, generateGroundedAnswer } from "./ai";

// --------------------------------------------------
// TEXT SANITIZATION
// Remove NULL bytes and invalid control characters
// before saving extracted PDF text in PostgreSQL.
// --------------------------------------------------

function sanitizeText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\uFEFF/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// --------------------------------------------------
// COSINE SIMILARITY
// --------------------------------------------------

function cosine(a: number[], b: number[]): number {
  if (
    !Array.isArray(a) ||
    !Array.isArray(b) ||
    a.length === 0 ||
    a.length !== b.length
  ) {
    return 0;
  }

  let dot = 0;
  let aa = 0;
  let bb = 0;

  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) {
      return 0;
    }

    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }

  const denominator = Math.sqrt(aa) * Math.sqrt(bb);

  if (!denominator) return 0;

  return dot / denominator;
}

// --------------------------------------------------
// TEXT CHUNKING
// Preserve paragraphs, sentences and word boundaries.
// --------------------------------------------------

export function splitIntoChunks(
  text: string,
  maxChars = 1100,
  overlap = 160
): string[] {
  const clean = sanitizeText(text);

  if (!clean) return [];

  if (
    !Number.isInteger(maxChars) ||
    !Number.isInteger(overlap) ||
    maxChars < 100 ||
    overlap < 0 ||
    overlap >= maxChars
  ) {
    throw new Error("Invalid text chunking configuration.");
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + maxChars, clean.length);

    if (end < clean.length) {
      const candidates = [
        clean.lastIndexOf("\n\n", end),
        clean.lastIndexOf("\n", end),
        clean.lastIndexOf(". ", end),
        clean.lastIndexOf("? ", end),
        clean.lastIndexOf("! ", end),
        clean.lastIndexOf(" ", end),
      ];

      const boundary = Math.max(...candidates);

      if (boundary > start + maxChars * 0.6) {
        end = boundary + 1;
      }
    }

    const part = clean.slice(start, end).trim();

    if (part) {
      chunks.push(part);
    }

    if (end >= clean.length) break;

    // Preserve overlap while avoiding partial first words.
    let nextStart = Math.max(start + 1, end - overlap);

    while (
      nextStart < clean.length &&
      !/\s/.test(clean[nextStart])
    ) {
      nextStart++;
    }

    // Guarantee forward progress.
    if (nextStart <= start || nextStart >= clean.length) {
      nextStart = end;
    }

    start = nextStart;
  }

  return chunks;
}

// --------------------------------------------------
// DOCUMENT INDEXING
// Store sanitized page-level chunks and embeddings.
// --------------------------------------------------

export async function indexPages(
  documentId: string,
  userId: string,
  pages: string[]
): Promise<number> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    let chunkIndex = 0;

    for (let p = 0; p < pages.length; p++) {
      // Sanitize extracted PDF text before chunking.
      const cleanPage = sanitizeText(pages[p]);

      if (!cleanPage) continue;

      const parts = splitIntoChunks(cleanPage);

      for (const content of parts) {
        // Final safeguard before PostgreSQL insertion.
        const safeContent = sanitizeText(content);

        if (!safeContent) continue;

        const embedding = await embedText(
          safeContent,
          "RETRIEVAL_DOCUMENT"
        );

        if (
          !Array.isArray(embedding) ||
          embedding.length === 0 ||
          !embedding.every(
            (value) =>
              typeof value === "number" &&
              Number.isFinite(value)
          )
        ) {
          throw new Error(
            `Invalid embedding generated for page ${p + 1}.`
          );
        }

        await client.query(
          `INSERT INTO chunks(
             id,
             document_id,
             user_id,
             page_number,
             chunk_index,
             content,
             embedding
           )
           VALUES($1, $2, $3, $4, $5, $6, $7::jsonb)`,
          [
            randomUUID(),
            documentId,
            userId,
            p + 1,
            chunkIndex++,
            safeContent,
            JSON.stringify(embedding),
          ]
        );
      }
    }

    await client.query("COMMIT");

    return chunkIndex;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// --------------------------------------------------
// LEXICAL SEARCH
// Keyword matching to complement semantic retrieval.
// --------------------------------------------------

function lexicalScore(
  question: string,
  content: string
): number {
  const terms = [
    ...new Set(
      question.toLowerCase().match(/[a-z0-9]{2,}/g) || []
    ),
  ];

  if (!terms.length) return 0;

  const haystack = content.toLowerCase();

  const matched = terms.filter((term) =>
    haystack.includes(term)
  ).length;

  return matched / terms.length;
}

// --------------------------------------------------
// EMBEDDING PARSER
// PostgreSQL JSONB can return an array or string.
// --------------------------------------------------

function parseEmbedding(value: unknown): number[] {
  let parsed = value;

  if (typeof parsed === "string") {
    parsed = JSON.parse(parsed);
  }

  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    !parsed.every(
      (item) =>
        typeof item === "number" &&
        Number.isFinite(item)
    )
  ) {
    throw new Error("Invalid stored document embedding.");
  }

  return parsed as number[];
}

// --------------------------------------------------
// SOURCE EXCERPT
// Avoid incomplete words and unsafe characters.
// --------------------------------------------------

function createExcerpt(
  content: string,
  maxLength = 520
): string {
  const clean = sanitizeText(content).replace(/\s+/g, " ");

  if (clean.length <= maxLength) {
    return clean;
  }

  let end = clean.lastIndexOf(" ", maxLength);

  if (end < maxLength * 0.7) {
    end = maxLength;
  }

  return clean.slice(0, end).trim() + "…";
}

// --------------------------------------------------
// ASK DOCUMENTS
// User-isolated, optional document-specific retrieval.
// --------------------------------------------------

export async function askDocuments(
  userId: string,
  question: string,
  documentId?: string
) {
  const safeQuestion = sanitizeText(question);

  if (!safeQuestion) {
    throw new Error("Please enter a valid question.");
  }

  // Generate the query embedding.
  const queryVector = await embedText(
    safeQuestion,
    "RETRIEVAL_QUERY"
  );

  if (
    !Array.isArray(queryVector) ||
    queryVector.length === 0 ||
    !queryVector.every(
      (value) =>
        typeof value === "number" &&
        Number.isFinite(value)
    )
  ) {
    throw new Error(
      "Unable to generate a valid query embedding."
    );
  }

  // Build parameterized document filtering.
  const params: unknown[] = [userId];

  let documentFilter = "";

  if (documentId) {
    params.push(documentId);
    documentFilter = " AND d.id = $2";
  }

  // Retrieve only this user's ready documents.
  // If documentId is supplied, retrieve only that document.
  const result = await pool.query(
    `SELECT
       c.id,
       c.page_number,
       c.content,
       c.embedding,
       d.filename,
       d.id AS document_id
     FROM chunks c
     INNER JOIN documents d
       ON d.id = c.document_id
     WHERE c.user_id = $1
       AND d.user_id = $1
       AND d.status = 'ready'
       ${documentFilter}
     ORDER BY
       c.document_id,
       c.page_number,
       c.chunk_index`,
    params
  );

  // Rank using semantic and lexical relevance.
  const ranked = result.rows
    .map((row) => {
      const embedding = parseEmbedding(row.embedding);

      const semantic = cosine(
        queryVector,
        embedding
      );

      const lexical = lexicalScore(
        safeQuestion,
        row.content as string
      );

      const score =
        semantic * 0.82 +
        lexical * 0.18;

      return {
        id: row.id as string,
        documentId: row.document_id as string,
        filename: row.filename as string,
        page: Number(row.page_number),
        content: sanitizeText(row.content as string),
        score,
      };
    })
    .filter(
      (item) =>
        Number.isFinite(item.score) &&
        item.page > 0 &&
        item.content.length > 0
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Insufficient evidence fallback.
  if (!ranked.length || ranked[0].score < 0.34) {
    return {
      answer:
        "I couldn't find enough information in the selected documents to answer that reliably. Try rephrasing your question or selecting a document that covers this topic.",
      citations: [],
      confidence: "insufficient" as const,
    };
  }

  // Generate an answer grounded in retrieved passages.
  const answer = await generateGroundedAnswer(
    safeQuestion,
    ranked
  );

  // Return relevant citations.
  const relevantSources = ranked.filter(
    (item) =>
      item.score >=
      Math.max(0.28, ranked[0].score - 0.16)
  );

  return {
    answer,

    citations: relevantSources.map(
      ({
        id,
        documentId,
        filename,
        page,
        content,
        score,
      }) => ({
        chunkId: id,
        documentId,
        filename,
        page,
        excerpt: createExcerpt(content),
        score: Number(score.toFixed(3)),
      })
    ),

    confidence:
      ranked[0].score >= 0.52
        ? ("strong" as const)
        : ("review" as const),
  };
}
