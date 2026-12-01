"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.withTransaction = withTransaction;
const pg_1 = require("pg");
const env_1 = require("./env");
const isLocalDockerDb = env_1.env.databaseUrl.includes("@postgres:") ||
    env_1.env.databaseUrl.includes("@localhost:") ||
    env_1.env.databaseUrl.includes("@127.0.0.1:");
exports.pool = new pg_1.Pool({
    connectionString: env_1.env.databaseUrl,
    ssl: env_1.env.nodeEnv === "production" && !isLocalDockerDb
        ? { rejectUnauthorized: false }
        : undefined,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
});
async function withTransaction(fn) {
    const client = await exports.pool.connect();
    try {
        await client.query("BEGIN");
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
    }
    catch (err) {
        await client.query("ROLLBACK");
        throw err;
    }
    finally {
        client.release();
    }
}
