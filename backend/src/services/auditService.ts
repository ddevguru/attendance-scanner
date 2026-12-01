import { Request } from "express";
import { PoolClient } from "pg";
import { pool } from "../config/db";

export async function logAuditEvent(params: {
  action: string;
  entityType: string;
  entityId?: string | null;
  actorId?: string | null;
  metadata?: Record<string, unknown>;
  req?: Request;
  client?: PoolClient;
}) {
  const runner = params.client || pool;
  let ip: string | null = null;
  if (params.req) {
    const fwd = params.req.headers["x-forwarded-for"];
    ip =
      (Array.isArray(fwd) ? fwd[0] : fwd?.split(",")[0]?.trim()) ||
      params.req.ip ||
      null;
  }

  await runner.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata, ip_address)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [
      params.actorId || null,
      params.action,
      params.entityType,
      params.entityId || null,
      JSON.stringify(params.metadata || {}),
      ip,
    ]
  );
}

