import dotenv from "dotenv";
import path from "node:path";
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config();

export const config = {
  port: Number(process.env.API_PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || "",
  jwtSecret: process.env.JWT_SECRET || "",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  chatModel: process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
  embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
  webOrigin: process.env.WEB_ORIGIN || "http://localhost:3000",
  storageDir: path.resolve(process.env.STORAGE_DIR || "../../storage"),
  maxFileMb: Number(process.env.MAX_FILE_MB || 20)
};

if (!config.databaseUrl || config.jwtSecret.length < 32 || !config.geminiApiKey) {
  console.warn("Configuration incomplete: set DATABASE_URL, JWT_SECRET (32+ chars), and GEMINI_API_KEY.");
}
