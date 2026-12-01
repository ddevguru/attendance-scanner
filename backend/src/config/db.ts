import { Pool, PoolClient } from "pg";
import { env } from "./env";

const isLocalDockerDb =
  env.databaseUrl.includes("@postgres:") ||
  env.databaseUrl.includes("@localhost:") ||
  env.databaseUrl.includes("@127.0.0.1:");

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl:
    env.nodeEnv === "production" && !isLocalDockerDb
      ? { rejectUnauthorized: false }
      : undefined,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
