#!/usr/bin/env bash
# Builds the mainnet (gnoland-1) copy of the Gno code from realms/, which stays the Onyx deployment.
# The only difference is the namespace: on mainnet the packages live under the registered name
# nym-coblyn000 instead of the deployer address, so every package path
#   gno.land/{p,r}/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/...  becomes  gno.land/{p,r}/nym-coblyn000/...
# (imports, gnomod.toml, gnoweb links, test expectations). The admin address is unchanged: it is an
# address, not a path.
#
# Usage: tools/mainnet-stage.sh <out-dir> [--deploy]
#   <out-dir>/realms/{p/miner/v2,r/miner/v2,r/tavern}: every file, for tests (tools/ci-gno-test.sh accepts them)
#   --deploy: only the files that go on chain, the same lists as on Onyx: the miner package and realm without
#             tests, the Tavern with its test file.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${1:?out dir}
DEPLOY=${2:-}
ADDR=g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06
NYM=nym-coblyn000
rm -rf "$OUT"
for d in realms/p/miner/v2 realms/r/miner/v2 realms/r/tavern; do
  mkdir -p "$OUT/$d"
  for f in "$d"/*.gno "$d"/gnomod.toml; do
    b=$(basename "$f")
    if [ "$DEPLOY" = "--deploy" ] && [ "$d" != realms/r/tavern ]; then
      case "$b" in *_test.gno|*_filetest.gno) continue;; esac
    fi
    sed -e "s#/p/$ADDR/#/p/$NYM/#g" -e "s#/r/$ADDR/#/r/$NYM/#g" "$f" > "$OUT/$d/$b"
  done
done
# Nothing path-shaped may keep the address; the admin address line must.
if grep -rn "/[pr]/$ADDR" "$OUT" >/dev/null; then echo "address path left in $OUT" >&2; exit 1; fi
grep -q "admin   = address(\"$ADDR\")" "$OUT/realms/r/miner/v2/miner.gno" || { echo "admin line changed" >&2; exit 1; }
echo "$OUT: $(find "$OUT" -type f | wc -l | tr -d ' ') files, namespace $NYM${DEPLOY:+ (deploy set)}"
