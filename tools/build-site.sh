#!/usr/bin/env bash
# Builds the public site into dist/site: the miner game (web/miner) with its own copy of three.js.
# Static files only; nothing to compile. Usage: tools/build-site.sh [version]
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="${1:-dev}"
# refresh the vendored three.js when the local copy of the package exists (CI uses the committed copy)
if [ -d node_modules/three ]; then node tools/vendor-three.mjs >/dev/null; fi
rm -rf dist/site
mkdir -p dist/site
rsync -a --exclude '.DS_Store' web/miner/ dist/site/
echo "$VERSION" > dist/site/VERSION
# gates: the site must not reach outside its folder, and the key files must be there
if grep -RIl -e 'node_modules' dist/site --include='*.html' --include='*.js' --exclude-dir=vendor; then
  echo "error: reference outside the site folder" >&2
  exit 1
fi
for f in index.html app.js scene.js models.js gnome.js economy.js badges.js miner.css assets/og.jpg assets/favicon.svg vendor/three/three.module.js; do
  [ -s "dist/site/$f" ] || { echo "error: missing $f" >&2; exit 1; }
done
# every modulepreload must name a file that exists, spelled exactly as the code imports it (a stale ?v=
# would download the module twice)
for href in $(sed -n 's/.*rel="modulepreload" href="\([^"]*\)".*/\1/p' dist/site/index.html); do
  [ -s "dist/site/${href%%\?*}" ] || { echo "error: modulepreload $href is missing" >&2; exit 1; }
  grep -rqF "/${href##*/}'" dist/site --include='*.js' || { echo "error: modulepreload $href does not match an import" >&2; exit 1; }
done
echo "dist/site ($VERSION): $(find dist/site -type f | wc -l | tr -d ' ') files, $(du -sh dist/site | cut -f1)"
