# Coblyn: mining game design (2026-11-12)

User direction (2026-11-12):
- No filled-square / placement puzzle.
- The player mines a token like BTC: starts with a weak card and upgrades their cards as they mine.
- There will be a market.
- The economy will be balanced, the graphics more realistic, and the game will run in the browser.

This document is the game's design. Code: `web/miner/`. Economy model `web/miner/economy.js`, balancing tools
`tools/miner-sim.mjs` and `tools/miner-tune.mjs`.

## 0. Economy v2 (2026-11-13) — current

> This section replaces the card, electricity and market parts of sections 1–9 below. Game
> text is now **entirely English** (user rule); room names are Bedroom, Garage, Warehouse and
> Data Center, badges have 10 tiers (current list: "Badge ladder v2").

### Why it changed

The first full playtest season ended with a Gold badge, 4.25M value and a data center. The playtester made three comments:
1. The economy is too linear: halving comes, it gets harder, the price drops.
2. Over time all cards become unprofitable.
3. There should be more card models.

Measurement (v1, Warehouse):
- **Electricity was almost free.** Even the weakest card earned 5 times its electricity by season end,
  so cards never actually ran at a loss.
- **The "unprofitable" feeling came from payback.** At season end the best card paid for itself only in 488 hours,
  the weakest card in 23 hours. Upgrading late in the season was pointless.
- **There was no season end.** After day 28 the game went on forever (fixed: badge screen and new
  season).

### What changed

1. **Card generations (16 models).** A new series comes out at every halving and is ~60% more efficient than the previous one:
   Spark (day 0), Volt (day 7), Storm (day 14), Quasar (day 21). Each series has Lite, Core, Pro and Max
   models. The class lock depends on mined value and triples every generation.

   | Model | Release | MH/s | W | MH/W | List price (real) | Lock (value) |
   |---|---|---|---|---|---|---|
   | Spark Lite | day 0 | 8 | 80 | 0.10 | 25 | 0 |
   | Spark Core | day 0 | 20 | 133 | 0.15 | 106 | 300 |
   | Spark Pro | day 0 | 50 | 227 | 0.22 | 450 | 3,000 |
   | Spark Max | day 0 | 120 | 375 | 0.32 | 1,836 | 20,000 |
   | Volt Lite | day 7 | 12 | 75 | 0.16 | 37 | 0 |
   | Volt Core | day 7 | 31 | 129 | 0.24 | 164 | 900 |
   | Volt Pro | day 7 | 78 | 222 | 0.35 | 702 | 9,000 |
   | Volt Max | day 7 | 186 | 363 | 0.51 | 2,846 | 60,000 |
   | Storm Lite | day 14 | 19 | 74 | 0.26 | 59 | 0 |
   | Storm Core | day 14 | 48 | 125 | 0.38 | 254 | 2,700 |
   | Storm Pro | day 14 | 120 | 213 | 0.56 | 1,080 | 27,000 |
   | Storm Max | day 14 | 288 | 352 | 0.82 | 4,406 | 180,000 |
   | Quasar Lite | day 21 | 30 | 73 | 0.41 | 93 | 0 |
   | Quasar Core | day 21 | 74 | 120 | 0.62 | 392 | 8,100 |
   | Quasar Pro | day 21 | 186 | 206 | 0.90 | 1,674 | 81,000 |
   | Quasar Max | day 21 | 447 | 341 | 1.31 | 6,839 | 540,000 |

2. **Electricity is a real cost.** Room electricity (real BLK/kWh): Bedroom 60, Garage 48, Warehouse
   36, Data Center 25. Old-generation Lite and Core models run at a loss in expensive rooms in the second half
   of the season and shut down. Max models live longer because they are efficient.
3. **Market cycle** (same for everyone, updated daily):
   - **BLK value:** ×1.8 at halving. Rises by up to 12% toward the halving ("rally"), fluctuates ±3%
     daily.
   - **Card demand:** ×0.92 after halving (dip), rises to ×1.08 toward the halving.
   - **Launch premium:** a new model is up to 35% more expensive in its first days; it fades in 2 days.
   - **Generation discount:** ×0.82 as each generation ages.
   - **Capitulation:** 25% of the network leaves after halving and returns within 3 days. A short window of opportunity.
   - **Interface:** the price change since yesterday (▲/▼), the market state ("rally", "post-halving dip")
     and the countdown to the next series are shown.
4. **Daily deals** no longer show the same model twice. Early access comes from the nearest
   model that is not yet unlocked.
