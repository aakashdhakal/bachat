#!/bin/sh
set -e

UPLOAD_DIR="${UPLOAD_DIR:-/uploads}"
DATABASE_URL="${DATABASE_URL:-file:/data/bachat.db}"
export DATABASE_URL

# Pick the database from DATABASE_URL: file:... -> SQLite (default), postgres(ql)://... -> PostgreSQL
case "$DATABASE_URL" in
    postgres://*|postgresql://*) DB_PROVIDER=postgresql ;;
    file:*) DB_PROVIDER=sqlite ;;
    *) echo "Unsupported DATABASE_URL. Use file:/data/bachat.db (SQLite) or postgresql://... (PostgreSQL)." >&2; exit 1 ;;
esac

# Install the Prisma client built for that database
if [ -d "/app/.prisma-clients/$DB_PROVIDER" ]; then
    rm -rf /app/node_modules/.prisma/client
    cp -r "/app/.prisma-clients/$DB_PROVIDER" /app/node_modules/.prisma/client
fi
echo "Bachat: using $DB_PROVIDER database"

# Ensure directories exist
mkdir -p "$UPLOAD_DIR" /app/private-receipts
if [ "$DB_PROVIDER" = sqlite ]; then
    SQLITE_FILE="${DATABASE_URL#file:}"
    SQLITE_FILE="${SQLITE_FILE%%\?*}"
    SQLITE_DIR="$(dirname "$SQLITE_FILE")"
    mkdir -p "$SQLITE_DIR"
fi

# If running as root, ensure volume permissions match the non-root 'nextjs' user (UID 1001)
# and then drop privileges using su-exec
if [ "$(id -u)" = '0' ]; then
    chown -R nextjs:nodejs "$UPLOAD_DIR" /app/private-receipts /app/node_modules/.prisma
    chmod -R 775 "$UPLOAD_DIR" /app/private-receipts
    if [ -n "$SQLITE_DIR" ]; then chown -R nextjs:nodejs "$SQLITE_DIR"; fi
    exec su-exec nextjs "$@"
fi

exec "$@"
