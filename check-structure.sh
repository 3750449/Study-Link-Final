#!/usr/bin/env bash
# StudyLink project audit
# Usage: ./check-structure.sh [frontend_dir]
set -euo pipefail

# ───────── helpers ─────────
check() { # icon msg
  local icon="$1"; shift
  printf "  %b %s\n" "$icon" "$*"
}
exists() { [[ -e "$1" ]]; }
has() { grep -qE "$2" "$1" 2>/dev/null; }
title() {
  local bar="────────────────────────────────────────────────────────"
  printf "\n%s\n%s\n%s\n\n" "$bar" "$1" "$bar"
}
section() { printf "%s\n" "$1"; }

bullet_tree() {
  local root="$1"
  printf "  • %s\n" "$(realpath --relative-to="$PWD" "$root")/archive" 2>/dev/null || true
  find "$root" -maxdepth 1 -mindepth 1 -printf "%P\n" | sort | while read -r item; do
    [ -z "$item" ] && continue
    printf "  • ./%s\n" "$item"
  done
  if [ -d "$root/src" ]; then
    printf "  %s\n" "src/"
  fi
}

padpath() {
  local p="$1"
  if [[ "$p" = "." ]]; then echo "."; else echo "${p%/}"; fi
}

front_candidates() {
  # prefer user-provided, else common names, else auto-detect vite
  local base="$1"
  shift || true
  for d in "$@"; do echo "$d"; done
  for d in studylink-Folder vite frontend app client .; do echo "$d"; done
  # auto by vite config / package.json scripts containing vite
  find "$base" -maxdepth 2 -type f \( -name "vite.config.*" -o -name "package.json" \) -print0 \
    | xargs -0 -I{} sh -c 'if grep -q "vite" "{}" 2>/dev/null; then dirname "{}"; fi' \
    | sort -u
}

pkg_has_dep() {
  local pkg="$1" dep="$2"
  jq -e --arg d "$dep" '.dependencies[$d] or .devDependencies[$d]' "$pkg" >/dev/null 2>&1
}

print_env_line() {
  local envfile="$1" key="$2"
  if [ -f "$envfile" ]; then
    if grep -qE "^\s*$key\s*=" "$envfile"; then
      local v
      v="$(grep -E "^\s*$key\s*=" "$envfile" | tail -1 | sed 's/.*=//')"
      [ -n "$v" ] && check "✅" "$key present in $(realpath --relative-to="$PWD" "$envfile")" || check "⚠️ " "$key is empty in $(realpath --relative-to="$PWD" "$envfile")"
    else
      check "❌" "$key missing in $(realpath --relative-to="$PWD" "$envfile")"
    fi
  else
    check "❌" "env file not found: $(realpath --relative-to="$PWD" "$envfile" 2>/dev/null || echo "$envfile")"
  fi
}

# ───────── locate roots ─────────
ROOT="."
PROJECT_NAME="$(basename "$PWD")"

FRONT_ARG="${1:-}"
FRONTEND_DIR=""
if [ -n "$FRONT_ARG" ]; then
  FRONTEND_DIR="$(padpath "$FRONT_ARG")"
else
  while read -r cand; do
    [ -z "$cand" ] && continue
    cand="$(padpath "$cand")"
    if [ -f "$cand/package.json" ] && { [ -f "$cand/vite.config.ts" ] || grep -q "\"vite\"" "$cand/package.json" 2>/dev/null; }; then
      FRONTEND_DIR="$cand"
      break
    fi
  done < <(front_candidates "$ROOT" "$FRONT_ARG")
  FRONTEND_DIR="${FRONTEND_DIR:-.}"
fi

SRC_DIR="$FRONTEND_DIR/src"
PKG="$FRONTEND_DIR/package.json"

# ───────── header ─────────
title "StudyLink project audit  ($PROJECT_NAME)"

section "Project tree (top-level & src/* only):"
bullet_tree "$ROOT"

# ───────── FRONTEND ─────────
printf "\nFrontend (Vite + React + TS)\n"
check "$(exists "$PKG" && echo '✅' || echo '❌')" "package.json$([ "$FRONTEND_DIR" != "." ] && printf "  (frontend root: %s)" "$FRONTEND_DIR")"

TSCONF="$FRONTEND_DIR/tsconfig.json"
VCONF_TS="$FRONTEND_DIR/vite.config.ts"
VCONF_JS="$FRONTEND_DIR/vite.config.js"
exists "$TSCONF" && check "✅" "tsconfig.json" || check "❌" "tsconfig.json (missing)"
if exists "$VCONF_TS" || exists "$VCONF_JS"; then
  check "✅" "vite.config.(ts|js)"
else
  check "❌" "vite.config.ts (missing)"
fi

for f in main.tsx App.tsx api.ts index.css App.css; do
  if exists "$SRC_DIR/$f"; then check "✅" "src/$f"; else check "❌" "src/$f (missing)"; fi
done

# Auth/UI components
printf "Auth/UI components\n"
if exists "$SRC_DIR/AuthForm.tsx"; then
  check "✅" "src/AuthForm.tsx"
