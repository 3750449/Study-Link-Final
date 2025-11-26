#!/usr/bin/env bash
set -euo pipefail

# -------- Settings --------
PROJECT_ROOT="${1:-$HOME/370-Project-folder}"
APP_NAME="studylink"
API_PORT="${PORT:-8199}"
FRONTEND_DIR="$PROJECT_ROOT/studylink-Folder/studylink-frontend"
BACKUP_DIR="$PROJECT_ROOT/backups/$(date +%Y%m%d-%H%M%S)"

# -------- Helpers --------
ok()   { echo -e "✅ $*"; }
warn() { echo -e "⚠️  $*"; }
err()  { echo -e "❌ $*"; }

need() {
  if ! command -v "$1" >/dev/null 2>&1; then
    warn "Missing dependency: $1"
    return 1
  fi
}

# -------- Start --------
echo "== StudyLink setup (root: $PROJECT_ROOT) =="

if [ ! -d "$PROJECT_ROOT" ]; then
  err "Project root not found: $PROJECT_ROOT"
  exit 1
fi

pushd "$PROJECT_ROOT" >/dev/null

# -------- Backups --------
mkdir -p "$BACKUP_DIR"

backup_maybe() {
  local p="$1"
  if [ -e "$p" ]; then
    mkdir -p "$(dirname "$BACKUP_DIR/$p")"
    cp -a "$p" "$BACKUP_DIR/$p"
    echo "  • backed up $p"
  fi
}

echo "– Backing up key files to: $BACKUP_DIR"
# backend
backup_maybe "server.js"
backup_maybe "db.js"
backup_maybe "db.mysql.js"
backup_maybe "package.json"
backup_maybe "package-lock.json"
backup_maybe ".env"
# frontend
backup_maybe "studylink-Folder/studylink-frontend/package.json"
backup_maybe "studylink-Folder/studylink-frontend/package-lock.json"
backup_maybe "studylink-Folder/studylink-frontend/vite.config.ts"
backup_maybe "studylink-Folder/studylink-frontend/index.html"
backup_maybe "studylink-Folder/studylink-frontend/src/App.tsx"
backup_maybe "studylink-Folder/studylink-frontend/src/App.css"
backup_maybe "studylink-Folder/studylink-frontend/src/api.ts"
backup_maybe "studylink-Folder/studylink-frontend/src/main.tsx"
backup_maybe "studylink-Folder/studylink-frontend/src/index.css"
backup_maybe "studylink-Folder/studylink-frontend/src/vite-env.d.ts"
ok "Backups complete"

# -------- Last modified dates --------
echo "– Last modified (backend):"
for f in server.js db.js db.mysql.js package.json package-lock.json; do
  if [ -e "$f" ]; then
    stat -c "  • %n — %y" "$f" 2>/dev/null || stat -f "  • %N — %Sm" -t "%Y-%m-%d %H:%M:%S" "$f" 2>/dev/null || true
  fi
done

if [ -d "$FRONTEND_DIR" ]; then
  echo "– Last modified (frontend):"
  while IFS= read -r f; do
    stat -c "  • %n — %y" "$f" 2>/dev/null || stat -f "  • %N — %Sm" -t "%Y-%m-%d %H:%M:%S" "$f" 2>/dev/null || true
  done <<EOF
$FRONTEND_DIR/vite.config.ts
$FRONTEND_DIR/index.html
$FRONTEND_DIR/src/App.tsx
$FRONTEND_DIR/src/App.css
$FRONTEND_DIR/src/api.ts
$FRONTEND_DIR/src/main.tsx
$FRONTEND_DIR/src/index.css
$FRONTEND_DIR/src/vite-env.d.ts
EOF
fi

# -------- Layout summary (core only) --------
echo "– Project layout (core paths):"
printf "%s\n" \
  "$PROJECT_ROOT/" \
  "  server.js" \
  "  db.js" \
  "  db.mysql.js (optional)" \
  "  package.json" \
  "  package-lock.json" \
  "  studylink-Folder/" \
  "    studylink-frontend/" \
  "      index.html  vite.config.ts  package.json" \
  "      src/{App.tsx, App.css, api.ts, main.tsx, index.css, vite-env.d.ts}" \
  "      dist/ (built files)" \
  "  data/notes.json (optional for import)"

# -------- Build frontend (if present) --------
if [ -d "$FRONTEND_DIR" ]; then
  echo "– Building frontend"
  pushd "$FRONTEND_DIR" >/dev/null
  if need npm; then
    # install only if node_modules missing; otherwise skip
    if [ ! -d node_modules ]; then
      npm ci || npm i
    fi
    npm run build || warn "Vite build finished with warnings/errors (check node version); static may still exist in dist/"
  else
    warn "npm not found; skipping build"
  fi
  popd >/dev/null
  ok "Frontend build step done"
else
  warn "Frontend dir not found: $FRONTEND_DIR (skipping build)"
fi

# -------- (Re)start PM2 --------
if need pm2; then
  if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
    pm2 restart "$APP_NAME" --update-env
  else
    pm2 start server.js --name "$APP_NAME" --update-env
  fi
  pm2 save >/dev/null || true
  ok "PM2 app '$APP_NAME' is running"
else
  warn "pm2 not found; starting server directly (foreground)"
  # Fallback: start directly if pm2 missing
  node server.js &
  sleep 2
fi

# -------- Verify health --------
if need curl; then
  echo "– Probing API"
  for i in {1..15}; do
    if curl -fsS "http://localhost:${API_PORT}/api/health" >/dev/null 2>&1; then
      ok "API OK at http://localhost:${API_PORT}/api/health"
      break
    fi
    sleep 1
  done

  echo "– Probing frontend root"
  if curl -fsSI "http://localhost:${API_PORT}/" >/dev/null 2>&1; then
    ok "Frontend OK at http://localhost:${API_PORT}/"
  else
    warn "Frontend root not responding; verify that server.js serves dist/ and that a build exists"
  fi
else
  warn "curl not found; skipping probes"
fi

# -------- Port listener check --------
if need ss; then
  echo "– Port listeners:"
  ss -ltnp | grep ":${API_PORT}\b" || warn "No listener found on :${API_PORT}"
fi

popd >/dev/null
ok "Setup complete"
