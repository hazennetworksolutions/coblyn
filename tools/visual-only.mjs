// The light switch and the whiteboard log are visual only: they never touch the farm, the move log, the
// save or anything the chain replays. This test checks it in the source, so a later change that crosses
// the line fails CI:
//   1. The score path (economy.js, chain.js, verify-core.js) knows nothing of the lights or the board log.
//   2. The 3D side (scene.js, props.js, screen.js) imports no game logic beyond read-only economy constants,
//      and never saves, settles or acts.
//   3. In app.js, the light switch handler and the board log write only their own storage keys: no act(),
//      no save(), no assignment to the farm state `st`, no economy call that changes it.
//   4. Their storage keys are separate from the save key.
// Run: node tools/visual-only.mjs
import { readFileSync } from 'node:fs';

const dir = new URL('../web/miner/', import.meta.url);
const src = (f) => readFileSync(new URL(f, dir), 'utf8');
let fail = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fail++;
};

// the body of the block that starts at the first match of `head` (brace matching; the source has no braces in strings here)
function block(text, head) {
  const at = text.indexOf(head);
  if (at < 0) return null;
  const open = text.indexOf('{', at + head.length - 1);
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(open, i + 1);
  }
  return null;
}

// 1. the score path
const VISUAL = /lights|daylog|FarmBoard|farmBoard|boardLog/;
for (const f of ['economy.js', 'chain.js', 'verify-core.js']) check(!VISUAL.test(src(f)), `${f} does not mention the light switch or the board log`);

// 2. the 3D side
const scene = src('scene.js');
const sceneImports = [...scene.matchAll(/^import .* from '(\.\/[^']+)'/gm)].map((m) => m[1].replace(/\?v=\d+$/, ''));
check(!sceneImports.some((p) => ['./app.js', './chain.js', './storage.js', './verify-core.js'].includes(p)), 'scene.js imports no app, chain or storage code');
check(/^import \{ ROOMS, card \} from '\.\/economy\.js/m.test(scene), 'scene.js takes only ROOMS and card (read-only) from economy.js');
for (const f of ['scene.js', 'props.js', 'screen.js']) {
  const s = src(f);
  check(!/(?<![.\w])(settle|newSeason|act|save)\(|\bE\./.test(s.replace(/\/\/.*$/gm, '')), `${f} never settles, acts or saves`);
}
check(!/from '\.\/(?!vendor\/)/.test(src('screen.js')), 'screen.js imports only three.js');
const apply = block(scene, '  applyLights() {');
const setL = block(scene, '  setLights(on) {');
check(apply && setL && !/localStorage\.setItem\((?!LIGHTS_KEY)/.test(apply + setL), 'Scene.setLights / applyLights write only the lights key');

// 3. app.js: the switch and the board log
const app = src('app.js');
const handler = block(app, "$('lightBtn').addEventListener('click', () => {");
const renderBtn = block(app, 'function renderLightBtn() {');
const log = block(app, 'function boardLog(day, rec) {');
check(!!(handler && renderBtn && log), 'found the light switch handler and the board log in app.js');
const WRITES = /\bact\(|\bsave\(|\bst(\.\w+)+\s*(=(?!=)|\+=|-=|\+\+|--)|\bst\.\w+\.(push|splice|pop|shift)\(|\bE\.(settle|newSeason|migrate|newState)\(/;
for (const [name, body] of [['light switch handler', handler], ['light button render', renderBtn], ['board log', log]]) {
  check(body && !WRITES.test(body), `${name}: no act(), save(), farm-state assignment or economy mutation`);
}
check(log && /localStorage\.setItem\(DAYLOG_KEY,/.test(log) && !/localStorage\.setItem\((?!DAYLOG_KEY)/.test(log), 'board log writes only its own key');

// 4. separate keys
const save = /const SAVE = [^;]*'(coblyn:miner:[^']*)'/.exec(app)?.[1];
const lightsKey = /const LIGHTS_KEY = '([^']+)'/.exec(scene)?.[1];
const dayKey = /const DAYLOG_KEY = '([^']+)'/.exec(app)?.[1];
check(!!(save && lightsKey && dayKey) && ![lightsKey, dayKey].some((k) => k.startsWith('coblyn:miner')), `storage keys apart from the save (${save}): ${lightsKey}, ${dayKey}`);

if (fail) {
  console.log(`\n${fail} check(s) failed`);
  process.exit(1);
}
console.log('\nVisual only: the light switch and the board log cannot change a farm, a move or a replay.');
