#!/usr/bin/env bash
# Manage a project-local PostgreSQL cluster without Docker.
#
#   bash scripts/db-local.sh init|start|stop|status
#
# Data lives in .data/pgdata (gitignored), listens on 127.0.0.1:55432 with
# trust auth for local development only. For production use a managed Postgres
# or docker-compose.yml.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA="$ROOT/.data/pgdata"
SOCK="$ROOT/.data/pgsock"
LOG="$ROOT/.data/postgres.log"
PORT="${PGPORT:-55432}"
USER="${PGUSER:-growthpilot}"
DB="${PGDATABASE:-growthpilot}"

require() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing '$1'. Install PostgreSQL or use: npm run db:up (Docker)" >&2
    exit 1
  }
}

case "${1:-status}" in
  init)
    require initdb
    mkdir -p "$SOCK"
    if [ ! -f "$DATA/PG_VERSION" ]; then
      initdb -D "$DATA" -U "$USER" --auth=trust >/dev/null
      echo "initialized PostgreSQL cluster at $DATA"
    else
      echo "cluster already initialized at $DATA"
    fi
    ;;
  start)
    require pg_ctl
    require pg_isready
    mkdir -p "$SOCK"
    if [ ! -f "$DATA/PG_VERSION" ]; then
      "$0" init
    fi
    if pg_ctl -D "$DATA" status >/dev/null 2>&1; then
      echo "PostgreSQL already running on 127.0.0.1:$PORT"
      exit 0
    fi
    pg_ctl -D "$DATA" -w \
      -o "-p $PORT -k $SOCK -c listen_addresses=127.0.0.1" \
      -l "$LOG" start
    if ! psql -h 127.0.0.1 -p "$PORT" -U "$USER" -d postgres -tAc "SELECT 1" >/dev/null 2>&1; then
      echo "PostgreSQL started but is not reachable. See $LOG" >&2
      exit 1
    fi
    createdb -h 127.0.0.1 -p "$PORT" -U "$USER" "$DB" 2>/dev/null || true
    echo "PostgreSQL ready: postgres://$USER@127.0.0.1:$PORT/$DB"
    ;;
  stop)
    require pg_ctl
    pg_ctl -D "$DATA" stop -m fast
    ;;
  status)
    pg_ctl -D "$DATA" status
    ;;
  *)
    echo "usage: $0 init|start|stop|status" >&2
    exit 1
    ;;
esac
