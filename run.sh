#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
DATA_DIR="$ROOT_DIR/data"

TEST_ONLY=false
NO_SYNC=false
SKIP_TESTS=false

for arg in "$@"; do
  case "$arg" in
    --test-only) TEST_ONLY=true ;;
    --no-sync) NO_SYNC=true ;;
    --skip-tests) SKIP_TESTS=true ;;
    -h|--help)
      echo "Usage: ./run.sh [--test-only] [--no-sync] [--skip-tests]"
      echo "  --test-only   Run backend & frontend tests without starting servers"
      echo "  --no-sync     Disable initial background public API sync on boot"
      echo "  --skip-tests  Skip running test suites before launching servers"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg"
      exit 1
      ;;
  esac
done

echo "==> [1/5] Checking system prerequisites..."
if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 is required (3.11+)."
  exit 1
fi
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: node and npm are required (Node 18+)."
  exit 1
fi

if [ ! -f "$ROOT_DIR/.env" ] && [ -f "$ROOT_DIR/.env.example" ]; then
  echo "==> Creating .env from .env.example..."
  cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
fi

mkdir -p "$DATA_DIR"

echo "==> [2/5] Setting up Python backend environment..."
if command -v uv >/dev/null 2>&1; then
  if [ ! -d "$BACKEND_DIR/.venv" ]; then
    uv venv "$BACKEND_DIR/.venv"
  fi
  uv pip install --python "$BACKEND_DIR/.venv/bin/python" -e "$BACKEND_DIR[dev]"
else
  if [ ! -d "$BACKEND_DIR/.venv" ]; then
    python3 -m venv "$BACKEND_DIR/.venv"
  fi
  "$BACKEND_DIR/.venv/bin/pip" install -q --upgrade pip
  "$BACKEND_DIR/.venv/bin/pip" install -q -e "$BACKEND_DIR[dev]"
fi

echo "==> [3/5] Setting up Next.js frontend dependencies..."
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  (cd "$FRONTEND_DIR" && npm install)
else
  (cd "$FRONTEND_DIR" && npm install --no-audit --no-fund >/dev/null)
fi

if [ "$SKIP_TESTS" = false ]; then
  echo "==> [4/5] Running backend and frontend test suites..."
  (cd "$BACKEND_DIR" && .venv/bin/pytest -q)
  (cd "$FRONTEND_DIR" && npm test)
else
  echo "==> [4/5] Skipping tests (--skip-tests)"
fi

if [ "$TEST_ONLY" = true ]; then
  echo "==> Test-only run completed successfully."
  exit 0
fi

# Load .env safely
set -a
# shellcheck disable=SC1091
[ -f "$ROOT_DIR/.env" ] && source "$ROOT_DIR/.env"
set +a

export DATABASE_PATH="${DATABASE_PATH:-$DATA_DIR/mixer_intel.db}"
if [[ "$DATABASE_PATH" != /* ]]; then
  export DATABASE_PATH="$ROOT_DIR/${DATABASE_PATH#./}"
fi
export BACKEND_PORT="${BACKEND_PORT:-8000}"
export FRONTEND_PORT="${FRONTEND_PORT:-3000}"
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:$BACKEND_PORT}"

if [ "$NO_SYNC" = true ]; then
  export ENABLE_BACKGROUND_SYNC=false
fi

echo "==> [5/5] Launching services..."
echo "    Backend API : http://localhost:$BACKEND_PORT (docs: http://localhost:$BACKEND_PORT/docs)"
echo "    Web UI      : http://localhost:$FRONTEND_PORT"
echo "    Database    : $DATABASE_PATH"
echo "    Press Ctrl+C to stop both services."

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "==> Shutting down services..."
  [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null || true
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

(
  cd "$BACKEND_DIR"
  exec .venv/bin/uvicorn app.api.main:app --host 0.0.0.0 --port "$BACKEND_PORT"
) &
BACKEND_PID=$!

# Wait briefly for backend health before starting frontend
for _ in $(seq 1 20); do
  if curl -sf "http://127.0.0.1:$BACKEND_PORT/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

(
  cd "$FRONTEND_DIR"
  # Clear stale production/webpack .next cache so next dev never hits __webpack_modules__ mismatches
  rm -rf .next
  exec npx next dev --port "$FRONTEND_PORT"
) &
FRONTEND_PID=$!

wait
