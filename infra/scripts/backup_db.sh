#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/attendance}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
mkdir -p "$BACKUP_DIR"

docker exec attendance_postgres pg_dump -U "${POSTGRES_USER:-attendance_user}" -Fc "${POSTGRES_DB:-attendance_db}" > "$BACKUP_DIR/attendance_${TIMESTAMP}.dump"

# Retain last 14 days of backups
find "$BACKUP_DIR" -type f -name "attendance_*.dump" -mtime +14 -delete
echo "Backup written to $BACKUP_DIR/attendance_${TIMESTAMP}.dump"

