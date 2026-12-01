"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logAuditEvent = logAuditEvent;
const db_1 = require("../config/db");
async function logAuditEvent(params) {
    const runner = params.client || db_1.pool;
    let ip = null;
    if (params.req) {
        const fwd = params.req.headers["x-forwarded-for"];
        ip =
            (Array.isArray(fwd) ? fwd[0] : fwd?.split(",")[0]?.trim()) ||
                params.req.ip ||
                null;
    }
    await runner.query(`INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata, ip_address)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`, [
        params.actorId || null,
        params.action,
        params.entityType,
        params.entityId || null,
        JSON.stringify(params.metadata || {}),
        ip,
    ]);
}
