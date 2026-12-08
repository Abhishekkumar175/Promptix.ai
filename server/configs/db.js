import dns from "dns";
dns.setDefaultResultOrder("ipv4first");

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { Pool, neonConfig } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../.env") });

// Use Node.js built-in WebSocket (Node 22+) for a persistent pooled connection
// instead of per-query HTTPS fetch round-trips.
if (globalThis.WebSocket) {
  neonConfig.webSocketConstructor = globalThis.WebSocket;
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 15000,
});

pool.on("error", (err) => {
  console.warn("Neon pool idle client error:", err.message);
});

// Pre-warm one pooled connection on module load so first user request is fast
pool.query("SELECT 1").catch(() => {});

/**
 * Tagged-template SQL helper backed by persistent WebSocket Pool.
 * Drop-in compatible with `neon()` tagged template queries: sql`SELECT * FROM ... WHERE id = ${id}`.
 */
async function sql(strings, ...values) {
  let text = strings[0] || "";
  for (let i = 0; i < values.length; i++) {
    text += `$${i + 1}${strings[i + 1] || ""}`;
  }
  const result = await pool.query(text, values);
  return result.rows;
}

sql.query = async (text, values = []) => {
  const result = await pool.query(text, values);
  return result.rows;
};

sql.pool = pool;

export default sql;
