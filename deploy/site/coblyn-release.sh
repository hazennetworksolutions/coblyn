#!/usr/bin/env bash
# coblyn-release - publishes a Coblyn static release on the web server (server side)
# Install: install -o root -g root -m 755 coblyn-release.sh /usr/local/sbin/coblyn-release
# Called only through /usr/local/sbin/coblyn-deploy-gate:  coblyn-release <REL> <RUN_ID>
# Flow: payload gates -> releases/<REL> -> nginx -t -> atomic symlink + reload -> checks
#       -> on failure roll back to the previous release and check again -> prune (keep 3)
# Touches only /var/www/coblyn and reloads nginx (never restarts it). Other sites are not touched.
set -euo pipefail
umask 022
export LC_ALL=C

REL="${1:-}"; RUN_ID="${2:-}"
[[ "$REL" =~ ^(v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?|manual-[0-9]+-[0-9a-f]{7})$ ]] || { echo "ERROR: bad REL"; exit 2; }
[[ "$RUN_ID" =~ ^[0-9]{1,20}$ ]] || { echo "ERROR: bad RUN_ID"; exit 2; }

SITE_HOST=testnet.coblyn.xyz
BASE=/var/www/coblyn
RELEASES=$BASE/releases
LIVE=$BASE/current
INCOMING=$BASE/incoming/run-$RUN_ID
KEEP=3
MIN_FILES=25
# path|min_bytes|expected_text   ('|' cannot appear in the text)
CHECKS='/|2500|<title>Coblyn · GPU mining on Gno.land</title>
/app.js|20000|E.newState
/economy.js|8000|export const BADGES
/vendor/three/three.module.js|500000|REVISION
/assets/og.jpg|50000|JFIF'
NOTFOUND_PATH='/surely-no-such-page-coblyn/'
NOTFOUND_NEEDLE='Nothing at this address'

exec 9>/run/lock/coblyn-release.lock
flock -n 9 || { echo "ERROR: another coblyn release is running"; exit 1; }

abort() { echo "ERROR: $*"; rm -rf -- "$INCOMING"; exit 1; }

fetch() {  # fetch <path> <body> <headers> -> HTTP code (straight to nginx, Cloudflare bypassed)
  curl -s -k --max-time 15 -o "$2" -D "$3" -w '%{http_code}' \
    --resolve "$SITE_HOST:443:127.0.0.1" "https://$SITE_HOST$1" || echo 000
}

verify() {  # verify <full|basic>
  local kind="$1" ok=0 tmp hdr code size p m n h
  tmp=$(mktemp); hdr=$(mktemp)
  if [ "$kind" = full ]; then
    while IFS='|' read -r p m n; do
      [ -n "$p" ] || continue
      code=$(fetch "$p" "$tmp" "$hdr"); size=$(wc -c < "$tmp" | tr -d ' ')
      if [ "$code" != 200 ]; then echo "  FAIL $p -> code $code"; ok=1; continue; fi
      if [ "$size" -lt "$m" ]; then echo "  FAIL $p -> body too small ($size < $m)"; ok=1; continue; fi
      if ! grep -qaF -- "$n" "$tmp"; then echo "  FAIL $p -> text missing: '$n'"; ok=1; continue; fi
      echo "  OK   $p -> $code, $size bytes"
    done <<< "$CHECKS"
    code=$(fetch /app.js "$tmp" "$hdr")
    grep -qiE '^content-type: (application|text)/javascript' "$hdr" || { echo "  FAIL /app.js is not served as JavaScript"; ok=1; }
    code=$(fetch /VERSION "$tmp" "$hdr")
    if [ "$code" != 200 ] || [ "$(tr -d '\n' < "$tmp")" != "$REL" ]; then echo "  FAIL /VERSION is not $REL"; ok=1; else echo "  OK   /VERSION -> $REL"; fi
  else
    code=$(fetch / "$tmp" "$hdr")
    if [ "$code" != 200 ]; then echo "  FAIL / -> $code"; ok=1; fi
  fi
  code=$(fetch "$NOTFOUND_PATH" "$tmp" "$hdr")
  if [ "$code" != 404 ]; then echo "  FAIL missing path -> $code (must be 404)"; ok=1
  elif [ "$kind" = full ] && ! grep -qF "$NOTFOUND_NEEDLE" "$tmp"; then echo "  FAIL 404 body is not the game's page"; ok=1
  else echo "  OK   missing path -> 404"; fi
  fetch / "$tmp" "$hdr" > /dev/null
  for h in 'x-frame-options: DENY' 'x-content-type-options: nosniff' 'strict-transport-security: max-age=63072000' "content-security-policy: default-src 'self'"; do
    grep -qi -- "^$h" "$hdr" || { echo "  FAIL header missing: $h"; ok=1; }
  done
  rm -f "$tmp" "$hdr"
  return "$ok"
}

