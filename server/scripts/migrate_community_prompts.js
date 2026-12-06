import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { neon } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function migrate() {
  const sql = neon(process.env.DATABASE_URL);
  console.log("Migrating community prompt hub schema...");

  await sql`ALTER TABLE prompt_templates ADD COLUMN IF NOT EXISTS author_id VARCHAR`;
  await sql`ALTER TABLE prompt_templates ADD COLUMN IF NOT EXISTS author_name VARCHAR(120) DEFAULT 'Promptix Curated'`;
  await sql`ALTER TABLE prompt_templates ADD COLUMN IF NOT EXISTS likes_count INT DEFAULT 0`;

  await sql`
    CREATE TABLE IF NOT EXISTS prompt_template_likes (
      template_id UUID NOT NULL REFERENCES prompt_templates(id) ON DELETE CASCADE,
      user_id VARCHAR NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (template_id, user_id)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_prompt_likes_template ON prompt_template_likes(template_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_prompt_templates_author ON prompt_templates(author_id)`;

  // Seed realistic initial likes/usage on curated templates if all are 0 so Trending / Top Liked tabs feel meaningful
  const [{ max_likes }] = await sql`SELECT COALESCE(MAX(likes_count), 0) AS max_likes FROM prompt_templates`;
  if (Number(max_likes) === 0) {
    await sql`
      UPDATE prompt_templates
      SET
        author_name = COALESCE(NULLIF(author_name, ''), 'Promptix Curated'),
        likes_count = CASE title
          WHEN 'System Design Prompt' THEN 42
          WHEN 'Code Review' THEN 38
          WHEN 'Interview Prep' THEN 35
          WHEN 'Bug Fix Request' THEN 29
          WHEN 'SQL Query Builder' THEN 24
          WHEN 'Research Summary' THEN 21
          WHEN 'LinkedIn Post' THEN 19
          WHEN 'Cold Email' THEN 16
          WHEN 'Blog Post Generator' THEN 14
          WHEN 'Meeting Notes Summarizer' THEN 12
          WHEN 'Essay Outline' THEN 10
          ELSE 8
        END,
        usage_count = CASE title
          WHEN 'Code Review' THEN 128
          WHEN 'System Design Prompt' THEN 115
          WHEN 'Interview Prep' THEN 94
          WHEN 'Bug Fix Request' THEN 87
          WHEN 'SQL Query Builder' THEN 73
          WHEN 'Research Summary' THEN 62
          WHEN 'LinkedIn Post' THEN 58
          WHEN 'Cold Email' THEN 49
          WHEN 'Blog Post Generator' THEN 44
          WHEN 'Meeting Notes Summarizer' THEN 37
          WHEN 'Essay Outline' THEN 31
          ELSE 25
        END
      WHERE author_id IS NULL
    `;
    console.log("✓ Populated baseline community metrics on curated templates");
  }

  console.log("✅ Community Prompt Hub migration complete!");
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
