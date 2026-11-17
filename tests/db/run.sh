#!/usr/bin/env bash
# Applies all migrations to a throwaway local Postgres and runs tests/db/smoke.sql.
# Needs Postgres server binaries (e.g. `brew install postgresql@18`). Touches nothing else.
set -euo pipefail
export LC_ALL=C
BIN="${PG_BIN:-$(dirname "$(command -v initdb || echo /opt/homebrew/opt/postgresql@18/bin/initdb)")}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DIR="$(mktemp -d)"; PORT="${PGTEST_PORT:-54329}"
trap '"$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
LC_ALL=C "$BIN/initdb" -D "$DIR/data" -U postgres --auth=trust --locale=C -E UTF8 >/dev/null
"$BIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=" -l "$DIR/log" -w start >/dev/null || { cat "$DIR/log" >&2; exit 1; }
P=(psql -h 127.0.0.1 -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -d postgres)
"${P[@]}" -f "$ROOT/tests/db/stubs.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do echo "applying $(basename "$f")"; "${P[@]}" -f "$f"; done
"${P[@]}" -f "$ROOT/tests/db/smoke.sql"
