#!/usr/bin/env node
// Mutation testing for the Gno package and realm: each mutant breaks one replay, limit, season or badge rule
// in a copy of the code inside a gno source tree, runs the unit tests, and must make at least one of them fail.
// Gas file tests are left out of these runs (any code change moves their gas numbers, which would "kill" every
// mutant for the wrong reason); only behaviour tests count.
//
// Usage: node tools/mutants.mjs <gno-source-dir> [--only <name>]
// Needs the gno binary at <gno-source-dir>/build/gno (or $GNOBIN); tools/ci-gno-test.sh builds it.
// Exit code 0 only if every mutant is killed and the unmutated code passes.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GNO = resolve(process.argv[2] || '');
if (!process.argv[2]) { console.error('usage: node tools/mutants.mjs <gno-source-dir> [--only <name>]'); process.exit(2); }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const GNOBIN = process.env.GNOBIN || join(GNO, 'build', 'gno');

const PKG = 'realms/p/miner/v2';
const RLM = 'realms/r/miner/v2';
const modOf = (dir) => /module\s*=\s*"gno\.land\/([^"]+)"/.exec(readFileSync(join(ROOT, dir, 'gnomod.toml'), 'utf8'))[1];
const EX = join(GNO, 'examples', 'gno.land');
const dest = (dir) => join(EX, modOf(dir));

// [name, file, find, replace]: find must occur exactly once in the file.
const MUTANTS = [
  // log limits
  ['max 500 lines', `${RLM}/miner.gno`, 'if line >= MaxLogLines {', 'if line > MaxLogLines {'],
  ['max 20,000 bytes', `${RLM}/miner.gno`, 'if n > MaxLogBytes {', 'if n > MaxLogBytes+1 {'],
  ['max 2,000 card ids per log', `${RLM}/miner.gno`, 'if idsTotal > MaxLogCardIDs {', 'if idsTotal > MaxLogCardIDs+1 {'],
  ['max 1,000 card ids per line', `${RLM}/miner.gno`, 'if len(a.ids) >= MaxCardIDs {', 'if len(a.ids) > MaxCardIDs {'],
  ['card id range size check', `${RLM}/miner.gno`, 'if len(a.ids)+w-v >= MaxCardIDs {', 'if len(a.ids)+w-v > MaxCardIDs {'],
  ['card id range must ascend', `${RLM}/miner.gno`, 'if w < v {', 'if w < v-1 {'],
  ['at most 9 digits per argument', `${RLM}/miner.gno`, 'if end-i > 9 {', 'if end-i > 10 {'],
  ['rgb flag 0 or 1 (buy)', `${RLM}/miner.gno`, "a.op == 'b' && a.x[1] > 1", "a.op == 'b' && a.x[1] > 2"],
  ['rgb flag 0 or 1 (rig swap)', `${RLM}/miner.gno`, "a.op == 'w' && a.x[2] > 1", "a.op == 'w' && a.x[2] > 2"],
  ['claims cannot be logged', `${RLM}/miner.gno`, "case 'K':", "case 'k':"],
  // timestamps
  ['MaxAhead limit', `${RLM}/miner.gno`, 'if ts > t+MaxAhead {', 'if ts > t+MaxAhead+1 {'],
  ['MaxAhead clamp to block time', `${RLM}/miner.gno`, 'if ts > t {', 'if ts > t+1 {'],
  ['MaxBackdate (too old)', `${RLM}/miner.gno`, 'case ts < t-MaxBackdate:', 'case ts < t-MaxBackdate-1:'],
  ['skip lines at or before the last Collect', `${RLM}/miner.gno`, 'case ts <= after:', 'case ts < after:'],
  ['skip out-of-order lines', `${RLM}/miner.gno`, 'case ts < prev:', 'case ts < prev-1:'],
  ['order follows replayed lines only', `${RLM}/miner.gno`, 'prev = ts', 'prev = after'],
  // replay
  ['refused move is skipped, not counted', `${RLM}/miner.gno`, 'skip(a.line, err.Error())\n\t\t\t\tcontinue', 'skip(a.line, err.Error())'],
  ['applied moves are counted', `${RLM}/miner.gno`, 'applied++', 'applied += 0'],
  ['Collect claims at block time', `${RLM}/miner.gno`, 'st.Claim(t)', 'st.Claim(t - 1)'],
  ['Collect records its block time', `${RLM}/miner.gno`, 'p.lastCollect = t\n\tp.collects++', 'p.lastCollect = t - 1\n\tp.collects++'],
  ['Collect counter', `${RLM}/miner.gno`, 'p.collects++', 'p.collects += 0'],
  ['Collect only from a wallet', `${RLM}/miner.gno`, 'if !cur.Previous().IsUserCall() {\n\t\tpanic("collect directly', 'if false {\n\t\tpanic("collect directly'],
  ['Join only from a wallet', `${RLM}/miner.gno`, 'if !cur.Previous().IsUserCall() {\n\t\tpanic("join directly', 'if false {\n\t\tpanic("join directly'],
  // season end
  ['lines dated at the season end are cut', `${RLM}/miner.gno`, 'case a.raw >= end:', 'case a.raw > end:'],
  ['a Collect at the season end replays nothing', `${RLM}/miner.gno`, 'over := t >= end', 'over := t > end'],
  ['a season ends to the millisecond', `${RLM}/miner.gno`, 'return n < seasonAt(t)', 'return n <= seasonAt(t)'],
  ['rollover badge is the stored result', `${RLM}/season.gno`, 'b := eco.RankBadge(p.proj)', 'b := eco.RankBadge(p.proj / 2)'],
  ['a new farm enters the ladder', `${RLM}/season.gno`, 'r.ladder.Add(v)', 'r.ladder.Move(p.proj, v)'],
  // badges and ladder (package)
  ['Pearl threshold', `${PKG}/params.gno`, '{"Pearl", 3300000,', '{"Pearl", 3300001,'],
  ['Diamond threshold', `${PKG}/params.gno`, '{"Diamond", 5200000,', '{"Diamond", 5199999,'],
  ['a badge is earned at its threshold', `${PKG}/ladder.gno`, 'if v >= int64(Badges[i].Min) {', 'if v > int64(Badges[i].Min) {'],
  ['ladder counts results with a badge', `${PKG}/ladder.gno`, 'l.Counted += d', 'l.Counted += 2 * d'],
  ['ladder counts Pearl and above', `${PKG}/ladder.gno`, 'l.PearlPlus += d', 'l.PearlPlus += 2 * d'],
  // mining
  ['mining stops at the monitoring window', `${PKG}/state.gno`, 'w := st.LastClaim + int64(st.WatchHours())*Hour; w < end {', 'w := st.LastClaim + int64(st.WatchHours())*Hour + Hour; w < end {'],
  ['mining stops at the season end', `${PKG}/state.gno`, 'if se := st.SeasonEnd(); se < end {', 'if se := st.SeasonEnd() + Hour; se < end {'],
];