PREV=$(readlink -f "$LIVE" 2>/dev/null || true); [ -d "$PREV" ] || PREV=""

rollback() {
  echo '!!! CHECKS FAILED - ROLLING BACK'
  if [ -z "$PREV" ]; then echo 'WARNING: no previous release - look by hand'; exit 1; fi
  ln -sfn "$PREV" "$LIVE.new"; mv -T "$LIVE.new" "$LIVE"
  if nginx -t -q; then systemctl reload nginx; sleep 2
  else echo 'URGENT: nginx -t failed during rollback - manual fix needed'; exit 1; fi
  echo "Rolled back -> $PREV"
  local kind=full; case "$(basename "$PREV")" in legacy-*) kind=basic ;; esac
  if verify "$kind"; then echo 'Previous release is healthy.'; else echo 'URGENT: checks still fail after rollback - manual fix needed!'; fi
  exit 1
}

# 1) Payload gates (on disk, before anything is served)
{ [ -d "$INCOMING" ] && [ ! -L "$INCOMING" ]; } || { echo "ERROR: $INCOMING missing"; exit 1; }
for f in index.html 404.html app.js scene.js models.js gnome.js economy.js miner.css VERSION vendor/three/three.module.js assets/og.jpg; do
  [ -f "$INCOMING/$f" ] || abort "payload is missing $f"
done
[ "$(tr -d '\n' < "$INCOMING/VERSION")" = "$REL" ] || abort "VERSION in the payload is not $REL"
[ -z "$(find "$INCOMING" ! -type f ! -type d -print -quit)" ] || abort "symlink or special file in the payload"
[ -z "$(find "$INCOMING" -name '* *' -print -quit)" ] || abort "file name with a space (macOS ' 2' copy?)"
[ -z "$(find "$INCOMING" \( -name '.env*' -o -name '*.pem' -o -name '*.key' -o -iname '*secret*' -o -name '.*' \) -print -quit)" ] || abort "secret-like or hidden file in the payload"
COUNT=$(find "$INCOMING" -type f | wc -l | tr -d ' ')
[ "$COUNT" -ge "$MIN_FILES" ] || abort "too few files ($COUNT < $MIN_FILES)"
chown -R root:root "$INCOMING"
echo "Previous: ${PREV:-none}  New: $REL ($COUNT files)"
[ "$(basename "${PREV:-/none}")" != "$REL" ] || abort "$REL is already live - bump the version"

# 2) Release directory
rm -rf -- "${RELEASES:?}/${REL:?}"
mv -T -- "$INCOMING" "$RELEASES/$REL"
NEW=$RELEASES/$REL

# 3) nginx must be valid before anything changes (the vhost itself is installed by hand)
if ! nginx -t -q 2> /tmp/coblyn-nginx-t.log; then
  cat /tmp/coblyn-nginx-t.log; echo "ERROR: nginx -t failed - live site untouched"; exit 1
fi

# 4) Atomic symlink + reload
ln -sfn "$NEW" "$LIVE.new"; mv -T "$LIVE.new" "$LIVE"
systemctl reload nginx
echo "Symlink -> $NEW, nginx reloaded"
sleep 1

# 5) Checks
echo '--- post-release checks ---'
verify full || rollback

# 6) Prune: keep the newest KEEP releases (legacy-* never pruned) and the live one
CUR=$(basename "$(readlink -f "$LIVE")")
cd "$RELEASES"
{ ls -1dt -- */ 2>/dev/null || true; } | sed 's#/$##' | { grep -v '^legacy-' || true; } | tail -n +"$((KEEP + 1))" |
while read -r d; do
  [ "$d" != "$CUR" ] || continue
  echo "removing old release: $d"; rm -rf -- "${RELEASES:?}/$d"
done
find "$BASE/incoming" -mindepth 1 -maxdepth 1 -name 'run-*' -mmin +120 -exec rm -rf -- {} + 2>/dev/null || true
echo '--- releases ---'; ls -1dt -- */ | sed 's#/$##'
echo "DEPLOY OK: $REL"
