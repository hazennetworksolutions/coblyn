<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="art/brand/logo/coblyn-lockup-light.svg">
    <img src="art/brand/logo/coblyn-lockup-dark.svg" alt="Coblyn" width="360">
  </picture>
</p>
<p align="center"><b>▶ <a href="https://youtu.be/2sM2kTatRbQ">Watch the demo video</a></b> (2 min)</p>
<p align="center"><b><a href="https://coblyn.xyz/">Play now</a></b> (free, no wallet) · <b><a href="https://coblyn.xyz/?demo">Jury demo</a></b> · <a href="https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2">Season page on Onyx</a></p>

<p align="center"><b>A gnome crew builds your GPU-mining farm, from a bedroom to an Arctic hall. You play free in the browser; a Gno realm replays every move and records your score.</b></p>

![In the Warehouse, the courier gnome wheels in a boxed graphics card and a technician gnome fits it into the rig](docs/img/coblyn-delivery.gif)

## At a glance

| | |
|---|---|
| **Alpha Season** | **Live** on the Onyx testnet, 3 Dec 15:00 UTC → 31 Dec 15:00 UTC · realm [`r/g1jz6j9…/coblyn/miner/v2`](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2) |
| Jury demo | <https://coblyn.xyz/?demo>: a full farm in any room, jumps to the next halving and the season end; nothing saved or signed |
| Tests | 128 Gno tests: 107 unit tests, 11 gas file tests and 6 rejection file tests for the game, 4 for the Tavern example; 35/35 mutants killed; 413 golden vectors shared by the JS and Gno economies; CI against gno v1.8.0 |
| Code | Gno 2,543 lines (package) + 1,275 (realm). Client: plain ES modules and three.js, no build step |
| Releases | 79 since 14 Nov 2026, dated in [`CHANGELOG.md`](CHANGELOG.md); on-chain milestones listed there by block and tx hash |

## For judges: evidence per criterion