5. **Display scale.** Network hashrate and block reward are shown multiplied by 1,000 (the player's share does not change); in a
   single-player test the network does not look smaller than the player.
6. **Save migration.** v1 saves are converted to v2 automatically: the 7 tiers map to the new models, badge names
   are translated to English.

### Balance (model, `node tools/miner-sim.mjs`)

| | Active (3×10 min a day) | Daily (1×10 min) | Bot (hourly) | Joins mid-season |
|---|---|---|---|---|
| Volt / Storm / Quasar | 7.4 / 14.4 / 21.4 | 7.8 / 14.8 / 21.8 | 12.4 / 14.0 / 21.0 | 14.4 / 14.4 / 23.4 |
| Garage / Warehouse / DC | 1.9 / 5.9 / 13.4 | 3.8 / 7.8 / 14.8 | 1.7 / 4.7 / 12.4 | 15.4 / 18.9 / — |
| Season value | 5.91M (Gold) | ×0.84 (Gold) | ×0.92 | 0.56M (Bronze) |

- **Tuning order:**
  - With electricity ×1.4 the daily player dropped to ×0.46: expensive electricity cuts early compound growth
    more for those who log in rarely.
  - So electricity went down to ×0.85, the data center from 1.2M to 900k, the garage from 4k to 3k.
- **Hypothesis:** A human player does not hoard and save the way the proxy does. The first playtest season (Gold, 4.25M,
  DC at the end) landed close to the model's "active" row.

### RGB edition and new venues (2026-11-13)

**RGB edition (Pro and Max cards):** The cheap classes (Lite, Core) have no RGB edition.
- Speed and consumption are the same as the standard edition.
- Price is 8% higher.
- When sold second-hand, 62% of the price comes back; 40% for the standard edition.
- The logic of the choice:
  - A player who will replace the card in a few days gains from RGB.
  - A player who will use the card to the end loses a little.
- Daily deals sometimes offer an RGB edition.
- Look: the light strip and fan rings flow like a rainbow. All RGB cards light up in sync on the same color wave.
- The save keeps the card's `rgb: true` field.

**Rooms (indexes the save, the `key` field drives the scene):**

| Room | Rig × slot | Electricity | Price (real) |
|---|---|---|---|
| Bedroom | 1 × 4 | 60 | starting |
| Garage | 3 × 6 | 48 | 3,000 |
| **Container Farm** | 4 × 8 | 42 | 12,000 |
| Warehouse | 6 × 8 | 36 | 80,000 |
| Data Center | 10 × 8 | 25 | 900,000 |
| **Arctic Hall** | 14 × 8 | 15 | 2,000,000 |

- **Container Farm** softens the 26-fold jump between the Garage and the Warehouse. Inside:
  - corrugated steel walls and a plywood floor,
  - spinning exhaust fans on the end wall,
  - shutters, LED tubes and a fuse panel.
- **Arctic Hall** is the endgame goal. With hydroelectric power, electricity is very cheap and old cards stay profitable longer. Inside:
  - insulated panels,
  - a window band showing the northern lights and an illuminated dam,
  - spinning air intake fans on the side wall and snow blown inside.
- **Gnome count:** 1 in the Bedroom and Garage, 2 in the Container Farm and Warehouse, 3 in the Data Center and Arctic Hall.
- **Save migration v2 → v3:** Room index 2 and above shifts by +1 (Warehouse 2 → 3, Data Center 3 → 4). Rooms in the history shift the same way.

**Simulation (`node tools/miner-sim.mjs`):**

| Player type | Before | After |
|---|---|---|
| Active | 5.91M (Gold) | 6.19M (Gold) |
| Daily | 4.95M | 4.87M (×0.79, Gold) |
| Bot | ×0.92 | ×1.06 (same badge) |
| Late joiner | 0.56M | 0.82M (Bronze) |

- Thanks to the Container Farm the late joiner progresses faster.
- The proxy that always picks RGB stays at ×0.98, so RGB is a small cosmetic cost.
- The Arctic Hall price was chosen by measurement:
  - At 3M players reach it only on day 25. Since they spend their money saving up, value drops (active player 5.37M).
  - At 1.2–1.5M the bot reaches Platinum.
- The old Platinum threshold (7M) was reachable only by the bot in the simulation. That is why the badge thresholds were re-chosen below.

### Badge thresholds, based on the human player (2026-11-13)

**Problem:** The old thresholds (Silver 1.5M, Gold 4M, Platinum 7M) were tuned for the perfect proxy. The perfect proxy makes the best move an unlimited number of times at every login. The real player was saying "I played a lot, Silver".

**Imperfect proxies added to the simulation:** they run with the `run(..., { human })` option.

| Proxy | Moves per session | Overclocking | Move choice |
|---|---|---|---|
| Human | at most 4 | no | random among the top 3 candidates |
| Skilled | at most 10 | yes | among the top 2 candidates |

Daily proxies skip the game one day a week.

**Season-end values and new badges:**

| Player | Value | Badge |
|---|---|---|
| Human logging in every other day | 0.29M | Bronze |
| Late joiner | 0.82M | Bronze |
| Daily human | 1.38M | Silver |
| Active human (3 a day) | 1.92M | Gold |
| Daily skilled | 2.04M | Gold |
| Daily perfect | 4.87M | Platinum |
| Active skilled | 5.62M | Platinum |
| Active perfect | 6.19M | Platinum |
| Bot | 6.56M | Platinum |

**New thresholds:** Bronze 200k, Silver 1M, Gold 1.8M, Platinum 4.5M. Bronze came down from 250k when rig replacement arrived, details below.
- Frequency alone is not enough: a human who logs in three times a day but moves hastily stays at Gold.
- Platinum needs both regular visits and good moves.
- The output of `node tools/miner-sim.mjs` now also includes rows for the human proxies.

### Badge ladder (2026-11-13, most recent)

**Ladder:** Four badges were too few; the ladder grew to 9 tiers. Metals come first, then stones.
- **Onyx** and **Pearl** refer to the names of the Gno.land test networks (`onyx-1`, `pearl-1`).
- Each badge has its own gnome hat:
  - Onyx: black, with a gold band.
  - Pearl: pearl white.
  - Sapphire: sapphire blue.
  - Diamond: icy bright.
- The starting cards granted for the next season grow as the tier rises.

| Badge | Threshold (value) | Who reaches it in the simulation | Next season start |
|---|---|---|---|
| Copper | 100k (formerly 25k) | every day in the first week only (163k), logging in 3 times a week (203k) | 2 × Spark Lite |
| Bronze | 250k (formerly 200k) | logging in every other day (0.29–0.40M) | Spark Core |
| Silver | 600k | late joiner, starting on day 14 (0.82M) | Spark Core + Lite |
| Gold | 1.2M | daily human (1.38M) | Spark Pro |
| Platinum | 1.8M | active human, human 2 a day, daily skilled (1.8–2.0M) | Spark Pro + Core |
| Onyx | 2.5M (formerly 3M) | human/medium + bulk OC (2.85–3.1M) | Spark Max |
| Pearl | 3.4M (formerly 4.2M) | good player + OC | Spark Max + Core |
| Sapphire | 4.5M (formerly 5.2M) | daily perfect (4.9M), skilled + OC (5.3–5.6M) | Spark Max + Pro |
| Diamond | 6M | active perfect (6.2M), bot (6.6M) | 2 × Spark Max |

- **"Medium" proxy:** makes 6 moves per session, overclocks, picks among the top 3 candidates.
- **Assessment:**
  - Each player type lands on a separate tier.
  - Diamond requires near-perfect and frequent play.
  - Frequency alone takes you up to Platinum. Beyond that, good decisions are needed.
- This table replaces the 4-badge thresholds in the "Badge thresholds, based on the human player" section below.

### Onyx first release scope — FROZEN (2026-11-16)

A "hardening round" with Hazen's approval. Everything outside this list waits for the second release. This list must be finished before any new feature is added.

**In scope (Onyx v1):**
- Game: web/miner, guest mode and chain mode.
- `p/…/coblyn/miner/v2`: economy.
- `r/…/coblyn/miner/v2`:
  - `Start`, `Join`, `Collect(log)`;
  - shared 28-day seasons;
  - season rollover and badge history (v1: fixed thresholds + Sapphire/Diamond by ranking once finalized; v2: every badge a fixed threshold);
  - `FinalizeSeason` (v1 only);
  - `Render` (season, season pages, player page).
- Client:
  - Adena connection and Join;
  - Collect transaction, gas estimation;
  - adopting the chain state.
- **Interface to add** (done in v0.5.2):
  - a "Collect before the cooldown ends" warning: in the Facility and once as a notification;
  - a "finalize season" button: anyone can press it, each press is one transaction and closes at most 30 farms.
    Gas estimate (15M + 3M × 30) × 1.2 ≈ 126M; fee ~4.2 GNOT.
  - Season info refreshes every 5 minutes.
- **Arctic Hall vectors** (review L3, done in v0.5.2): room 5, 14 rigs, 110 cards, 186 moves.
  Gno gives exactly the same result as JS.
- **Fixing the independent review findings.**
  - Critical and High: required before release.
  - Medium: either fixed or accepted with a rationale.

**For the second release (Onyx v2 and later):**
- Badge NFT: soulbound mint, on-chain drawing package (`badges.mjs` → Gno), the Sinopia engine question.
- In-game badge image and share card download.
- Per-move gas optimization (required before mainnet).
- Bot countermeasures (event day limits, etc.).
- Game features such as heat/maintenance, achievements, research tree, day/night.

**Also before mainnet:**
- Gas optimization;
- a second independent review;
- namespace and the GovDAO process;
- a talk with the Gno team about brand and mascot use.

**Process rules:**
- CI runs on every push: JS syntax, simulation, JS↔Gno vector match, site build, badge SVG check, Gno lint+test (v1.7.0 then; v1.8.0 from 19 Nov, v1.9.0 since 17 Dec 2026, v0.6.85).
- No release starts before CI passes.
- If `economy.js` changes, the Gno package is updated in the same commit.
- Code that goes on chain cannot be changed. Every realm change is tried first on the test server and in CI, then on Onyx.

### Mainnet Season 1 and after (15–17 Dec 2026, v0.6.71–v0.6.87)

- **Season 1 on Gno.land mainnet** (`gnoland-1`): `Start` at block 2301172, 15 Dec 2026 16:00 UTC → 12 Jan 2027
  16:00 UTC, on `gno.land/r/nym-coblyn000/coblyn/miner/v2`. `https://coblyn.xyz` plays mainnet,
  `https://testnet.coblyn.xyz` stays on Onyx; the same files pick the network by host name (`chain.js`).
- **Live farm monitor (v0.6.76, `web/miner/screen.js`).** The screens in every room draw the farm from the HUD
  numbers once a second: hashrate and its history, each rig with its slots, wallet, pool, the next halving, the season
  and the chain status. The bedroom monitor is clickable: the first click moves the camera to it, the second opens the
  chain section.
- **Verify a player (v0.6.81, `web/miner/verify/`).** A page with no wallet: the browser reads a player's
  transactions from the indexer, replays them with `economy.js` through `web/miner/verify-core.js` (the same core as
  `tools/verify-player.mjs`) and compares every value with the realm's `State` and `PlayerSeason`. The chain is
  queried only when the button is pressed.
- **CI on gno v1.9.0 (v0.6.85).** Mainnet moved to v1.9.0 on 15 Dec; see the re-measurement in "Gas optimization".
- **Light switch and the whiteboard log (v0.6.87).** A 💡 button next to View turns the room lights off: lamps and
  daylight go dark, the environment light drops, and a few point lights (up to six on a computer, up to three on a
  phone) stand in for what shines: the rigs, a screen, the winter tree. The garage whiteboard writes one line per
  season day (rigs, cards, hashrate), a hashrate line, the next badge and a note that follows the farm. Both are
  visual only: the preference (`coblyn:lights`) and the day log (`coblyn:daylog`) are their own keys, apart from the
  save, and `tools/visual-only.mjs` (CI) checks that neither can change a farm, a move or a replay.

### Errata: comments in the deployed realm v2 (9 Dec 2026)

The live realm `r/…/coblyn/miner/v2` cannot be edited, so two comments in it still describe realm v1:

- `realms/r/miner/v2/miner.gno`, package comment: "Sapphire and Diamond by rank within the season". In v2 every
  badge, Sapphire and Diamond included, is a fixed score threshold (`eco.Badges`, `eco.RankBadge`), as
  `realms/p/miner/v2/ladder.gno` and `realms/r/miner/v2/season.gno` state.
- `realms/r/miner/v2/miner.gno`, `RulesVersion`: "rank badges at the season end". Read it as "badges at the season
  end". `RankBadge`, `Cuts` and `diamondCutoff` keep their v1 names; in v2 they return the fixed thresholds and the
  counts at or above them.

The code is correct; only the comments are older. Realm v3 updates them.

### Sapphire and Diamond by ranking on chain (2026-11-16; replaced by fixed thresholds in realm v2, 2026-11-25)

**Hazen's decision:** "Top percent makes sense, based on the total number of people." Added to the realm (`season.gno`, `rank_test.gno`). The guest (local) game keeps the fixed thresholds.

**Rule:**
- Copper–Pearl are awarded by fixed threshold.
- All players of season n (N) are ordered as follows:
  - rounded season value, largest to smallest;
  - on a tie, whoever joined the season first;
  - if that is also tied, the smaller address.
- E = the number of players who passed the Pearl threshold (3.3M). These players sit at the very top of the ranking.
- **Diamond:** the first min(ceil(2%·N), E) players.
- **Sapphire:** the next ones, until the total reaches min(ceil(5%·N), E).
- A player below Pearl gets their own threshold badge and takes no slot.
- Before finalization, the badge and the next season's starting cards are capped at Pearl. Finalization only upgrades the badge in the history.

**Finalization:**
- `FinalizeSeason(n, max)`:
  - Anyone can call it, 3 days after the season ends.
  - First it closes players who did not come back with their season-end value, in chunks (`max` ≤ 200).
  - Then it ranks and writes Diamond/Sapphire.
  - Calling it again changes nothing. It emits a `SeasonFinal` event.
- `Season()` now also returns the `finalizedThrough` field.
- **Render:**
  - The season page has "if the season ended now" markers.
  - Each season has its own page: `season/<n>`.
  - On the player page badges are shown as "(final)" or "(provisional)".

**Edge cases:**
- Moves dated to a closed season are skipped with the "Season already closed" error.
- Once finalization starts, nobody can join that season.

**Tests:** 15 unit tests and 8 file tests.
- Diamond/Sapphire counts with N=1/7/50/120 players.
- Pearl floor, tie order.
- Pearl boundary.
- Cooldown period.
- Chunked finalization.

**Gas:**

| Operation | Gas | Note |
|---|---|---|
| Closing 200 passive players | 574M | ~2.9M per player; the client should use chunks of 30–50 |
| Ranking a 1000-player season | 18.5M | |
| Join | 1.70M | |
| Daily Collect | 26.5M | |

### Diamond raised to 5.2M (2026-11-16)

**Measurement:** With events on, 2.7% of a 600-player population reached Diamond (threshold 4.6M). The best of the real-time population scored 5.46M; the boundary of the top 2% is 5.21M.

**Decision:** Diamond became 5.2M; the top ~2% of the population gets it.

**Hazen's 7.15M:** It comes from making frequent, bot-like moves with the test speed-up (`#debug`). The hourly bot in the simulation also scores 6.5–8.3M.

**Permanent solution (Track B):** Once a shared season arrives on chain, tie Diamond (and maybe Sapphire) to the season ranking instead of a fixed threshold, e.g. "the top 2% of the season".

### Track B: chain architecture (2026-11-15, design)

**Goal:** Season value and badge should be verifiable on Gno.land. The "on-chain" claim should stay honest.

**Trust model (recomputation):**
- The game is played instantly in the browser. The client writes each move with a timestamp to a move log.
- **"Collect" = chain transaction.** The log up to that moment goes to the realm with `Collect(log)`.
- The realm re-runs the same economy in Gno: each move at its own time, `settle` then apply. Collection happens at block time.
- The on-chain state is authoritative. After the transaction the client replaces its own state with what it reads from the realm. Last-digit differences between JS's and Go's `exp` results thus become irrelevant.
- **What it prevents:**
  - Writing fake value or badges.
  - Moves not in the rules (the realm applies the same rules).
  - Cheating the supervision period. Collection time is block time; a "claim" move in the log is not accepted.
- **Log rules:** Timestamps must be after the last on-chain collection, before block time, and in increasing order.
- **Left to the game rules (next releases):**
  - Anti-bot rules, such as event day limits.
  - Picking moves retroactively within the window. For example, having "bought" a card at yesterday's flash sale price. The economy is already deterministic and tomorrow is visible in advance, so the gain is small. If needed, a "move timestamp at most X hours back" limit is added in a next step.
- **Wallet-less player:** Plays locally as before ("guest"). Does not enter the ranking or get badges.

**Seasons:** On chain, seasons are shared by everyone.
- The admin calls `Start(startUnix)`. Season n starts at `start + (n−1)·28 days`.
- The event calendar is the same for everyone, keyed by season number.
- A player joining mid-season gets the economy's newcomer boost (BOOST).
- When the season ends, the next Collect first closes the old season: `settle` up to the season end, value and badge are written to the history. Then the new season starts (`newSeason`, with the badge's starting cards).

**Computation step:** `settle` uses a 1-hour step instead of 5 min (same in JS and Gno). In the simulation the result is the same within one per mille. A one-day log costs 24 steps. At each step cards are summed by group (model, OC, RGB); gas grows with the variety of models, not the number of cards.

**Move log format:** One move per line, `time|op|args`. Time in ms (same as JS), arguments separated by commas.

| Op | Meaning | Arguments |
|---|---|---|
| `b` | buy card | `t,rgb(0/1)` |
| `o` | daily offer | `k` |
| `s` | sell | `id` |
| `c` | overclock | `id` |
| `C` | bulk overclock | `id;id;…`; consecutive ids `a-b` (e.g. `202-240`), at most 1000 ids |
| `w` | replace rig | `r,t,rgb` |
| `r` | buy rig | — |
| `m` | move | — |
| `u` | upgrade supervision | — |

Since card IDs are assigned deterministically with `nextId`, they come out the same on chain.

**Packages** (namespace `g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06`, same as season0, on Onyx and in the repository; on mainnet `nym-coblyn000`, staged by `tools/mainnet-stage.sh`):
- `gno.land/p/…/coblyn/miner/v2`: pure economy, a one-to-one Gno counterpart of `economy.js`. Golden vector tests are generated from JS (`tools/miner-vectors.mjs`).
- `gno.land/r/…/coblyn/miner/v2`: realm.
  - `Start`, `Collect(cur, log)`.
  - Queries: `State(addr)` JSON, `Season()` JSON.
  - `Render`: season ranking, badge distribution, player page.

**Badge:** First an in-realm record (player history + season counts). Once sinopia4 is on Onyx, minting with Sinopia's non-transferable collection.

**Blocker (resolved before 1 Dec 2026):** The Onyx package approver had not been opening new packages since 2026-11-08 (2026-11-15: 62 packages in the queue). Development and tests run on a separate gno test tree; release to Onyx waits for the approver.

**Status (2026-11-16): package and realm ready, tests passing** (separate gno tree on the test server, gno develop).

`p/…/coblyn/miner/v2`:
- Gno counterpart of `economy.js`.
- Golden vectors (`tools/miner-vectors.mjs`):
  - noise 240 cases, bit-for-bit identical.
  - 3,075 daily values, largest difference 2e-16 relative.
  - 537 moves in 4 scenarios, largest difference 1.1e-14 relative.
  - All integers, strings, error messages and JSON are identical.
- For gas, cards are summed by (model, OC) groups. `math` tables are precomputed. One day's computation dropped from 47.9M to 18.2M.
- `ocMany` no longer counts the same ID twice; fixed in JS and Gno together.

`r/…/coblyn/miner/v2`:
- **API:** `Start(startMs)` (admin), `Join()`, `Collect(log)`, `State(addr)`, `Season()`, `Render("" | "<addr>")`. Events: Join, Collect, SeasonEnd, SeasonStart.
- **Moves:** An invalid move does not drop the whole transaction; it is reported as `skipped[{i, err}]`.
- **Season change:** A move in the log that falls into the next season closes the old season at that moment. Every season played is written to the history.
- **Clock drift:** A timestamp up to 2 minutes in the future is clamped to block time.
- **Parser:** String processing in Gno is expensive (~4–10k gas per byte). Since `strings.Split` alone took 18M, a single-pass parser was written.
- **Tests:** 10 unit tests and 6 file tests. Covered: log validation, skipped moves, 12-hour supervision, season rollover and badge, newcomer boost, Render ranking.

**Gas** (each with its own baseline measurement subtracted):

| Operation | Gas |
|---|---|
| Join | 1.6M |
| Daily Collect on an 80-card farm (10 moves, 24 hours) | 26.2M |
| Per move | ~1.6–4M |
| Bulk overclock line (80 cards) | ~10M |
| 500 moves | 0.5–0.9 billion gas, does not fit in one transaction |

**Gas safeguards in the client:**
- The client estimates gas from the log: 5M + 4M per move + 0.15M per ID in bulk OC, with a 40% margin.
- When the estimate exceeds 150M the player is shown a "Collect soon" warning.
- A log above 300M is not sent.
- Fee: gas / 30 ugnot.

**Next steps:**
- Once the Onyx approver opens, uploading the packages, `Start` and an end-to-end test with real Adena.
- Before mainnet, lowering gas per move (e.g. not rebuilding the groups on every move).

### Track A: events, sound and first-minute guide (2026-11-15)

**Daily events** (`E.EVENTS`, `E.eventOf(day, season)`):
- An event happens on roughly a third of days. The first two days and halving days have no event.
- The calendar changes every season. The same season day is the same for everyone.
- **Bad events:**
  - Energy crisis: electricity ×1.5.
  - Heat wave: earnings −10%.
  - Hash rush: difficulty +12%.
- **Good events:**
  - Flash sale: cards −25%.
  - Miner exodus: difficulty −20%.
  - Windy day: electricity −50%.
- The player sees the next day's event. This gives rise to "sell today, buy tomorrow" decisions.
- **On screen:**
  - A "Today / Tomorrow" band at the top left of the 3D view.
  - A notification and sound when an event starts; the gnomes react.
  - Flash sale also shows in the market.

**Balance (8-season average, no events ↔ with events):**
- Perfect active player: 6.19M → 5.61M (min 4.54, max 6.22). Events make optimizing everything harder.
- Daily medium player: 2.97M → 2.94M (min 2.40, max 3.11).
- In the first try the bad events weighed too much (active −15%). Electricity ×1.8 → ×1.5, heat −15% → −10%, rush +20% → +12%, exodus −15% → −20%, wind −40% → −50% were applied.
- In the simulation events can be turned off with `EVENT_SWITCH.on`. The calendar is chosen with `run(..., { season })`.

**Population check (400 players, events on):**
- Badge shares: Copper 8%, Bronze 10%, Silver 8%, Gold 9%, Platinum 9%, Onyx 9%, Topaz 6%, Pearl 3%, Sapphire 1%, Diamond 3%, no badge 36%.
- The thresholds remain valid.

**Open issue (from Track B, i.e. must be solved before the chain and shared ranking):**
- The hourly bot scores ×1.4–1.65 more than the active proxy on some event calendars. Range over 4 seasons: ×0.95–1.65.
- Measured by leaving a single event on. Most of the cause is the proxy's decision rule: it makes wrong decisions such as selling a card that looks unprofitable on an event day, and the bot makes up for them hourly.
- Not a problem right now since the game is single-player with local saves.
- When ranking arrives countermeasures may be needed: e.g. a per-player card limit during a flash sale, a move limit on the event day itself.

**Sound** (`web/miner/sound.js`; the current set is described in "Sound" (2026-11-25) below):
- Generated entirely with Web Audio. No sound files, compatible with a strict CSP.
- The fan hum changes with the number of running cards (logarithmic) and with the room.
- **One-shot sounds:**
  - purchase, collect,
  - box landing, box opening, card insertion,
  - overclock, sale, error,
  - good and bad event,
  - badge, halving, click.
- **Background music:** Am7–Fmaj7–Cmaj7–G6 loop, 68 BPM, very quiet.
- **Volume levels (2026-11-19, v0.6.10):** two sliders in the side panel: Sound (effects and fan hum) and Music, 0–100%, in steps of 5; gain is the square of the slider (so the lower half is usable too). The buttons mute completely (Sound mutes all audio). Moving a slider unmutes that sound. The setting is stored in the browser.

### Performance: graphics tiers (2026-11-19, v0.6.11)

Measurement (Apple M2, Data Center, 80 cards, 968×693 canvas): previously every device opened at the highest quality; with pixel ratio 2 and all effects one frame took 57 ms (≈17 FPS). Causes: retina pixel ratio, GTAO + bloom (7–11 ms), 1.14M triangles (the 254 fan rotors alone 326K).

- **Geometry:** fan rotor 1284 → ~330 triangles (blade curve 8 → 4 segments, no bevel, hub 24 → 12), case profile curveSegments 24 → 12, rings, heat pipes and cables with fewer segments. Total in the Data Center 1.14M → 684K triangles (−40%); no visible difference in close-ups.
- **Tiers (`scene.js` GFX_LEVELS):** High = pixel ratio ≤1.5 + shadows + bloom + window area lights (GTAO was part of High until 0.6.64; removed on 6 Dec 2026 because its noisy occlusion blurred the thin rig frames and card edges); Medium = ≤1.25 + shadows + bloom; Low = 1 (1.25 on mobile), no effects or shadows. Side-by-side measurement under the same conditions: old default 131.9 ms → High 78.8, Medium 52.4, Low 30.6 (Low 4.3× faster; since the measurement was done in a hidden browser pane the absolute values are high, the ratios hold).
- **No area lights on Low and Medium (v0.6.21, v0.6.22):** The RectAreaLights of the window and ceiling panels are computed per pixel for every light. They were the cause of the stutter in the later rooms even on Low, while their contribution to the screen is 2–4% of the brightness. Off on Low and Medium (`area` flag, `Scene.applyArea`), on for High (the soft sheen of the panels on the floor). Low frame: Data Center 11.5 → 3.8 ms, Arctic Hall 14.2 → 4.1 ms; Medium frame in the Arctic Hall 46.4 → 15.7 ms. Ruled out as the cause (measured): draw calls (CPU side ~1.2 ms in the Data Center), garbage collection (~2.6 KB allocated a frame), gnome and rotor simulation (< 0.1 ms), matrix updates (0.02 ms). Still open on the UI side: the market list is rebuilt with `innerHTML` every 3 s (~2.3 ms on an M2).
- **High keeps only the window lights (v0.6.30):** the ceiling panels' area lights are off on High too (`area: 'window'`; `areaLight(..., window)` marks the bedroom and arctic hall windows). Side-by-side 1920×1080 captures with the panels on and off showed no visible difference. Full rooms, High, M2, old and new in turn: Arctic Hall (112 cards) 24.3–26.4 → 16.8–17.9 ms at pixel ratio 1 and 38.7–40.6 → 25.0–25.2 ms at 1.5 (a retina Mac); Data Center (80 cards) 22.1–22.6 → 13.2–14.2 ms and 34.9–35.4 → 21.4–22.1 ms.
- **Shadow map drawn once (v0.6.29):** `renderer.shadowMap.autoUpdate = false`; the map is redrawn only when something that casts changes (room build, `update()` with new rigs or cards, a quality change). Everything that moves casts no shadow: gnomes, their boxes and hand truck, and every spinning part (`Scene.spin`, cleared in `buildRoom`). The gnomes get a soft contact shadow instead (a shared radial-gradient disc under each one). The rest of the image is unchanged (same shadow map). Measured on the full Arctic Hall (112 cards), old and new in turn, same conditions, M2: Medium 9.9–11.7 → 9.2–10.4 ms, 373 → 264 draw calls; High 39 → 38 ms, 736 → 518 draw calls; Low unchanged (4.1–4.3 ms). Note: an earlier estimate in a hidden browser pane (−6.5 ms) was too high.
- **The two heaviest rooms full (2026-11-23, M2, default view):** Data Center with 80 cards: Low 4.4 ms, Medium 9–10 ms, High 35 ms. Arctic Hall with 112 cards: Low 4.1–4.3 ms, Medium 9.2–10.4 ms, High 38 ms. On High most of the frame is the area lights (~13 ms) and GTAO (~11 ms); Auto drops such a machine to Medium.
- **"Compute what never moves only once" (measured, user's idea):** a shadow map drawn once per room / tier change saves 6–8 ms on High and 1–3 ms on Medium (the gnomes would then need a cheap blob shadow; not done yet). `matrixAutoUpdate = false` on static objects saves nothing (370–390 objects left after batching). Caching the static layer while the camera is still would save ~3 ms on Low; on High GTAO and bloom still run every frame. Not done.
- **Dev tools (`web/dev/`, not part of the site):** `overlap.js` finds props that sink into each other, into the rigs, the gnome walkway, the box dock, the winter tree spot or through a wall (oriented boxes, 15-axis separation test). `perf.js` measures frame cost with the GPU synced (works with a hidden browser pane) and runs the before/after bench per room.
- **Auto (default):** desktop starts from High, mobile from Low; if the average over a 60-frame window exceeds 24 ms (≈42 FPS) it drops one tier. After loading, a room change and a tier change it waits 2.5 s (shader compilation). The chosen tier is stored; on the next launch it tries one tier above.
- **Idle frame cap:** If there is no input for 4 s (and a measurement window has finished at that tier) every second frame is drawn; fans keep spinning, GPU load halves.
- **Panel:** below the sound sliders, Graphics: Auto / High / Medium / Low; in Auto the chosen tier is shown next to it.
- Module version tag `?v=3` (JS files are cached for 4 hours; so old and new files do not mix).
- **Controls:** "Sound" and "Music" buttons at the bottom of the right panel; the setting is stored in `coblyn:sound`. Sound starts on the first click (browser rule). It stops when the tab is hidden.
- Box opening and card insertion sounds play at the moment the gnome starts the job (gnome job `onArrive`).

**First-minute guide:** On a new save `st.tip = 1`. 5 steps:
1. Collect,
2. buy a card from the Market,
3. Cards tab,
4. Facility tab,
5. 12-hour supervision, halving and "Got it".

- Each step marks the relevant button with an orange ring and advances when the player does that thing.
- Skipped with "Skip tips". "Start over" restarts the guide. Not shown to existing players.

### Name: Coblyn (2026-11-23, v0.6.15)

The game's name is **Coblyn**: in Welsh folklore, a mine spirit that knocks to show miners the rich vein.

- Package paths: `p|r/<address>/coblyn/miner/v2`.
- Text on the badges: "COBLYN". Realm headers: "# Coblyn".

**Brand (v0.6.16):** Logo and images are under `art/brand/` (source `brand.mjs`, notes in README). The site uses: `favicon.svg`, 32 px PNG, `apple-touch-icon`, the new `og.jpg` (also `twitter:image`) and the symbol next to the title in the top bar (`assets/coblyn-symbol.svg`).

**Chain:** An earlier deployment under a previous path was abandoned.

**Domain (2026-11-23, v0.6.19–v0.6.20):** The site was at `https://coblyn.hazennetworksolutions.com`.

**Domain (2026-12):** The testnet game moves to `https://testnet.coblyn.xyz`; `coblyn.xyz` and `www.coblyn.xyz` redirect to it until mainnet, when the apex serves mainnet. Since 15 Dec 2026 (v0.6.71) `https://coblyn.xyz` plays Season 1 on Gno.land mainnet and `testnet.coblyn.xyz` stays the Onyx test site; both serve the same release. The old address redirects there too (301, path and query kept). Browser storage belongs to an address, so guest farms, unsent moves and streaks saved on the old address do not carry over; on-chain farms reload from the realm.
- Server: a separate Let's Encrypt certificate (valid until 2027-03-01, checked 17 Dec 2026) and its own 443 block in nginx.
- Share tags, canonical and the post-release check in Actions (`SITE_HOST`) use this domain.
- The release script on the server checks this domain and the page title. The site root on the server keeps its internal name.

**Onyx upload (2026-11-23):** The packages were uploaded. Key `sinopia-onyx-deployer2`. All three packages are inert, awaiting approval. Start was not called.

| Package | Height | Gas |
|---|---|---|
| `p/…/coblyn/miner/v1` | h1350484 | 86.0M |
| `r/…/coblyn/miner/v1` | h1350514 | 55.5M |
| `r/…/coblyntest/miner/v1` | h1350508 | 55.5M |

These v1 packages were superseded by v2 before they were enabled (see "Realm v2" below).

- Total cost about 0.26 GNOT.
- The test realm is an exact copy of the main realm.

**Test switch (v0.6.18, removed in v0.6.54):** When the site was opened with `?realm=test` it connected to the test realm.
- The top bar showed "TEST REALM".
- The save was separate (`coblyn:miner:v1:test`); the normal game's guest farm was not touched.
- Purpose: to try the Join and Collect flow with a real wallet before the season starts.
- The main season always ran on `CHAIN.pkg`.

**Alpha edition (2026-12-01, v0.6.54):** every badge of season 1 (the Alpha Season) carries a gold alpha seal in the upper-left of the emblem, mirroring the winter seal; share cards add an ALPHA pill. Plates stay under 9.2 KB with both seals. Only season 1 gets it, so it is never given again.

**Alpha Season on the main realm (2026-12-01, v0.6.54):** `Start` on `r/…/coblyn/miner/v2` at h1549860 opens season 1 on 3 Dec 2026 15:00 UTC (planned to 31 Dec 15:00 UTC; closed early by `Halt` on 15 Dec 2026, block 1875095, before Season 1 on mainnet). The `?realm=test` switch is removed: the site plays the main realm only (a local `?chain=local` rehearsal and `#debug` remain for development). The rehearsal realm stays deployed but the site no longer opens it.

### Sound (2026-11-25, v0.6.39)

Every sound is still synthesized in `web/miner/sound.js` (no audio files, strict CSP). The set was reworked for character and for cost. Measurements: `web/dev/sound-lab.html` renders the engine offline, plays each sound, and compares it with a local copy of an older `sound.js` in `web/dev/old/` (not part of the site).

**Effects.** Most energy stays under 4 kHz, and pitches are diatonic to C major / A minor, the music's key. The sounds that repeat a lot vary a little every time (pitch ±10–70 cents, coin count, timing).

| Event | Sound | Loudest 46 ms, dB(A) re full scale (old) |
|---|---|---|
| buy (card, offer, rig swap, monitoring) | register drawer thunk, two coins | −18 (−17) |
| collect | 4–5 coins rising on an A minor pentatonic run, then a pouch | −22 (−25) |
| event-good | two bells, G5 then C6 | −20 (−21) |
| badge | quick C major run, warm chord, soft sparkles | −23 (−22) |
| move (new) | roller door with rattling slats, then an F → C cadence | −23 (used the badge sound) |
| halving | falling noise sweep, sub drop with an octave above, D minor chord | −25 (−25) |
| rig (new) | steel frame clank, a bolt, a coin | −26 (used buy) |
| sell | latch release, two falling wooden notes, a coin | −26 (−28) |
| install | the card slides in, latch and clip snap, its fans spin up | −27 (−28) |
| event-bad | two low bells, G4 then E♭4 | −28 (−33) |
| oc | charge-up of two beating triangles, a bell when done | −31 (−35) |
| box | cardboard thud | −32 (−30) |
| error | two short muffled buzzes | −34 (−35) |
| unbox | tape rip (crackle curve), cardboard flaps | −37 (−38) |
| click | wooden tok | −40 (−41) |

- Rewards are loudest; frequent small sounds are quietest. The old card-install click was the brightest sound in the game (spectral centroid 3.7 kHz, 16% of its energy above 4 kHz); it is now 1.0 kHz and 0.1%.
- The music dips under the big effects: collect −1.4 dB, events −3 dB, badge and move −6 dB, halving −9 dB.
- A room move and a new rig now have their own sounds; a monitoring upgrade plays the buy sound (it was silent).

**Fan hum.** The loudness model is unchanged: it fades in over the first ~8 cards and then stays steady. Rooms differ in character, not loudness:

| Room | Lowpass | Resonance | Motor | Width | Air |
|---|---|---|---|---|---|
| Bedroom | 520 Hz | 180 Hz +2 dB | 98 Hz | 0.1 | 0.11 Hz breathing |
| Garage | 600 Hz | 240 Hz +3 dB | 92 Hz | 0.3 | 0.12 Hz |
| Container | 640 Hz | 310 Hz +5 dB (steel walls ring) | 86 Hz | 0.35 | 0.13 Hz |
| Warehouse | 700 Hz | 150 Hz +3 dB | 80 Hz | 0.6 | 0.09 Hz, deeper |
| Data center | 820 Hz | 420 Hz +1.5 dB | 120 Hz | 0.85 | 0.16 Hz |
| Arctic hall | 780 Hz | 200 Hz +2 dB | 110 Hz | 0.95 | 0.05 Hz gusts, ±110 Hz |

- Width comes from decorrelated stereo noise mixed with a mono copy at constant power (no reverb). A full farm sounds a little wider, never louder.
- Measured at 8 cards: bedroom −35.1 dB(A), every other room −33.0 to −33.7. Before: −34.1 in the bedroom rising to −31.7 in the arctic hall. Stereo correlation 0.99 in the bedroom, 0.38 in the arctic hall (0.17 with 80 cards).

**Music.** Same tempo, key and instruments (detuned pads, sparse triangle plucks, one echo), now 24 bars (~85 s) in six 4-bar sections, each with its own melody density, pad level and pad brightness: Am7 F C G6 (sparse start) · Am7 F C Gsus · F G6 Em7 Am7 · Am7 F C G6 (busier) · Dm9 Em7 Fmaj9 G6 · a breath (F C F G6, softer pads, few notes). The melody moves to a near note 70% of the time, stays between D4 and E5 and rests at the end of each section. The whole mix sits under 1 kHz (centroid ~210 Hz), below the bright part of the effects.

**Cost.** Measured on an M2; audio-thread time as a share of one core, from offline renders of the same scenes:

| Scene | Before | After |
|---|---|---|
| Sound on, no running cards | 0.47% | 0.08% |
| Data-center hum (80 cards) | 0.48% | 0.34% |
| Music only (Sound off) | 1.23% | 0.82% |
| Hum + music + an effect every 3 s | 1.40% | 1.30% |
| Stress: hum + music + an effect every 0.5 s | 5.1% | 3.9% |
| Sound and Music both off | context kept running | suspended, 0 |

- The DynamicsCompressor is gone: alone it cost ~0.18% of a core whenever signal passed, more than the whole hum chain. A WaveShaper soft limiter (0.014%) replaces it; it is transparent below −3 dBFS and the mix is levelled to stay under it.
- The hum is unplugged from the graph while it cannot be heard (no running cards, Sound off).
- Effects use fewer nodes: one oscillator plays a run of notes (coins, arpeggios), harmonic spectra are baked into PeriodicWaves (bell, mallet, soft square), clicks are a fast pitch fall instead of a noise burst. The badge went from 37 to 15 nodes. At most 48 one-shot sources live at once (badge, move, halving and error always play); all 15 effects fired 70 ms apart peaked at 36.
- Filter parameters run at k-rate. Level and room changes use linear ramps that end: a setTargetAtTime never ends and kept the hum ~40% more expensive.
- `latencyHint: 'balanced'`: a 10 ms buffer instead of 5.3 ms halves the audio thread's wake-ups.
- Main thread: nothing runs per frame; one `play()` takes 0.2–0.9 ms; the music scheduler ticks every 200 ms and stops in a hidden tab or with the music off.
- Frame time, Data Center with 80 cards on Low, sound on (music plus an effect every 0.5 s) vs off, three alternating runs each: desktop width, before 9.5 / 9.7 ms, after 9.2 / 9.1 ms; MOBILE width (375 px), before 7.5 / 8.5 ms, after 7.9 / 8.6 ms. p95 was ~12 ms (desktop) and ~11 ms (mobile) in every case. All differences are within run-to-run noise. Measured in a hidden browser pane, so absolute times are high; the comparison holds.

### Flicker sweep (2026-11-24, v0.6.37)

`web/dev/coplanar.js` finds z-fighting: two surfaces in the same plane (within 1.5 mm), facing the same way and overlapping, with different materials. Undersides and flush joints of one material are ignored. Fixed in this release:
- the bookshelf back panel against the skirting board,
- the Hazen logo on the bedroom monitor,
- the dashboards on the office desks and the crash cart (1 mm off their bezels),
- the breaker panel label,
- the rack beams' end faces against the deck (beams are now 3 mm longer at each end).

Remaining hits face a wall or have matching colours.

### Sound switch, fiber raceway (2026-11-24, v0.6.36)

- **Sound and Music are independent.** Sound off silences the effects and the fan hum only; the music keeps playing under its own switch. The music slider no longer turns the effects back on.
- **Data center fiber raceway.**
  - Its drops used to end in the air about 5 cm above the rack, and the glossy yellow glared under the key light.
  - Now they land in a steel cable tray on the rack's post tops, with a yellow fiber bundle in it.
  - The yellow is a matte plastic tone.

### Fan hum and graphics-card boxes (2026-11-24, v0.6.34)

- **Fan hum.** It used to grow with the card count (log scale up to 160 cards) and its lowpass opened with the farm and the room, up to 2,000 Hz. A data-center farm hissed six times louder than the first bedroom card.
  - Now the hum fades in over the first ~8 cards and then stays steady.
  - Rooms differ in colour only: lowpass 520–880 Hz, with the gain compensated for the brighter filter.
- **Graphics-card boxes.** Retail boxes now sit flatter (0.35 × 0.085 × 0.2 m) and use one 1024² atlas with four designs, one per card series:
  - Top sleeve: a three-fan card illustration and the series name.
  - Sides: the lid seam and a series band.
  - Ends: a barcode.
  - Bottom: plain.
  - Every face gets its own UV region (`Props.gpuBoxGeo`), so it is still one material and one merged draw call; the triangle count is unchanged.

### Realm v2: every badge is a fixed threshold (2026-11-25)

A security review of realm v1 found no Critical or High issue: no fund loss, no writing another player's farm, authority checks correct. It pointed at two edge cases of the rank badges of that time (Sapphire = top 5%, Diamond = top 2% of a season), which v2 removes by design:

- **Ties at the top.** The economy is deterministic, so clone accounts playing the same log in the same block tie exactly. A tie group bigger than the rank slots got no rank badge, and neither did anyone below it. In a 100-player season, 6 clones tied above the honest players set every Diamond and Sapphire to Pearl, permanently at the season end.
- **Rank slots grew with accounts.** Every account that reached Copper added to N, so about 50 scripted side accounts (≈600 transactions) opened one more Diamond slot.

**Decision (Hazen):** Sapphire and Diamond become fixed value thresholds like Copper … Pearl: Sapphire 4,200,000, Diamond 5,200,000 (the values `economy.js` already used for guest play).
- A result earns the highest threshold it reaches, however many other players do. No other account can take a badge away (ties) or create one (extra accounts).
- Diamond is earned by score alone, with no cap on how many players reach it. Anti-bot rules for mainnet are on the roadmap.

**Changes**
- Package and realm moved to `p|r/<addr>/coblyn/miner/v2` and `r/<addr>/coblyntest/miner/v2`.
- `eco.RankBadge(v)` is the threshold badge. `Ladder.Cuts()` only counts the results at or above the two thresholds (walk from the top down to 4.2M).
- `SeasonResult` keeps its fields: `diamondCutoff` and `sapphireCutoff` are now the fixed thresholds, `diamond` and `sapphire` the counts. The realm page states the thresholds; share cards no longer print a "TOP 2%" line.
- **Hardening from the review:**
  - A whole Collect log may name at most 2,000 card ids (`MaxLogCardIDs`; the client warns at 75% and refuses above).
  - `Decode` caps runs and sizes far above the game (64 rigs, 64 slots, 4,096 cards).
- Tests: `TestClonesTakeNoBadge` (package) and `TestRankTies` (realm) check that tied clones at the top change nobody else's badge. The rank-slot tests became threshold tests. Gas goldens were regenerated on v1.8.0.

**Onyx upload (2026-11-25):** v2 uploaded with `sinopia-onyx-deployer2`. All three packages are inert, awaiting approval; Start not called. The site points at v2 from v0.6.38.

| Package | Height | Gas |
|---|---|---|
| `p/…/coblyn/miner/v2` | h1399270 | 85.5M |
| `r/…/coblyn/miner/v2` | h1399274 | 54.8M |
| `r/…/coblyntest/miner/v2` | h1399276 | 54.8M |

### Retention: next goal, daily tasks, trophies (2026-11-27, v0.6.47)

Everything here lives only in the browser (own storage keys, never in the save or on chain) and gives
no BLK: the realm replays the same economy, so a browser-side reward would make Collect fail.

- **Next goal** (`web/miner/goals.js`, card at the bottom left of the stage): one goal with progress,
  chosen from the farm in this order: rigs stopped or about to stop → fill an empty slot (today's
  offer when cheaper, else the card with the best net earnings per BLK) → buy a rig → move room →
  monitoring upgrade → replace idle cards → next badge. "Collect, then …" when wallet + pool is
  enough. Clicking it opens the right tab and makes the control pulse.
- **Daily tasks**: three per UTC day, the same for everyone (a Collect task, "mine X BLK today" sized
  to about 6 hours of current net income, and one of buy / offer / overclock / share). Counted from
  the action-log letters, Collect and share. All three done = the day counts; consecutive days are
  the 🔥 streak.
- **Trophies**: 8, for streaks (3, 7, 14, 28 days), 10 completed days and achievements (5, 15, all).
  They stand on a small wall shelf in every room, at a spot found by a free-space and visibility
  search (clear of other props, not covered by the HUD cards). The shelf is merged by material:
  all 8 trophies add 11 draw calls in the Arctic Hall (251 → 262); fewer trophies, fewer calls.
- **HUD** (v0.6.48): the top bar is a grid that always fills the width: brand, How to play, the
  monitoring bar with Collect (it takes the free space, up to 600 px from 1760 px wide), the network
  line (from 1760 px; otherwise under the Market strip, and the halving countdown under the season
  clock), the three stats and the profile button with a short address (g1ab…wxyz). The profile
  button opens a panel with the season score and badge progress, place, streak, trophies,
  achievements, Leaderboard, Share, and the wallet actions.

### Player features: achievements, sharing, leaderboard, reminders (2026-11-23, v0.6.31)

All four are client-only: no change to the economy, the save format or the realm.

**Achievements** (`web/miner/achievements.js`)
- 27 goals in five groups: Start, Facilities, Cards, Season, On chain. For example: first Collect, packed rig, each facility, 40 and 100 cards, max overclock, each card generation, halvings survived, Copper/Gold/Pearl, a finished season, linking Adena, a Collect recorded on chain.
- Stored per browser under `<save key>:ach` (the test realm and local rehearsals keep their own).
- They give no BLK and are never sent on chain.
- Checked after every action and every 2 s; a toast and the badge sound announce each unlock.
- Shown as a grid in the Facility tab.

**Sharing** (`web/miner/social.js`)
- "Share my farm" writes a short post: facility, GPU count, season result, badge, and the place when linked. It ends with the site link.
- Phones open the system share sheet; desktops open a new X post. The site's og image becomes the preview.
- Since v0.6.79 the post names the chain as `@_gnoland` (the account) instead of the gno.land link: with the link in
  the text, X took the preview card from gno.land instead of coblyn.xyz. The post reads "… Can you beat it? Browser
  mining game on @_gnoland" (v0.6.80).

**Leaderboard**
- The realm keeps no per-season player list, but its `Join` and `Collect` events carry `player`, `season` and `projection`.
- The game reads those events from the network's public tx-indexer (`CHAIN.indexer`: `indexer.gno.land` on mainnet, the Onyx one on the testnet site; it allows browser requests, our own indexer does not). It keeps each player's latest projection for the season and ranks them; ties share a place.
- Names come from `r/sys/users.ResolveAddress` over our RPC.
- Badges follow the rank rule: Diamond and Sapphire from the realm's `SeasonResult` cutoffs, other badges by threshold up to Pearl.
- Top 20 are shown, plus the player's own row if lower. Before the shared season starts the dialog says so.
- The indexer host is in the site's CSP `connect-src` (server header file, installed 2026-11-23).

**Reminders**
- "Remind me" in the Facility tab offers browser notices 30 minutes before the monitoring window ends and at the end, while the page is open (a background tab works). The setting is `coblyn:remind`.
- It also offers a calendar event as an `.ics` file. This works with the page closed and has to be added again after each Collect. (A Google Calendar link was removed in v0.6.35.)

### Rooms and camera (2026-11-22, v0.6.13)

**Props (`web/miner/props.js`).** Each room got props in its own theme. All are made of boxes, cylinders and a few canvas textures; their materials are shared from a cache.
- Bedroom (until v0.6.21; see "Room redesign"): bookshelf, potted plant, standing fan, empty graphics card boxes, nightstand, pouf, pizza boxes, headphones, canned drinks, wall shelf, clock, rig cable.
- Garage (until v0.6.22; see "Room redesign"): mini fridge, drum fan facing the rig, tires, traffic cones, ladder, wire shelf, floor mat, toolbox on the workbench, "MINING IN PROGRESS" sign.
- Container Farm (until v0.6.24; see "Room redesign"): mat, toolbox, card boxes, laptop on a crate, temperature/humidity gauge, panel cable.
- Warehouse (until v0.6.25; see "Room redesign"): forklift, loaded and empty pallets, pallet jack, barrels, traffic cones, tape around the racks, office desk and chair, cabinets, wire shelf, "SAFETY FIRST" sign, clock.
- Data Center (until v0.6.26; see "Room redesign"): service cart, UPS panel, fire extinguishers, three-monitor monitoring desk, spare parts shelf, boxes, clock, "COLD AISLE" sign.
- Arctic Hall (until v0.6.27; see "Room redesign"): cooling pipes behind the racks, forklift, "HYDRO FEED" panel, cabinets, hanging coats, pallets, traffic cones, wire shelf.

Props were kept away from the rig rows, the walkway in front of the gnomes, the delivery point and the spot of the winter tree.

**Batched drawing (`Scene.batchStatic`).** Once a room is built, parts that never move are merged into a single mesh with those sharing the same material and shadow settings.
- Spinning fan blades stay separate.
- Blinking LEDs and winter bulbs are merged by material, speed and phase group; each group blinks together.
- Measurement (High quality, shadows included, main pass, measured):

| Room | Before | After |
|---|---|---|
| Bedroom | 99 | 88 |
| Garage | 124 | 127 |
| Container Farm | 233 | 175 |
| Warehouse | 186 | 169 |
| Data Center | 389 | 259 |
| Arctic Hall | 258 | 232 |

Values are draw call counts. Triangle count rose by between +0.4% and +11% depending on the room (Bedroom 27K → 30K, Arctic Hall 982K → 988K). Every room except the Garage is drawn with fewer draw calls than before.

**Camera.**
- Right-drag or two-finger pan.
- The mouse wheel zooms toward where the cursor points.
- The target is kept around the rigs, the camera in front of the back and side walls (`clampView`).
- Double-click zooms to the rig under it with a smooth transition (0.6 s); double-clicking empty space or the "⟲ View" button in the scene returns to the whole room.
- When a card is selected from the Cards list the camera goes to that card's rig.
- If the player starts dragging, the transition stops.
- `?v=4` is used because the module API changed.

### Room redesign, room by room (2026-11-23)

Goal: each room tells its own story with more original props, no prop overlaps any other prop (checked with `web/dev/overlap.js` at a 3 mm tolerance, normal and winter mode), and more detail without costing frame time. The user picks the props from a list with measured costs.

**Bedroom (v0.6.22): someone building their first rig.**
- New: a half-built second rig on the floor left of the desk (frame, motherboard and power supply, no cards); parts spread on the bed (an opened card box with foam, a card on its anti-static bag, risers, a screwdriver, zip ties); a cork board above the monitor with the plan (sketch of "rig #2, 6 slots", notes for Spark Core and Spark Lite, the power sum, a to-do list); a wall socket and a power strip with a power meter showing "318 W", the rig's cable plugged into it; a box fan in the window on a new ledge (the standing fan is gone); a router with blinking LEDs on the wall shelf; an orange hoodie over the chair.
- Overlaps fixed: headphones and cans moved to the free left corner of the desk, the mug and the keyboard out of the gnome walkway, the box dock in front of the rig, the rig's cable routed behind the desk instead of through the desk and the lamp, the plant inside the wall, small parts sunk into the desk. Rig feet sank 1 cm into every shelf (`models.js`); fixed in all rooms.
- The furniture of `Scene.bedroom()` is grouped by name (desk, monitor, bed, window …) so the overlap check sees each piece as one object.
- Default camera: target shifted (+0.5, −0.05, +0.2) and 1.5× farther, so the rig, the desk, the cork board, the router and the half-built rig are in view together.
- Cost (whole room in view, M2, before → after): Low 138 → 180 draw calls, 37K → 54K triangles, 1.9 → 2.3 ms; Medium 214 → 259 draw calls, 6.0 ms (unchanged: the area light is off there now). No FPS change at 60 FPS.

**Garage (v0.6.23): the hobby took over the garage.**
- New: an inline duct fan on top of the rig rack with a foil duct to a vent in the garage door; the door left open one panel's height (daylight outside, a pale spill of light on the floor); a breaker sub-panel "240 V · 30 A" with a conduit and a heavy-duty outlet at the rack; a card repair spot on the workbench (silicone mat, a card, a multimeter, a soldering station); a camp chair and a cool box with an open laptop; a shop vacuum for dusting the cards; a rolling whiteboard "GARAGE FARM · LOG" with a temperature chart.
- Fixed: the winter tree stood inside the workbench (73 cm); it now has its own spot on the free floor (`LAYOUTS.garage.treeAt`, `Scene.treeSpot`, also used by the overlap check). The figurine sat inside the card boxes on the bench; the rig cable dipped under the floor (it now ends at a wall socket). In every room the winter string lights hung through the rack posts; they now hang in front of them. The door, workbench, fluorescent tubes and the rack are named groups.
- Cost (whole room in view, M2, before → after): Low 156 → 188 draw calls, 133K → 141K triangles, 2.4–2.6 → 2.3 ms; Medium 233 → 275 draw calls, 6.0 ms; High 456 → 540 draw calls (frame time too noisy to compare). No FPS change at 60 FPS.

**Container Farm (v0.6.25): an unattended container out in a field.**
- New: the red frame of the container's door end with corner castings and the owner code "CBLN 000101 2"; a security camera on the ceiling rail with a blinking LED; a 4G router on the cable tray; dust filter pads in front of the intake louvres; a dehumidifier reading "42%".
- Fixed: the winter tree stood half outside the container and inside the breaker panel (68 cm); it now has its own spot at the front (`treeAt` [1.0, 0.75]) and is 0.9 m tall. The toolbox was inside the laptop crate (20 cm). The cable tray ran through the breaker panel (the panel now hangs below the tray, clear of the rack's end post). The gnome emblem was hidden inside a louvre (moved to the end wall below the exhaust fans); the temperature sign overlapped the last louvre; the floor cable ran through a rack post.
- Cost (default view, which shows the whole container; M2, before → after): Low 175 → 189 draw calls, 247.3K → 248.0K triangles, 2.3–2.4 → 2.5 ms; Medium 275 → 289 draw calls, 5.9–6.2 → 5.9 ms; High 540 → 568 draw calls.

**Warehouse (v0.6.26): the farm became a business.**
- New: a switchgear cabinet "3~ 400 V · 125 A" with an overhead busway and drop cables to the rack; a roll-up loading door on the side wall with bumpers and a "DOCK 2" sign; a high-volume ceiling fan (spins slowly); a packing table with new card boxes, a tape gun, a stretch-wrap roll and a parcel scale; a drinks vending machine with a lit front by the office corner.
- Fixed: the forklift stood 21 cm inside the pallet stack (moved to (-2.5, 0.5)); the winter tree reached through the back wall (own spot (2.6, -1.85), the pallet jack moved to the front). The wall fan went higher and to the side, the drums and the fire extinguisher moved for the loading door. The pieces of `Scene.depot()` are named groups; the repeated group helper is one method (`Scene.namer`).
- Cost (M2, before → after): default view Low 171 → 176 draw calls, 3.1 → 3.2 ms; Medium 346 → 355 draw calls, 7.8–8.1 → 7.7 ms. Whole room in view: Low 205 → 222 draw calls, 343.4K → 343.5K triangles, 2.8 → 2.9 ms; Medium 380 → 401 draw calls, 6.9 → 7.1 ms. High frame times in this room swing 13–26 ms between runs, too noisy to compare.

**Data Center (v0.6.27): a colocation hall.**
- New: perforated raised-floor tiles in the cold aisle in front of the cabinets; a secured entrance on the side wall with a badge reader (blinking LED) and an "AUTHORIZED STAFF ONLY" sign; a yellow fiber raceway from the cabinet row over to the rig rack with drops down to it; an open raised-floor tile with cables in the plenum, the lifted tile and a suction lifter beside it; two new server cabinets "RACK 15 · 42U" still in stretch wrap on pallets by the door.
- Fixed (small): the figurine on the CRAC unit sank 1.3 cm into it; the winter tree spot touched the rack (own spot (3.65, -0.65)). The pieces of `Scene.datacenter()` are named groups.
- Cost (M2): controlled run in one page, whole room in view, Low: 240–244 → 257–258 draw calls, 3.3–3.4 → 3.4–3.5 ms (three runs each, alternating). Separate before/after pages were noisy this time (the earlier version itself measured 4.2–4.9 ms): default view Low 244–247 → 249 draw calls, Medium 358–360 → 365 draw calls.

**Arctic Hall (v0.6.28): hydro power, and the rigs' waste heat sold to the town.**
- New: a plate heat exchanger with insulated pipes into the side wall and the sign "WASTE HEAT → TOWN GREENHOUSE"; a snowmobile parked by the door; a display "OUTSIDE −31 °C · HALL +18 °C"; a warm-up corner (table, thermos, mugs, two stools, a heater with glowing elements); frost growing in from the corners of the window panes (a transparent overlay).
- Fixed: the snow drifts reached 37 cm through the side wall (now against it, half sunk into the floor on purpose, and placed with a fixed seed so the room is the same on every rebuild); the wire shelf stood inside the pipe run; the winter tree spot overlapped the pipes and the rack (own spot (4.85, -3.2)); the forklift's forks went through a traffic cone; the intake fans cut into the frost panel; the gnome emblem overlapped a window frame (moved to the side wall between two intake fans); the figurine sank into its crate.
- Cost (M2, before → after, measured twice): default view Low 240 → 241 draw calls, 4.0–4.1 → 4.0 ms; Medium 364 → 367 draw calls, 7.9–8.0 → 8.0 ms; High 718 → 724 draw calls, 23.6–23.7 → 24.0 ms. Whole room in view: Low 275 → 286 draw calls, 994K → 996K triangles, 3.8–3.9 → 3.9 ms.

**All six rooms (2026-11-23):** every room passes the overlap check at a 3 mm tolerance in normal and winter mode (deliberate exceptions: cables plugged into the power supply or a socket, floor coverings, the half-sunk snow drifts). The new props added at most 0.1–0.4 ms on Low per room; the area-light change of v0.6.21/v0.6.22 saved far more (up to 10 ms on Low in the Arctic Hall).

### Badge ladder v2: player population simulation and Topaz (2026-11-15, most recent)

**Problem:** With thresholds set from a few sample players, some tiers filled up and others stayed empty.

**Tool:** `tools/badge-population.mjs`. Simulates the season of hundreds of players. Each player draws a random profile from the population mix (the mix is a hypothesis):

| Trait | Distribution |
|---|---|
| Play frequency | 2 a week 15% · every other day 20% · daily 35% · 2 a day 20% · 3 a day 10% |
| Skill | casual 45% · regular 35% · skilled 15% · optimizer 5% |
| Joining | 30% join late, within the first 14 days |
| Quitting | 25% quit after 3–14 days |
| Missing | 10–25% of sessions are missed |

**600 players with the old ladder:**
- Nobody reached Diamond (6M); the best player scored 5.1M.
- There was a 14% pile-up at Onyx; Gold 6%, Pearl 5%.

**New thresholds:** Read off the target shares (the proportion that gets at least that badge).

| Badge | Threshold | Get at least this badge |
|---|---|---|
| Copper | 100k (Hazen's request) | ~65% |
| Bronze | 250k (Hazen's request) | ~55% |
| Silver | 650k | 46% |
| Gold | 1.3M | 36% |
| Platinum | 2.1M | 27% |
| Onyx | 2.7M | 20% |
| **Topaz** (new) | 3.0M | 14% |
| Pearl | 3.3M | 8% |
| Sapphire | 4.2M | 4% |
| Diamond | 5.2M (2026-11-16, formerly 4.6M) | 2% |

**Check:** A second 400-player population was run with a different seed.
- Tier shares 6–11%, Diamond 3%.
- 36% end with no badge. Most of them are those who quit halfway and those who log in twice a week.

**Why it is like this:**
- The steps between Onyx, Topaz and Pearl are small (0.3M), because the population is dense in the 2.7–3.3M band. Small steps split this density.
- At the top the tail is sparse; Diamond corresponds to the top 2%.

**Topaz and the reference:**
- Topaz went in between Onyx and Pearl. Its hat is amber-gold with a glowing yellow star.
- Starting cards: Spark Max + Spark Lite.
- Onyx, Topaz and Sapphire are names of Gno test networks; Pearl is our development network.

**When real players arrive:** The mix (`MIX`, skill shares) is updated to the real distribution and the thresholds are re-read with the same tool.

### Bulk overclocking and stone thresholds (2026-11-14)

**Bulk overclocking:**
- There is an "Overclock all +1" button at the top of the Cards tab and an "Overclock rig +1" button under each rig.
- Only cards whose hourly earnings increase are overclocked. Overclocking also increases power draw; with expensive electricity a card can end up making a loss instead of a profit.
- It starts from the card with the fastest payback and continues as far as the money goes.
- The confirmation shows the total cost and the hourly earnings.
- Code: `E.ocPlan` / `E.ocMany`.
- The simulation has a `human.bulkOc` option.

**Simulation (human proxies + bulk OC):**
- daily human: 1.38 → 1.67M
- active human: 1.92 → 2.85M
- medium 2 a day: 1.94 → 2.91M
- active medium: 2.12 → 3.09M
- skilled: 5.3–5.6M

**Stone thresholds re-spaced.**
- **Problem:** Pearl (4.2M) sat in the gap between the 2.9–3.1M band where human players land and the skilled players' 5.3M.
- **Real player:** Hazen reached Onyx (≥3M) without using overclocking.
- **New values:** Onyx 3 → 2.5M, Pearl 4.2 → 3.4M, Sapphire 5.2 → 4.5M. Diamond stayed at 6M.
  - Steps of roughly ×1.35 between Platinum and Diamond.
  - A good player reaches Pearl with bulk OC. Sapphire and Diamond require near-perfect play.

**Badge text:** The season end and the Facility tab now show it in the form "next: Pearl at 3.4M (X more)", with the remaining amount. The old "Pearl needed 4,200,000" total read like a missing amount.

### Rig replacement (2026-11-13)

In the Cards tab there is a "Change all cards in this rig" under each rig. The player picks a model (the RGB edition can be picked too), and all slots of the rig are filled with that model.
- Cards that are already that model stay in place.
- The other cards are sold at their second-hand value (standard 40%, RGB 62%). New cards are bought at the day's price.
- **Difference:**
  - On an upgrade the difference comes out of the wallet.
  - If the old cards are worth more than the new ones (downgrade) the difference goes into the wallet.
- **Shown on each row:**
  - how many new cards will be bought,
  - net BLK,
  - change in hourly earnings,
  - payback time.
- **Shown in the confirmation:**
  - cards to be sold,
  - overclock levels that will be lost,
  - total difference.
- Unprofitable models do not appear in the list.
- Code: `E.rigPlan` (offer) and `E.rigSwap` (apply).
- **Gnomes:** A bulk order arrives as a single large parcel. Install time grows with the number of cards (at most +3 s). An 8-card rig is installed in about 18 seconds.

**Simulation (`run(..., { swap: true })`):**
- Perfect proxies get the same result; moving one by one is already at least as good.
- Human proxies stay within ±5%.
- Careless use can lose value: the active skilled proxy dropped from 5.62M to 4.42M by selling good cards at 40%. Since the interface shows the hourly change and the payback time, this becomes a conscious decision.
- Because the human proxy logging in every other day dropped to 0.25M, the Bronze threshold came down to 200k.
- The real gain is time: 80 cards are renewed not one by one but with 10 decisions for 10 rigs.

### Still open

- Card wear / maintenance (extra sink) was not added.
- A player-to-player second-hand market was left for the chain release.
- Electricity price events (energy crisis day) were considered, not added.

## 0½. Gno identity: gnome technician, Gno references, hats, winter season (2026-11-13)

**Source:** The Gno community calls itself "gnome / gnomies". The official Gno.land logo and mascot drawing are
the Gno team's brand; **not copied**. The pointy-hatted gnome is a figure from fairy tales that belongs to
no one. We modeled our own gnome in code (`web/miner/gnome.js`). The official logo ("Built on Gno.land" etc.)
is added only with the Gno team's approval. This is also a good excuse to talk with the team.

### Gnome technician

- **Look:** tunic, belt, beard, nose, pointy bent hat, a wrench in hand.
- **Behavior:**
  - Walks around the path in front of the rigs; in the Bedroom it is on top of the desk.
  - When a card is bought, overclocked or sold, it walks to that rig and works with the wrench.
  - When a card becomes unprofitable and shuts down, it goes there and scratches its head.
- **Test:** Verified with state transitions in Node. On a card-install event it reaches the rig in 1.6 seconds,
  and works for 1.8 seconds.

### Card box and growing crew (2026-11-13)

- **Box delivery:** When a card is bought, a cardboard box drops at the delivery point.
  - In the Bedroom the delivery point is on top of the desk; in other rooms it is front-right of the racks.
  - The box first lands with a bounce.
  - A gnome picks up the box, carries it to the rig and sets it down.
  - The technician opens the box flaps, takes out the card and installs it with the wrench.
- **Card visibility:** The card is not visible on the rig until it is installed. If the install is delayed, the card
  appears on its own after 30 seconds at most.
- **The crew grows with the facility:**

  | Room | Gnome count |
  |---|---|
  | Bedroom | 1 |
  | Garage | 1 |
  | Warehouse | 2 |
  | Data Center | 3 |

  - **Blue tunic:** technician.
  - **Orange tunic:** courier. Brings the box with a red hand truck and takes the empty truck back to the delivery point.
  - **Green tunic:** second technician.
- **Division of work:**
  - The technician waits for the box next to the rig.
  - Once the courier drops the box and walks away, the technician opens it.
  - The job goes to the technician with the least load.
  - Short reactions (overclock, sale, card shutdown) go only to an idle technician and do not interrupt a delivery.
- **Duration:** A gnome on a task walks 1.7 times faster than when wandering. From purchase to the card being installed
  takes about 8–11 seconds (Node and browser measurement).
- **Test hook:** The `#demo=N&event[=k]&ff=S` address re-delivers the last k cards, fast-forwards the scene
  S seconds and freezes it at that moment. Headless screenshots are taken with this hook.

### Gno references (game text in English)

- **Code poster:** On the wall, a Gno realm snippet (`package miner`, `func Mine(cur realm)`,
  `func Render(path string) string`) and "WRITE A REALM" below it.
- **gnoweb-like screen:** A Render page at the `/r/miner:rigs` path on the monitor and wall screens.
- **Realm path labels:** A label like `r/miner/rig-01` in front of each rig.
- **Gnome figurine:** On the desk, on the workbench and on top of the AC unit.

### Hat by badge

- **What sets the hat:** The gnome's hat changes according to the best badge the player has earned (past
  seasons and this season).
- **Tiers:**
  - No badge: classic red hat.
  - **Bronze**: bronze hat and band.
  - **Silver**: silver hat.
  - **Gold**: gold hat and star.
  - **Platinum**: platinum hat and glowing star.
- Cannot be purchased.

### Winter season (December)

- **Which season:** The season starting in December is the "Winter" season. For testing, `#winter` is added to the address.
- **Look:**
  - Gnome with a Santa hat (white fur and pompom).
  - A wired, blinking string of lights on top of the rack or desk.
  - A Christmas tree with presents.
  - A snowy window view in the Bedroom.
- **Limited badge:** The season-end badge is written to history with the `Winter 2026` label and is never produced again
  ("Winter 2026 edition, never minted again"). It ties into the original idea "let the 2026 badge be
  valuable in 2030"; once moved on chain it can be minted as a limited collection on Sinopia.

### Card classes also differ visually

| Class | Fan | Thickness | Cooling |
|---|---|---|---|
| Lite (~75–80 W) | 1 | 2 slot, thin | air |
| Core (~120–133 W) | 2 | | air |
| Pro (~205–227 W) | 3 | | air |
| Max | 1 (on card) + 2 (on radiator) | 2 slot | hybrid liquid cooling: GPU heat goes through two braided hoses to an upright 240 mm radiator attached to the rig's top bar; 2×120 mm fans spin on the radiator; on the card a single fan for VRM/memory and a pump window glowing in the series color. Real examples: EVGA RTX 3080 FTW3 Hybrid, MSI RTX 4090 Suprim Liquid, Sycom hybrid cards |

- Newer generations are slightly longer and taller. Colors indicate the series (Spark, Volt, Storm, Quasar).
- Rig slot spacing went from 72 mm to 82 mm. A top middle bar was added to the rig for the radiators; the radiator and fan fit in the 82 mm spacing at 52 mm thickness.

### Motherboard and PSU (2026-11-13)

The models were built after real mining hardware.

**Motherboard:** Mining boards with 13 PCIe slots were taken as reference (e.g. ASRock H110 Pro BTC+: 1 x16 + 12 x1, 24 pin ATX).
- The black PCB has silkscreen text: "GNO-BTC 13", P2–P13, CPU1, ATXPWR.
- Rear I/O on the left edge: metal shield and ports.
- VRM heatsinks and capacitors in the middle.
- The stock CPU cooler has radial aluminum fins and a spinning fan.
- Two DIMMs and RAM.
- A 24 pin ATX connector and SATA connectors on the right edge.
- Chipset heatsink and BIOS battery.
- For each installed card a USB adapter card sits in an x1 slot. A blue USB cable runs from there to the riser under the card.

**PSU:** 1600 W modular ATX (150 × 86 × 160 mm).
- A spinning 140 mm fan and wire grille on top.
- A modular socket panel on the front: MB, CPU, SATA and 8 PCIe sockets. Each card's cable comes out of its own socket with its plug.
- The 24 pin and 8 pin CPU cables run from the PSU to the motherboard.
- At the back a honeycomb grille, a C19 inlet and a switch.
- On the side an unbranded "MINER 1600 · 80 PLUS PLATINUM" label and a Hazen sticker.

**Performance:** Measured in the Data Center (10 rigs, 78 cards).
- Triangle count per rig went from 5.8k to 11.6k. This is about 8% of the scene total.
- Drawing one frame takes 2.6 ms.
- Cable geometry is now cached by rig size and card layout. Rebuilding the scene after a card purchase dropped from 57 ms to 1.2–1.6 ms.
- 24 geometries were leaking on every rebuild; this was fixed.

**Development server:** `tools/devserver.py` disables caching. It prevents old module files from mixing with new ones.

## 1. Core loop

```
card mines → BLK piles up in storage → "Collect" → spend in market → more / more efficient hash → …
                         ↑                                            |
                         └── network grows, halving comes, electricity ┘
```

At every login the player does four things:
1. Collects.
2. Sells or replaces the card that became unprofitable.
3. Buys a better card, overclocks their cards.
4. Buys a rig when space runs out, moves to a bigger room when the rigs are full.

Three things make the game resemble BTC mining: **halving**, **difficulty** and **electricity**. An old card one day
starts running at a loss; the player has to replace their card.

## 2. Token (BLK, working name)

- **It is an in-game unit.** It cannot be withdrawn, does not convert to real money, is not traded on an exchange.
- **Reason:** Games that hand out withdrawable tokens run on new players' money and collapse when the token drops. This
  path also carries legal risk in Turkey.
- **Value index:** At halving BLK becomes scarcer and its "value" rises 1.8 times. Card, rig, room and electricity
  prices are real prices; price in BLK = real price ÷ value index.
  - Result: at halving the block reward halves but cards get cheaper in BLK. Halving does not
    kill the game, but its net effect is a ~10% squeeze at each halving.
  - The interface shows this as "BLK appreciated, prices dropped".

## 3. Network: block, halving, difficulty

| Parameter | Value |
|---|---|
| Block | 1 per minute |
| Block reward | 5 BLK; halves every 7 days (3 halvings per season) |
| Network hashrate (difficulty) | starts at 150 MH/s, grows 8% per day |
| Player's earnings | block reward × own hash ÷ network hashrate (pool mining) |

- **No luck.** The pool distributes earnings deterministically by share. A "you found the block" lottery feels
  like gambling; that is why it is not used.
- **In a single-player test** the network hashrate is a curve. **On chain** it is the total hashrate of all players. This
  means the chain actually does the "shared state" job; the review report's "shared work pool"
  suggestion is met by this.

## 4. Cards

The series names are our own; no real product names (RTX etc.).

| Tier | Card | MH/s | Power (W) | Efficiency (MH/W) | Price (BLK, real) | Lock (mined value) |
|---|---|---|---|---|---|---|
| 1 | Spark K1 | 8 | 75 | 0.11 | 25 | starting card |
| 2 | Spark K2 | 20 | 120 | 0.17 | 106 | unlocked |
| 3 | Current A1 | 50 | 200 | 0.25 | 452 | 300 |
| 4 | Current A2 | 120 | 300 | 0.40 | 1,842 | 3,000 |
| 5 | Storm F1 | 300 | 480 | 0.63 | 7,830 | 20,000 |
| 6 | Storm F2 | 750 | 760 | 0.99 | 33,278 | 90,000 |
| 7 | Quasar Q1 | 1,800 | 1,150 | 1.57 | 135,774 | 350,000 |

- **Price:** Price per MH rises 1.7 times per tier. A higher card is not fast, it is efficient; since slots are limited,
  that is where its real value comes from.
- **Smart mode:** A card runs only while profitable (earnings > electricity). An unprofitable card shuts itself off and
  a "sell or replace" warning appears.
- **Overclocking (0–3):** each level +12% hash, +22% power; its price is 30% of the card price × level.
  - Profitable early on.
  - As electricity gets more expensive (late season, small room) it can cause a loss. This is a real decision.

## 5. Rig and rooms

> For the current room table (including the Container Farm and Arctic Hall) see "RGB edition and new venues". The table below is the initial design.

| Room | Rig | Slots/rig | Total slots | Electricity (BLK/kWh, real) | Price |
|---|---|---|---|---|---|
| Bedroom | 1 | 4 | 4 | 6.0 | starting |
| Garage | 3 | 6 | 18 | 4.5 | 4,000 |
| Warehouse | 6 | 8 | 48 | 3.2 | 80,000 |
| Data Center | 10 | 8 | 80 | 2.2 | 1,200,000 |

- Rig price: 400 × 1.9^(number of rigs − 1).
- A bigger room means both space and cheap electricity. This is also the game's visual progression: from the single
  open-frame rig in the Bedroom to the racked Data Center.

## 6. Market

1. **Shop.** Every unlocked card is bought at list price. The lock depends on the total value mined
   during the season (like a level).
2. **Daily deals.** Every day the same 3 offers appear for everyone; each offer can be taken once a day.
   - Two are 15–35% discounts on unlocked cards.
   - The third is **early access** from the next locked tier (25% more expensive).
   - The goal is to give a reason to come back every day.
3. **Selling.** A card is sold to the market at 40% of its current list price; overclocking spend does not come back.
4. **Later (on chain): player-to-player market.**
   - Cards could be on-chain objects: a Sinopia open-mode collection or the game's own record.
   - Rules:
     - Sales only in BLK.
     - There is a price floor and ceiling (30–120% of list price); this limits price manipulation by bots.
     - The market commission is burned; this becomes a sink.
     - No card sales for real money.
   - This layer is not in the single-player test; its economy depends on market depth and will be simulated separately.

## 7. Supervision (idle cap)

- **Rule:** After the last collection the rigs mine for at most the supervision period, then stop.
- **Tiers:** 12 hours (starting), 24 hours (150), 48 hours (2,500).
- **Goal:** A player who logs in once a day moves to 24 hours within the first few days and their loss shrinks. The review
  report's finding "login frequency determines the ranking" was solved here.

## 8. Season

- **Length:** 28 days, 3 halvings.
- **Season end (draft):**
  - Cards and room are reset.
  - A season badge is awarded by thresholds of total mined value: Bronze, Silver, Gold, Platinum. Threshold-based,
    no ranking (same principle as Season 0 scoring).
  - The next season's starting card can be one tier higher (a small, permanent advantage; prestige).
- **Late-join boost:** A player joining on day J of the season starts with their first 5 days' earnings × (1 + 3 × J/14),
  declining linearly to 1. There is no boost for those joining at the start of the season.
- **Puzzle:** If a daily placement puzzle is wanted, it becomes a **daily booster** here: whoever solves it gets 24
  hours of +10% hash. Cannot be bought, earned by skill.

## 9. Balance results (model, `node tools/miner-sim.mjs`)

The proxy player collects at every login, sells unprofitable cards and spends the money on whatever brings the
"most net earnings per BLK".

| | Active (3 × 10 min a day) | Daily (1 × 10 min a day) | Bot (hourly) |
|---|---|---|---|
| T3 | day 0.9 | 1.8 | 0.5 |
| T4 | 4.9 | 4.8 | 4.0 |
| T6 | 7.9 | 10.8 | 8.4 |
| T7 | 24.4 | 26.8 | — |
| Garage | 1.6 | 2.8 | 1.1 |
| Warehouse | 4.6 | 7.8 | 3.8 |
| Data Center | 12.6 | 14.8 | 12.9 |
| Total season value | 1.00 | **0.77** | **0.98** |

- A player joining on day 14 of the season (with the boost) reaches the Warehouse and T4.
- **Tuning history:**
  - In the first tuning the game stalled in week 2 (halving).
  - Then it was over in 3 days (compound growth).
  - When the boost was given to everyone the bot shot up to ×2.9.
  - Today's tuning was picked from the `tools/miner-tune.mjs` grid.
- **Hypothesis:** A human player does not play like the proxy. Target in the first test sessions: at least 3
  purchases in the first 10 minutes, getting close to the Garage on the first day.

## 10. Moving to chain (later)

- **Record:** A single realm record per player is kept: last settlement time, uncollected balance, cards
  (packed), room, supervision.
- **Transaction model:** Every transaction (collect, buy, sell, overclock, move) settles first, then performs the action.
  The formula is identical to `economy.js`: Gno package + JS twin + golden vectors (as in the puzzle).
- **Network hashrate:** The total hash of all players is kept in the realm. Each settle computes network hashrate with the current
  total; hourly buckets are kept for the time integral (hypothesis, to be measured).
- **Transaction count and fee:** 1–5 transactions a day (collection + purchases). Done without popups using the protocol's session
  account.
- **Storage:** Record ~2–3 KB ≈ 0.25 GNOT (puzzle measurement). Against bot accounts, nothing is free except the late-join
  boost.

## 11. Originality check

- **Genre:** Crypto mining simulators in the browser are a genre. The best known one uses the combination room + rack + card + mini
  game + real crypto payout.
- **What sets us apart:**
  1. No real crypto payout.
  2. Economic decisions instead of a mini game: halving, difficulty, electricity and the profitability threshold.
  3. Card names and visuals are our own; no real products or brands.
  4. The room progression is a realistic facility growth from the Bedroom to the Data Center.
- **Names are working names:** BLK and the early series Spark, Current, Storm, Quasar. A name and trademark search will be done
  before launch.

## 12. Open questions

1. ~~What should the token be called?~~ **Decision (2026-11-19, Hazen): BLK stays.**
2. Should cards be reset at season end, or should some of them stay?
3. Should the player-to-player market come in the first chain release, or later?

### Player journey and cost on chain (2026-11-16, measurement)

**Prices (Onyx, 2026-11-16):**
- Gas: `auth/gasprice` = 1 ugnot / 1000 gas. The price is dynamic.
  - The client reads the price before every transaction and adds a 50% margin.
  - The full requested gas is paid.
  - Previously the price was a fixed gas/30 ugnot; that was 33 times too much, fixed.
- Storage: 100 ugnot/byte. It is a deposit: when storage shrinks it is refunded to the sender of that transaction.
- Details: internal measurement notes.

**Steps:**

| Step | Fee (gas) | Deposit |
|---|---|---|
| Guest play | none | none |
| Join (once) | ~0.045 GNOT | +11.9 KB ≈ 1.19 GNOT |
| Moves (card/rig/hall/OC) | none; written to a list in the browser | — |
| Collect, a few moves | ~0.045 GNOT | ~1 KB per card ≈ 0.1 GNOT |
| Collect, 10 moves | ~0.09 GNOT | ~0 on an 80-card farm |
| Collect, 20 moves | ~0.18 GNOT | — |
| 80-card Data Center | — | total ~97.6 KB ≈ 9.8 GNOT |
| Season rollover, the player's own Collect | regular Collect | −78.7 KB, refunded to the player |
| Permanent growth per season | — | ~2.9 KB ≈ 0.29 GNOT (history + ranking) |
| FinalizeSeason (30 farms) | ~0.19 GNOT | the closed farm's deposit goes to the caller |

**Fee per season (excluding deposit):**

| Player type | Collect count | Total |
|---|---|---|
| 3 a day | ~84 | ~5 GNOT |
| 1 a day | ~28 | ~2 GNOT |
| 1 every other day | ~14 | ~1.5 GNOT |

Since the watch period is 12, 24 and 48 hours, Collect is mandatory.

**Open issues:**
1. **FinalizeSeason deposit problem.** The ~8.45 GNOT deposit of an 80-card farm that does not roll the season over with its own Collect goes to whoever presses Finalize. This creates a race for finalization and gives the player's money to someone else. Proposed fix: Finalize should not reset the farm, only write the history record and badge. The reset should happen at the player's next Collect; the refund should go to them too.
2. **Storage size.** Stored bytes are ~41 times the state JSON; each card is a separate object. A compact card layout lowers the deposit noticeably. Must be addressed before mainnet.
3. **Timestamp on the client.** Perfect timing gives a ×1.65 bot-like advantage. Accepted on testnet; bot countermeasures in the second release.
4. **Guidance missing.** There is no faucet link in the game. Unsent moves live only in the browser.

### Chain design v2: no Finalize, the season ends to the second (2026-11-16, Hazen approval)

**Why:**
- In the old design each farm was stored on chain as many objects. An 80-card farm took ~97.6 KB, i.e. ~9.8 GNOT deposit.
- `FinalizeSeason` ended the season by closing everyone's farm one by one. The closed farm's deposit went to whoever pressed the button.
- Hazen's decision: "The start is known, the end is known; after 28 days it will end to the exact second, and everyone's score will be computed."

**New rules:**
1. **Storage:** The farm is stored as a single compressed string (`p/…/miner/v1` codec). Storage changes only through the player's own transaction; the deposit and refund always belong to the player.
2. **Precomputed result:** At every Collect the realm computes and stores "the season-end score if the player did nothing from now on". The computation runs up to the moment `min(last Collect + watch period, season end)`. The second the season ends, everyone's result is final.
3. **Hard end:** Once the season ends, no line dated to that season counts. There is no 72-hour late submission, no Finalize. The result of a player who does not come back is their last computed score.
4. **Ranking:** For scores above Pearl a score → player count table is kept. The Diamond cutoff is the lowest score such that at most `ceil(2%·N)` players stay above the cutoff; 5% for Sapphire. Players with equal scores get the same badge. N counts only Copper and above.
5. **Season rollover:** The history record is written at the player's first Collect in the new season. Starting cards are given according to the real badge; there is no Pearl cap anymore.

**Client:**
- Countdown at the top right of the scene:
  - calm if more than 3 days are left;
  - orange in the last 3 days;
  - hh:mm:ss in the last 1 day;
  - red mm:ss in the last hour.
- A notification appears at 3 days, 1 day, 1 hour and 10 minutes left.
- In the last hour a connected player sees "Collect before the end".
- A Collect made less than 2 minutes before the end asks for confirmation.
- Once the season ends a connected player's moves are rejected; Collect starts the new season.
- The Finalize button was removed.

**Capacity:** On Onyx a block is ~3.6 s and the block gas limit is 3 billion. Given that 30–120M gas is requested per Collect, 25–100 Collects fit per block, tens of thousands of Collects per hour. A last-hour pile-up is not a problem. Last-minute purchases also add very little to the score, which further reduces the pile-up.

**v2 measurements (test tree, 2026-11-16):**

Deposit (100 ugnot/byte):

| Step | v1 | v2 |
|---|---|---|
| Join | 11.9 KB ≈ 1.19 GNOT | 3.1 KB ≈ 0.31 GNOT |
| Join, first player of the season | 12.4 KB | 5.4 KB ≈ 0.54 GNOT |
| Collect, 3 card purchases | +3 KB | +6 B |
| 80-card farm total | 97.6 KB ≈ 9.76 GNOT | 5.6 KB ≈ 0.56 GNOT |
| Daily Collect | +73 B | +32 B |
| Permanent growth per season | 2.9 KB | 45–50 B |

Each distinct score above Pearl adds ~2 KB per season to the ranking table.

Gas:

| Operation | v1 | v2 |
|---|---|---|
| Join | 1.65M | 3.42M |
| Daily Collect, 80 cards | 26.5M | 39.3M |
| Season rollover Collect, 80 cards | — | 12.75M |
| Cutoff computation, 1000 ranked players | ~19M | 6.84M |

Gas on Collect rose 48%: decoding the farm from the string and writing it back, plus the season-end projection. In exchange, storage dropped 17-fold. Fee ~0.05–0.12 GNOT per Collect.

**API v2:**
- `Season()`
- `State(addr)`
- `Collect(log)` → `{applied, skipped, season, projection}`. `wallet` and `value` were removed during gas optimization; the farm is read with `State`.
- `PlayerSeason(addr)` → `{season, projection, badge, final}`
- `SeasonResult(n)` → `{season, ended, players, counted, pearlPlus, diamondCutoff, sapphireCutoff, diamond, sapphire}`
- No `FinalizeSeason`. `RulesVersion` = 2.

### Gas optimization (2026-11-16)

Measured with gno v1.7.0 filetests (local tree, the version CI used then). Economy results did not change: golden vectors pass with the same tolerance.

| Operation | v2 | After optimization |
|---|---|---|
| Join | 3.42M | 2.80M |
| Daily Collect, 80 cards (10 actions) | 39.3M | **22.6M (−42%)** |
| Economy package, 10-action replay | 18.2M | 8.9M |
| Cutoff computation, 1000 ranked players | 6.84M | 6.84M |
| Season rollover Collect, 80 cards | 12.75M | 9.12M |
| Worst case: 500 actions, 80 cards | 952M | 505M |
| Worst case: 500 actions, new farm | 538M | 406M |

What was done:
- **`math.Exp`** is interpreted code in Gno (~58K gas). With the same algorithm, using a 2^k multiplication instead of the final `Ldexp`, it went down to ~19K. Gives bit-for-bit identical results; `TestFexp` verifies it on 60k inputs.
- **Card group cache:** every `settle` counted the 80 cards from scratch (~0.68M). Now they are counted once; buy, sell, overclock and rig replace update the groups in place. Since every action in a Collect calls its own settle, this is the biggest gain.
- **Day values cache:** the value index and the day's event are shared between settles, card prices and overclock prices.
- **Hourly step** was written without function calls (same operations, same order).
- **Log parsing:** In Gno, calling `len()` on every iteration of a loop adds ~2.7K gas per byte; the parser and the codec were fixed. In a `C` line consecutive ids are sent as `a-b` (client `packIds`): the line that overclocks the whole farm went from ~300 bytes to ~60 bytes.
- The `Model` struct is read through a pointer instead of being copied (offers, lock, RGB).
- `wallet`/`value` were removed from the Collect return value and event: converting the float to a string (`JSNum`) cost ~0.74M and the client does not use them.

Remaining daily Collect (~22.6M): parsing + decode ~5M, replay of 10 actions ~10.5M, encode ~2.9M, season-end projection ~3.3M (48-hour step).

The client estimate was rebuilt with the real `gasUsed` in the local chain rehearsal (below).

### Local chain rehearsal (2026-11-16)

A local chain with `gnodev` built from gno v1.7.0 on the Mac (chain id `dev`, gas price same as Onyx: 1 ugnot per 1000 gas, storage 100 ugnot/byte). A new local key was generated for the rehearsal (in the scratch folder; public test accounts were not used). In the rehearsal copy of the realm only the admin address is this key; for the 80-card measurement a `Seed` callable only by the admin was additionally added to the copy. The realm in the repo did not change.

Deployment cost (real transaction):

| Package | Gas | Storage | Deposit |
|---|---|---|---|
| Economy package `p/…/miner/v1` | 132.9M | 152.8 KB | 15.28 GNOT |
| Realm `r/…/miner/v1` | 66.8M | 51.3 KB | 5.13 GNOT |
| `Start` | 8.1M | 11 B | — |

Deploying to Onyx requires ~21 GNOT (deposit + gas) in the account.

**Re-measurement with gno v1.8.0 (2026-11-19).** Onyx moved to v1.8.0-rc.1 (the v1.8.0 tag is the same commit, fc79041). All tests pass on v1.8.0, logic unchanged; only the filetest gas values changed (mostly ±1%, the 500-action worst case +10%, z7−z5 557M). CI is now pinned to v1.8.0. On a local v1.8.0 chain (gnodev, same rehearsal key): economy package 133.1M gas + 152,765 B, realm 68.0M + 52,311 B, Start 7.7M, Join 15.5M, empty Collect 15.7–15.9M (1 card) and 24.2M (80 cards), daily Collect 80 cards 39.1M. The client's estimate remains valid unchanged.

**Re-measurement with gno v1.9.0 (2026-12-17).** Gno.land mainnet moved to v1.9.0 on 15 Dec 2026 (from block
2,300,801; tag commit fc88fda). All tests pass on v1.9.0 with the logic and every expected output unchanged; only the
gas of the realm's nine gas-checked filetests moved, by at most 0.003 % (z1 Start 1,715,084 → 1,714,540, z2 Join
4,517,510 → 4,517,489, z3 500 actions 463,630,315 → 463,630,847, z5 787,108,265 → 787,129,811, z6 810,033,795 →
810,055,894, z7 1,346,038,922 → 1,346,061,021, z8 796,444,664 → 796,466,783, z9 base 520,869,577 → 520,870,016, z9
cut 534,455,099 → 534,455,558); storage is the same. CI is now pinned to v1.9.0. On mainnet, every Join and Collect
since the upgrade succeeded (Join 15.2–16.9M gas, Collect 15.9–21.0M), with the gas Adena asks for at 1.1 × the gas used.

### Pre-launch: ranking, faucet, chain connection (2026-11-19, v0.6.9)

- **Place in the ranking.** `eco.Ladder` now counts results below Pearl by badge band (`band`, Copper … Topaz); `Place(v)` gives how many results are ahead of a result (`ahead`) and those sharing the same place (`tied`). At Pearl and above the histogram is exact and the place is a single rank; below, the place is a range the size of the badge band. `players`, `ahead`, `tied` were added to the `PlayerSeason` JSON; the player's Render page shows "place #37 of 214" ("#41–86" in a band). In the game, "Your place #37 of 214" in the chain section and under the season clock. The query is free; Join/Collect gas did not change (local chain: Join 15.5M, empty Collect 15.9M), the season record grew by a few hundred bytes.
- **Faucet and balance.** Before Join the wallet balance is read (`bank/balances`); if it is less than 0.6 GNOT the Join is not sent, and the chain section shows the balance and a faucet.gno.land link (Faucet Hub lists the onyx-1 faucet; Onyx only, mainnet shows no faucet). An "insufficient funds" error on Join and Collect also points to the faucet.
- **View on chain.** "View on chain" in the connected player's chain section: the realm's player page on gnoweb (then `onyx.testnets.gno.land/r/…/miner/v1:<address>`; today the page of the network the game plays, on mainnet `gno.land/r/nym-coblyn000/coblyn/miner/v2:<address>`).
- **The currency name stayed BLK.**

Game transactions (real `gasUsed`):

| Operation | Chain | Filetest |
|---|---|---|
| Join (first player of the season) | 15.5M | 2.8M |
| Empty Collect, 1 card | 15.9M | ~2M |
| Empty Collect, 80 cards | 24.7M | — |
| Daily Collect, 80 cards, 10 actions (same as z6, 10/10 applied) | **39.0M** | 22.6M |
| Marginal per action on a small farm | ~0.3M | — |

**Finding:** every transaction has a fixed chain overhead of ~13M. The chain charges 59,000 gas for every object read from the store (`ReadCostFlat`, +17 per byte). Even calling a single function from the economy package costs ~4.4M (an empty realm call 1.34M, one calling a function of the package 5.8M). Merging the package into a single file or removing comments did not change this (measured): the overhead comes from loading the package's compiled structure. A point that could be passed on to the Gno team.

**Client estimate (v0.6.4):** `(16M + 0.12M × card + per-action table) × 1.3`. Table: offer 3.6M (v0.6.5; 3.7M measured on chain), rig replace 1.8M, bulk OC 1.2M + 0.06M per id, buy card 1.0M, sell / rig / room / supervision 0.8M, OC 0.6M. Floor 30M. A daily 80-card log asks for 55.5M (actual 39.0M); fee ~0.083 GNOT (0.144 in v0.6.2, 0.106 in v0.6.3).

**Playing in local mode:** On a page opened with `tools/devserver.py`, `/miner/?chain=local&pkg=gno.land/r/<address>/…` connects the game to the `http://127.0.0.1:26657` (gnodev) chain only on localhost and uses a separate save. The live site never switches. To sign transactions a custom network (RPC `http://127.0.0.1:26657`, chain id `dev`) is added to Adena. Test GNOT is sent on the local chain to the player's own Adena address; nobody's key is shared.

**Test with Adena (2026-11-17, with Hazen's own address, local chain):**

| Operation | Result | Gas | Fee |
|---|---|---|---|
| Join | farm created | 16.0M | 0.0176 GNOT + 0.313 GNOT deposit |
| Collect, empty | — | 16.1M | 0.0177 GNOT |
| Collect, daily offer `o\|1` | 1 applied | 19.9M | 0.0218 GNOT |
| Collect, empty | — | 16.3M | 0.0180 GNOT |

The amount deducted from the account matches the sum of fees and deposits to the last cent.

Adena does not use our `gasWanted`: it simulates the transaction itself, asks for 1.1 times the gas spent and charges the fee accordingly. That is why since v0.6.5 the fee text in the game is computed with `expectedFee` (expected gas × 1.1 × live price; empty Collect 0.0179, with an offer 0.0218 GNOT, same as actual). The `gasWanted` sent (×1.3) remains as a safety margin for wallets that do not run their own simulation. The fee of a daily 80-card Collect is ≈0.045 GNOT.

