# Save me as: test_studylink.sh
#!/usr/bin/env bash
# Simple connectivity probe for StudyLink on Blue

PORT="${PORT:-8199}"
HOST_LOCAL="localhost"
HOST_PUBLIC="$(hostname -f 2>/dev/null || hostname)"
API_LOCAL="http://${HOST_LOCAL}:${PORT}/api/health"
API_PUBLIC="http://${HOST_PUBLIC}:${PORT}/api/health"
FE_PUBLIC="http://${HOST_PUBLIC}:${PORT}/"
FE_HTTPS="https://${HOST_PUBLIC}:8443/"   # only if you set up HTTPS elsewhere

ts() { date +"%F %T"; }
say() { echo "[$(ts)] $*"; }

probe() {
  local url="$1" label="$2" curl_opts="$3"
  local code time
  code=$(curl -s -o /dev/null -w "%{http_code}" $curl_opts "$url") || code="ERR"
  time=$(curl -s -o /dev/null -w "%{time_total}s" $curl_opts "$url" 2>/dev/null || echo "-")
  if [[ "$code" =~ ^[0-9]{3}$ ]]; then
    say "✓ ${label}: HTTP ${code} in ${time}  →  ${url}"
  else
    say "✗ ${label}: unreachable (code=${code})  →  ${url}"
  fi
}

say "=== StudyLink probe ==="
say "Public host: ${HOST_PUBLIC}"
say "Port: ${PORT}"

probe "$API_LOCAL"  "API (local)"
probe "$API_PUBLIC" "API (public)"
probe "$FE_PUBLIC"  "Frontend (public)"
probe "$FE_HTTPS"   "Frontend HTTPS 8443 (if configured)" "-k”
