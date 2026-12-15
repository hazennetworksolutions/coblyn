#!/usr/bin/env bash
# Runs the Gno packages and realms of this repo against a gno source tree (CI and local).
# Usage: tools/ci-gno-test.sh <gno-source-dir> [package dir under realms/ ...]
# Each package dir holds a gnomod.toml; it is copied to examples/gno.land/<module path> inside the
# gno tree (like Sinopia's remote-test.sh does on the test server), then `gno lint` + `gno test` run.
# The gno binary is built from that tree if $GNOBIN is not set.
set -euo pipefail
cd "$(dirname "$0")/.."
GNO_SRC=$(cd "${1:?gno source dir}" && pwd)
shift || true
DIRS=("$@")
[ ${#DIRS[@]} -gt 0 ] || DIRS=(realms/p/miner/v2 realms/r/miner/v2 realms/r/tavern realms/r/alpha)

GNOBIN=${GNOBIN:-$GNO_SRC/build/gno}
if [ ! -x "$GNOBIN" ]; then
  echo "building gno from $GNO_SRC"
  (cd "$GNO_SRC" && go build -o "$GNOBIN" ./gnovm/cmd/gno)
fi

PKGS=()
for d in "${DIRS[@]}"; do
  d="${d%/}"
  mod=$(grep -m1 '^module' "$d/gnomod.toml" | sed -E 's/^module *= *"([^"]+)".*/\1/')
  case "$mod" in gno.land/*) ;; *) echo "bad module '$mod' in $d" >&2; exit 2;; esac
  rel="${mod#gno.land/}"
  dest="$GNO_SRC/examples/gno.land/$rel"
  rm -rf "$dest"
  mkdir -p "$dest"
  cp "$d"/*.gno "$d"/gnomod.toml "$dest/"
  PKGS+=("./$rel")
done

cd "$GNO_SRC/examples/gno.land"
export GNOROOT="$GNO_SRC"
rc=0
for p in "${PKGS[@]}"; do
  echo "=== LINT $p"
  "$GNOBIN" lint "$p" || rc=1
  echo "=== TEST $p"
  "$GNOBIN" test "$p" || rc=1
done
exit $rc