| Criterion | What you can check, and where |
|---|---|
| **Technical** | The realm replays every logged move at block time with a one-to-one Gno port of the game's economy ([`realms/p/miner/v2`](realms/p/miner/v2)); 413 golden vectors check the JavaScript and Gno economies against each other: of 12,513 compared numbers, 91.3% match bit for bit and the largest difference is 1.1e-14 (the test allows 1e-9 relative). 128 Gno tests and 35/35 mutants killed run in CI on every push, against gno v1.8.0 (the version Onyx runs). `node tools/verify-player.mjs g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap` replays a live player's 40 transactions and reports `MATCH: 306 compared values agree, all bit-exact` (10 Dec 2026). |
| **User appeal** | [Play now](https://coblyn.xyz/): free, no wallet, a farm in seconds. Six rooms, 16 card models, daily events and offers, tasks with streaks, 27 achievements, a season leaderboard and share cards; a phone layout and three graphics levels. |
| **Creativity** | A score the chain computes: the browser plays instantly, the realm re-runs the moves and keeps the result. Badges are fixed thresholds that no admin or other account can change, and other realms build on the results: [Coblyn Tavern](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/tavern) gives every badge holder a title, read live from the season realm. |
| **Docs & demo** | [2-minute video](https://youtu.be/2sM2kTatRbQ) · [jury demo](https://coblyn.xyz/?demo) (every room, the next halving and the season end, nothing signed) · [season page on Onyx](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2) · [design notes](docs/design.md) · every release and on-chain milestone in [`CHANGELOG.md`](CHANGELOG.md). |

**Why Gno.** The rules are Gno code that anyone can read on chain, and the realm runs them itself: a Collect replays
each move at block time, so a score is a result the chain computed, not a number a client reported. The economy is a
pure package that other realms can import, the season results are open through read functions, and `Render` makes the
realm its own season page with no server of ours in between.

## The game

In Welsh folklore the *coblynau* are mine gnomes whose knocking led miners to rich veins. Here they carry in boxed
graphics cards and fit them into your rigs while you decide what to buy, what to overclock and when to move up:
Bedroom, Garage, Container Farm, Warehouse, Data Center, Arctic Hall. A halving every 7 days, a growing network and
real power costs push old cards out, and each halving launches a new card series (16 models). A season lasts 28 days
and ends in a badge from Copper to Diamond.

![The six facilities, filled with rigs](docs/img/rooms.jpg)

## On chain

Moves are free and instant in the browser. **Collect** is one transaction: it sends the timestamped moves to the
realm, which replays each one at block time with a one-to-one Gno port of the game's economy, skips what the rules
refuse, and stores the farm, score, ladder place and badge. CI checks the JavaScript and Gno economies against
each other with 413 golden vectors, to within 1.1e-14.

```mermaid
flowchart LR
  P[Player] -->|plays, free| B[Browser: economy.js + three.js]
  B -->|Collect: one tx via Adena| R[Realm r/…/coblyn/miner/v2]
  R -->|replays with| E[Package p/…/coblyn/miner/v2]
  R --> S[(Farm, season, ladder, badge)]
  S -->|State, PlayerSeason, Render| B
```

Every move is replayed or skipped by rule, and every Collect is bounded: 500 moves, 20,000 bytes, 2,000 card ids.
The full rules are below.

| Deployed on Onyx | Block | Transaction hash |
|---|---|---|
| Package `p/…/coblyn/miner/v2` | 1399270 | `0nn0DMCaOSptUuDAUPjRC5/91wJSbI5FnqIc68zcHmw=` |
| Realm `r/…/coblyn/miner/v2` | 1399274 | `0LMLFza/91YmaE/6TijMtEIXmV9BfhW9arRxCYB11cY=` |
| `Start` of the Alpha Season | 1549860 | `2/cAyhj8O2y2z6I64GsfLZ2noTCE9R69bSyUo3mdbUw=` |
| Example realm `r/…/coblyn/tavern` | 1717125 | `Ofk3WuHaW7P9WR05SFpJd4MEv4msR7JTp/VbTW2m4HU=` |

Deployer and admin: `g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06`.

### What the realm guarantees

- **Replayed, not reported.** No move can fake a bigger farm: each one is replayed at its timestamp, or skipped and
  reported in the `Collect` event. The chain checks that every move is legal at the moment it is dated.
- **Block time decides.** Collecting happens only in the Collect transaction, at block time; a move may be dated at
  most 2 minutes ahead (`MaxAhead`) and at most 72 hours back (`MaxBackdate`).
- **Fixed badges.** Every badge, Sapphire and Diamond included, is a fixed score threshold. No other account and no
  admin can give or take one.
- **A small admin role.** The admin can do three things: `Halt` (one way: Join and Collect stop, every stored result
  stays readable and becomes final at the season end), `SetSuccessor` (names the realm that continues the game, shown
  on the season page) and a two-step handover (`ProposeAdmin`, then `AcceptAdmin`). `Start` can only move season 1
  before it begins. There is no reset and no admin function that edits parameters, farms, scores or badges.
- **Bounded work.** Each Collect is bounded (500 moves, 20,000 bytes, 2,000 card ids) and a malformed log changes
  nothing.

**Next for the realm.** Mainnet brings anti-bot rules on top of the replay. Realm v3 adds Sapphire and Diamond
counters that keep season reads cheap as seasons grow, settle steps that split at day and halving boundaries, and Collects
that can carry a long backlog in parts.

### Verify a player yourself

```bash
node tools/verify-player.mjs g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap
# MATCH: 306 compared values agree, all bit-exact.   (10 Dec 2026; the count grows with the player's history)
```

The script reads a player's transactions from the Onyx indexer, replays them with `web/miner/economy.js` and compares
every value with the realm's state. Read-only, Node 20+, no packages; CI runs its `--self-test` on every push.

### What has been checked

- **Mutation testing:** 35 of 35 mutants killed. `tools/mutants.mjs` breaks one rule at a time in a copy of the code
  (`MaxAhead`, `MaxBackdate`, out-of-order and stale moves, the season-end cut, the 500-move, 20,000-byte and card-id
  limits, badge thresholds, the ladder counts, the monitoring window) and checks that the tests catch it. CI runs it on
  every push.
- **Fuzzing:** the move parser and the state codec took 10.5 million generated inputs; realm v2 carries the fixes,
  under tests such as `TestClonesTakeNoBadge` and `TestRankTies`.
- **Two economies, one result:** 413 golden vectors, generated from `economy.js` and checked by the Gno package: 12,513
  numbers, 91.3% bit for bit, the rest within 1.1e-14 (the test allows 1e-9 relative). CI fails if they drift.
- **Replay and season rules:** 107 unit tests. They cover every skip rule at its exact edge (last Collect,
  `MaxBackdate`, out of order, season end), `MaxAhead` clamping, the 500-move, 20,000-byte and 2,000-card limits (one
  under passes, one over aborts the whole Collect and changes nothing), rollover, and seeded random logs replayed both
  through `Collect` and directly on the package, with identical results.
- **Gas:** 11 gas file tests. `Join` costs 15.5M gas; a `Collect` after a day of play with 80 cards, 39.1M. The worst
  case (500 moves) is a file test, so any gas change shows up in review.
- **Live state:** `tools/verify-player.mjs` replays a player's on-chain history and compares every value with the realm;
  CI runs its `--self-test` on every push.
- **Security review:** several passes by different models, most recently Claude Mythos 5.2 (Anthropic's security
  model, available through its Cyber Verification Program) on 3 Dec 2026, with no critical or high issues found.

### What the chain rejects

Every rejection below is a file test that CI runs on every push, with the exact error or report it expects.

| Attempt | What happens | Test |
|---|---|---|
| Another realm changes a badge threshold | The VM refuses: `cannot directly modify readonly tainted object` | [`zr_badge`](realms/r/miner/v2/zr_badge_filetest.gno) |
| A realm calls `Collect` for a player | `collect directly from a wallet` | [`zr_proxy`](realms/r/miner/v2/zr_proxy_filetest.gno) |
| One player's log names another player's card | It acts on the signer's own farm only; the other farm is unchanged | [`zr_other`](realms/r/miner/v2/zr_other_filetest.gno) |
| A move dated more than 2 minutes ahead | The whole Collect aborts: `timestamp is in the future` | [`zr_future`](realms/r/miner/v2/zr_future_filetest.gno) |
| A log of 501 moves | The whole Collect aborts: `at most 500 actions` | [`zr_toolong`](realms/r/miner/v2/zr_toolong_filetest.gno) |
| A card that does not exist, a move before the last Collect, a move the wallet cannot pay, a move out of order | Each line is skipped and reported; the Collect goes through | [`zr_skipped`](realms/r/miner/v2/zr_skipped_filetest.gno) |

```bash
node tools/miner-vectors.mjs && git diff --exit-code realms/   # JS and Gno economies must match
bash tools/ci-gno-test.sh <path-to-gno-source>                 # every Gno test and file test above
node tools/mutants.mjs <path-to-gno-source>                    # every mutant must be killed
```

### Build on it

Read functions `State`, `PlayerSeason`, `SeasonResult`, `Season` and `Render`; events `Join`, `Collect` (with
`applied`, `skipped`, `projection`), `SeasonStart`, `SeasonEnd`, `SeasonFinal`. The economy package is pure and can
be imported.

**Example: [Coblyn Tavern](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/tavern)** ([`realms/r/tavern`](realms/r/tavern),
live on Onyx) imports the season realm, reads `PlayerSeason` and gives every badge a tavern title, from Mug Washer
(Copper) to Tavern Legend (Diamond). Badge holders sign its wall with `Sign`. It writes nothing to Coblyn and keeps no
copy of its data, so every title is read live. Look up any player at
[`…/coblyn/tavern:<address>`](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/tavern:g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap).

```go
import miner "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"

js := miner.PlayerSeason(addr) // {"season":1,"projection":138074,"badge":"Copper","final":false,…}
```

## For players

Guest mode starts in seconds with no wallet. A How to play tour, a Next goal card, daily tasks with streaks, trophies,
27 achievements, a season leaderboard and share cards give every session a goal. Three graphics levels and a phone
layout keep it running on ordinary devices.

![An Arctic Hall full of rigs, the market on the right](docs/img/screenshot-arctic.jpg)

Badges come from a deterministic SVG generator (`art/badges/`): no randomness, no clock. The images meant for minting
are 1.8–8.7 KB and pass the on-chain SVG safety rules of Sinopia (`node art/badges/check.mjs`). Alpha Season badges
carry a gold α seal.

![A Diamond badge card from the Alpha Season with the gold alpha seal](docs/img/badge-alpha.jpg)

## Your first Collect in 90 seconds

Steps 1 and 2 set up a wallet once. From step 3, the first on-chain Collect takes about a minute and a half:

1. Install [Adena](https://adena.app), create a wallet and switch it to Onyx (`onyx-1`).
2. Get free test GNOT at <https://faucet.gno.land> (Join needs about 0.6 GNOT, mostly a storage deposit).
3. Open <https://coblyn.xyz>, press **Guest ▾ → Play on Gno.land → Connect Adena** and sign `Join`.
4. Buy a card in the Market, press **Collect** and sign. The realm replays your move; your score, place and badge
   show in the profile, on the [season page](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2) and in the
   [tavern](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/tavern).
5. Check it yourself: `node tools/verify-player.mjs <your address>`.

Run locally: `python3 tools/devserver.py 5181 web`, then open <http://localhost:5181/miner/>.

## Timeline

| Date | |
|---|---|
| 14 Nov 2026 | First build of the browser game |
| 19 Nov 2026 | First packages on the Onyx testnet (block 1250992) |
| 23 Nov 2026 | Hackathon opens; the game becomes Coblyn (block 1350484) |
| 25 Nov 2026 | Realm v2 on Onyx (block 1399270) |
| 2 Dec 2026 | Jury demo, player verifier; repository public |
| 3 Dec 2026 | **Alpha Season live** (`Start` at block 1549860) |
| 8 Dec 2026 | Coblyn Tavern, an example realm built on the season results (block 1717125) |
| 9–10 Dec 2026 | Mutation testing (35/35 mutants killed) and file tests of what the chain rejects |

## Roadmap

Mainnet with a new season every 28 days · season badges minted as soulbound NFTs through Sinopia, our generative-art
platform on Gno.land, which already supports non-transferable collections · multisig admin · anti-bot rules for
mainnet · more rooms and card series.

## Repository

| Path | What |
|---|---|
| `web/miner/` | The game: `economy.js` (rules), `scene.js` / `models.js` / `gnome.js` (3D), `app.js`, `chain.js` |
| `realms/p/miner/v2`, `realms/r/miner/v2` | Gno package and realm, unit and gas tests |
| `realms/r/tavern` | Example realm built on the season results |
| `tools/` | Simulation, golden vectors, player verifier, site build, Gno test runner |
| `art/`, `docs/` | Badge generator, brand kit, [design notes](docs/design.md), README images |

## Credits and license

[three.js](https://threejs.org) r170 (MIT, vendored in `web/miner/vendor/three/` with its [`LICENSE`](web/miner/vendor/three/LICENSE)),
[Barlow](https://fonts.google.com/specimen/Barlow) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono)
(SIL OFL 1.1), [Adena](https://adena.app) and [Gno](https://github.com/gnolang/gno) v1.8.0 (not bundled).

Source code: [Apache License 2.0](LICENSE), see [`NOTICE`](NOTICE). The Coblyn name and logo and the image files in
`art/brand/`, `web/miner/assets/`, `docs/img/` and `art/badges/out/` are all rights reserved by Hazen Network
Solutions; the code that generates the scenes, gnomes and badges is part of the Apache-2.0 source.

---

Built on [gno.land](https://gno.land) by [Hazen Network Solutions](https://hazennetworksolutions.com/), a validator on Gno.land and AtomOne mainnet.