function copyPkg(dir) {
  const d = dest(dir);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  for (const f of readdirSync(join(ROOT, dir))) {
    if (f.endsWith('_filetest.gno')) continue; // gas file tests: see the header
    if (f.endsWith('.gno') || f === 'gnomod.toml') copyFileSync(join(ROOT, dir, f), join(d, f));
  }
}
function test(dirs) {
  for (const dir of dirs) {
    const r = spawnSync(GNOBIN, ['test', './' + modOf(dir)], { cwd: EX, env: { ...process.env, GNOROOT: GNO }, encoding: 'utf8', timeout: 600000 });
    if (r.status !== 0) return false;
  }
  return true;
}

execFileSync(GNOBIN, ['version'], { stdio: 'ignore' });
copyPkg(PKG);
copyPkg(RLM);
const started = Date.now();
if (!test([PKG, RLM])) { console.error('the unmutated code does not pass its tests: fix that first'); process.exit(1); }

let killed = 0, total = 0;
const survived = [];
for (const [name, file, find, replace] of MUTANTS) {
  if (only && name !== only) continue;
  total++;
  const dir = file.startsWith(PKG) ? PKG : RLM;
  const target = join(dest(dir), file.slice(dir.length + 1));
  const src = readFileSync(join(ROOT, file), 'utf8');
  const n = src.split(find).length - 1;
  if (n !== 1) { console.error(`mutant "${name}": the code to mutate occurs ${n} times in ${file}; update the mutant`); process.exit(2); }
  writeFileSync(target, src.replace(find, replace));
  // a package mutant can show up in the realm's tests too
  const dead = !test(dir === PKG ? [PKG, RLM] : [RLM]);
  writeFileSync(target, src);
  if (dead) killed++; else survived.push(name);
  console.log(`${dead ? 'killed  ' : 'SURVIVED'}  ${name}`);
}
console.log(`\n${killed}/${total} mutants killed (${Math.round((Date.now() - started) / 1000)} s)`);
if (survived.length) { console.log('survived: ' + survived.join('; ')); process.exit(1); }
