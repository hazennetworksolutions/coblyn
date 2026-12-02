// Copies only the three.js files the miner uses into web/miner/vendor/three/ (so the game folder is
// self-contained and can be published as a static site). Follows relative imports of each addon.
// Usage: node tools/vendor-three.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules/three'); // npm install (devDependency of the repo root)
const game = join(root, 'web/miner');
const out = join(game, 'vendor/three');
rmSync(out, { recursive: true, force: true });

// addons imported by the game code
const entries = new Set();
for (const f of readdirSync(game).filter((f) => f.endsWith('.js'))) {
  for (const m of readFileSync(join(game, f), 'utf8').matchAll(/from '(?:three\/addons|\.\/vendor\/three\/addons)\/([^']+)'/g)) entries.add(m[1]);
}
const queue = [...entries].map((p) => join(src, 'examples/jsm', p));
const seen = new Set();
while (queue.length) {
  const file = queue.pop();
  if (seen.has(file)) continue;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:from|import)\s*'(\.{1,2}\/[^']+)'/g)) queue.push(resolve(dirname(file), m[1]));
}
const copy = (from, to) => {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
};
// the minified build (same code, half the transfer); the addons import it under the plain name
copy(join(src, 'build/three.module.min.js'), join(out, 'three.module.js'));
copy(join(src, 'LICENSE'), join(out, 'LICENSE'));
// addons import the bare specifier 'three'; point them at the vendored core (no import map needed,
// so the page has no inline script and a strict CSP works)
for (const f of seen) {
  const to = join(out, 'addons', relative(join(src, 'examples/jsm'), f));
  mkdirSync(dirname(to), { recursive: true });
  const rel = relative(dirname(to), join(out, 'three.module.js'));
  writeFileSync(to, readFileSync(f, 'utf8').replace(/from 'three';/g, `from '${rel}';`));
}
const pkg = JSON.parse(readFileSync(join(src, 'package.json'), 'utf8'));
writeFileSync(join(out, 'VERSION'), `three ${pkg.version} (MIT), copied by tools/vendor-three.mjs\n`);
console.log(`three ${pkg.version}: core + ${seen.size} addon files → ${relative(root, out)}`);
