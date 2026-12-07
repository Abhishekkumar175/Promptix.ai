import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { neon } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function run() {
  const sql = neon(process.env.DATABASE_URL);
  console.log("Creating composite indexes for dashboard performance...");
  await sql`CREATE INDEX IF NOT EXISTS idx_chat_threads_user_updated ON chat_threads(user_id, updated_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_pdf_files_user_updated ON pdf_files(user_id, updated_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_resume_reviews_user_created ON resume_reviews(user_id, created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_interview_sessions_user_created ON interview_sessions(user_id, created_at DESC)`;
  console.log("✅ Dashboard composite indexes ready!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
