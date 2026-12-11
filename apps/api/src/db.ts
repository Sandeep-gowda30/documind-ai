import pg from "pg";
import { config } from "./config";
const { Pool } = pg;

export const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS documents (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'application/pdf',
      size_bytes BIGINT NOT NULL,
      storage_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ready',
      page_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, filename)
    );
    CREATE TABLE IF NOT EXISTS chunks (
      id UUID PRIMARY KEY,
      document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      page_number INTEGER NOT NULL,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_user_id_filename_key;
    CREATE INDEX IF NOT EXISTS documents_user_filename_idx ON documents(user_id, filename);
    CREATE INDEX IF NOT EXISTS chunks_user_id_idx ON chunks(user_id);
    CREATE INDEX IF NOT EXISTS chunks_document_id_idx ON chunks(document_id);
  `);
}
