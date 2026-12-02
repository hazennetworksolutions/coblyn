#!/usr/bin/env bash
# /usr/local/sbin/coblyn-deploy-gate - forced command of the Coblyn deploy key
# (authorized_keys: restrict,command="/usr/local/sbin/coblyn-deploy-gate"). Same pattern as Sinopia,
# separate key, gate and directory. Allowed:
#   (1) rsync writes, locked to /var/www/coblyn/incoming (rrsync -wo)
#   (2) coblyn-release <REL> <RUN_ID>    (the script validates the arguments)
#   (3) coblyn-release-sha256            (the workflow's drift check)
set -euo pipefail
CMD="${SSH_ORIGINAL_COMMAND:-}"
log() { logger -t coblyn-deploy-gate -- "$*"; }
case "$CMD" in
  'rsync --server '*)
    log "rsync"; exec /usr/bin/rrsync -wo /var/www/coblyn/incoming ;;
  'coblyn-release-sha256')
    exec sha256sum /usr/local/sbin/coblyn-release ;;
  'coblyn-release '*)
    read -r -a A <<< "$CMD"
    [ "${#A[@]}" -eq 3 ] || { echo "gate: wrong number of arguments" >&2; exit 2; }
    log "release ${A[1]} run ${A[2]}"
    exec /usr/local/sbin/coblyn-release "${A[1]}" "${A[2]}" ;;
  *)
    log "refused: ${CMD:0:120}"; echo "gate: command refused" >&2; exit 1 ;;
esac