elif exists "$SRC_DIR/components/AuthForm.tsx"; then
  check "✅" "src/components/AuthForm.tsx"
else
  check "❌" "AuthForm.tsx (not found in src/ or src/components/)"
fi

# Notes UI components
printf "Notes UI components\n"
declare -a comps=(Grid.tsx Tile.tsx Header.tsx SearchBar.tsx)
for c in "${comps[@]}"; do
  if exists "$SRC_DIR/$c"; then
    check "✅" "src/$c"
  elif exists "$SRC_DIR/components/$c"; then
    check "✅" "src/components/$c"
  else
    check "⚠️ " "$c (not found)"
  fi
done

# Pages
printf "Pages (optional but recommended)\n"
for p in LoginPage.tsx NotesPage.tsx; do
  if exists "$SRC_DIR/pages/$p"; then check "✅" "src/pages/$p"; else check "⚠️ " "src/pages/$p (not found)"; fi
done

# react-router-dom?
if [ -f "$PKG" ] && command -v jq >/dev/null 2>&1; then
  if pkg_has_dep "$PKG" "react-router-dom"; then
    check "✅" "react-router-dom present in package.json"
  else
    check "⚠️ " "react-router-dom not found in package.json (needed for multi-page routing)"
  fi
else
  grep -qi "react-router-dom" "$PKG" 2>/dev/null && check "✅" "react-router-dom (string matched)" || check "⚠️ " "react-router-dom not found (heuristic)"
fi

# ───────── BACKEND ─────────
printf "\nBackend (Node/Express)\n"
if exists "server.js"; then
  check "✅" "server.js"
  check "$(exists "db.mysql.js" && echo '✅' || echo '❌')" "db.mysql.js"
  if has "server.js" "/api/health"; then check "✅" "Health route appears present"; else check "⚠️ " "No '/api/health' detected"; fi
  has "server.js" "/api/auth/login" && check "✅" "Auth login route detected" || check "⚠️ " "No '/api/auth/login' detected."
  has "server.js" "/api/auth/register" && check "✅" "Auth register route detected" || check "⚠️ " "No '/api/auth/register' detected."
  has "server.js" "/api/notes" && check "✅" "Notes endpoints detected (heuristic)" || check "⚠️ " "Notes endpoints not detected (heuristic)"
else
  check "❌" "server.js (missing)"
fi

# ───────── ENV ─────────
printf "\nEnvironment (.env files)\n"
# backend env (root)
if exists ".env"; then check "✅" "backend env: .env"; else check "⚠️ " "backend env .env not found at repo root"; fi
# usual mysql keys
for k in MYSQL_HOST MYSQL_PORT MYSQL_USER MYSQL_PASSWORD MYSQL_DATABASE; do
  if [ -f ".env" ] && grep -qE "^\s*$k\s*=" ".env"; then
    check "✅" "$k set in root .env"
  else
    check "⚠️ " "$k not found in root .env"
  fi
done

# frontend env
FR_ENV="$FRONTEND_DIR/.env"
if [ -f "$FR_ENV" ]; then
  check "✅" "frontend env: $(realpath --relative-to="$PWD" "$FR_ENV")"
else
  check "⚠️ " "frontend env missing at $FRONTEND_DIR/.env"
fi
print_env_line "$FR_ENV" "VITE_API_BASE"

# ───────── client api exports ─────────
printf "\napi.ts exports (client)\n"
API_TS="$SRC_DIR/api.ts"
if exists "$API_TS"; then
  has "$API_TS" "export[[:space:]]+type[[:space:]]+Health" && check "✅" "type Health" || check "⚠️ " "type Health missing"
  has "$API_TS" "export[[:space:]]+async[[:space:]]+function[[:space:]]+health" && check "✅" "health()" || check "❌" "health() missing"
  has "$API_TS" "export[[:space:]]+async[[:space:]]+function[[:space:]]+login" && check "✅" "login()" || check "❌" "login() missing"
  has "$API_TS" "export[[:space:]]+async[[:space:]]+function[[:space:]]+register" && check "✅" "register()" || check "⚠️ " "register() missing"
  has "$API_TS" "getNotes" && check "✅" "getNotes()" || check "⚠️ " "getNotes() missing"
  if has "$API_TS" "deleteNote"; then check "✅" "deleteNote()"; elif has "$API_TS" "removeNote"; then check "✅" "removeNote()"; else check "⚠️ " "deleteNote()/removeNote() missing"; fi
  if has "$API_TS" "createNote"; then check "✅" "createNote()"; elif has "$API_TS" "addNote"; then check "✅" "addNote()"; else check "⚠️ " "createNote()/addNote() missing"; fi
  if has "$API_TS" "updateNote"; then check "✅" "updateNote()"; elif has "$API_TS" "editNote"; then check "✅" "editNote()"; else check "⚠️ " "updateNote()/editNote() missing"; fi
else
  check "❌" "src/api.ts missing — cannot verify client API calls."
fi

printf "\nDone.\n"
