<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="art/brand/logo/coblyn-lockup-light.svg">
    <img src="art/brand/logo/coblyn-lockup-dark.svg" alt="Coblyn" width="360">
  </picture>
</p>
<p align="center"><b>▶ Demo video:</b> added with the submission</p>
<p align="center"><b><a href="https://coblyn.xyz/">Play now</a></b> (free, no wallet) · <b><a href="https://coblyn.xyz/?demo">Jury demo</a></b> (full Arctic Hall, jump to a halving or the season end) · <a href="https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2">Season page on Onyx</a></p>

<p align="center"><b>A gnome crew builds your GPU-mining farm, from a bedroom to an Arctic hall. A 28-day economy (halvings, power bills, card generations) runs in your browser, and a Gno realm replays all of it before it records your score.</b></p>

![In the Warehouse, the courier gnome wheels in a boxed graphics card and a technician gnome fits it into the rig](docs/img/coblyn-delivery.gif)

## At a glance

| | |
|---|---|
| Live game | <https://coblyn.xyz/> (guest mode in the browser; Adena for on-chain play) |
| Jury demo | <https://coblyn.xyz/?demo>: a full farm in any room, jumps to the next halving and the season end; nothing is saved or signed |
| **Alpha Season** | Realm [`gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2`](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2), season 1: 3 Dec 2026 15:00 UTC to 31 Dec 2026 15:00 UTC |
| Network | Gno.land Onyx testnet, chain id `onyx-1` |
| Economy package | [`gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2`](https://onyx.testnets.gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2) |
| Tests | 46 Gno unit tests, 11 gas file tests, 413 golden vectors shared by the JavaScript and Gno economies; all run in CI against gno v1.8.0 |
| Code | Gno: 2,543 lines (package) + 1,275 lines (realm), tests excluded. Game client: plain ES modules, no build step |
| Releases | 73 site releases since 14 Nov 2026, 48 of them during the hackathon: [`CHANGELOG.md`](CHANGELOG.md). The git history was condensed when the repository went public (2 Dec); each release keeps its date in the CHANGELOG, and the on-chain milestones are checkable by block and transaction hash |

## What Coblyn is

In Welsh folklore the *coblynau* are knee-high mine gnomes. Miners heard them knocking inside the rock and took it as
a sign that a rich vein ran there. In Coblyn, a crew of gnomes works for you: they carry in boxed graphics cards, unpack them and fit them into your rigs,
while you decide what to buy, when to overclock and when to move to a bigger place.

You start in a bedroom with one weak card and grow through six facilities: Bedroom, Garage, Container Farm,
Warehouse, Data Center, Arctic Hall. Your cards mine BLK, the in-game currency; you spend it on better cards, more
rigs and rooms with cheaper power.

The economy pushes back. A halving every 7 days cuts the block reward, the network keeps growing, and electricity is
a real cost, so old cards stop paying for their power. Each halving launches a new, more efficient card series
(Spark, Volt, Storm, Quasar; 16 models). A season lasts 28 days on one shared calendar; your season score earns a
badge from Copper to Diamond at fixed thresholds.

## Technical quality

### What the chain verifies

| Property | How it is enforced | Where |
|---|---|---|
| Same rules in browser and chain | The package is a one-to-one Gno port of `web/miner/economy.js`. `tools/miner-vectors.mjs` writes 413 golden vectors from the JavaScript into the Gno tests; CI fails if the two economies disagree. | `realms/p/miner/v2`, `.github/workflows/ci.yml` |
| Time comes from the chain | `Join` and `Collect` settle the farm at block time. A move's timestamp must be after the last Collect, in order, and at most 2 minutes ahead (`MaxAhead`). | `realms/r/miner/v2/miner.gno` |
| Collecting cannot be faked | Collecting is never a logged move; it happens only as the `Collect` transaction, so the 12-hour monitoring window is decided by block time. | `miner.gno`, package comment |
| Every move is replayed | Buy, daily offer, overclock (one card or many), sell, rig, room, monitoring upgrade and rig swap run through the economy functions on chain. A move the rules refuse is skipped and reported in the `Collect` event (`applied`, `skipped`), never applied. | `miner.gno` (`parseLog`, replay) |
| Season results | The realm computes the score, the projected end-of-season result, the place on the ladder and the badge; results are final at the season's last second. | `realms/r/miner/v2/season.gno` |
| Bounded work | Per Collect: at most 500 moves, 20,000 bytes and 2,000 card ids; state decoding is capped (64 rigs, 64 slots, 4,096 cards). | `miner.gno`, `realms/p/miner/v2/codec.gno` |
| Small admin powers | The admin can start a season, halt the realm for good with a public reason, name a successor realm, and hand over the role in two steps. It cannot edit any player's farm, log, history or badge. | `realms/r/miner/v2/admin.gno` |

### Architecture

```mermaid
flowchart LR
  P[Player] -->|plays, free| B[Browser: economy.js + three.js scene]
  B -->|each move with its time| L[(Move log)]
  L -->|Collect: one transaction via Adena| R[Realm r/…/coblyn/miner/v2]
  R -->|replays with| E[Package p/…/coblyn/miner/v2]
  R --> S[(Farm state, season, ladder)]
  S -->|season end| G[Badge: Copper … Diamond, final on chain]
  R -->|Join / Collect events| I[Onyx indexer]
  I -->|season leaderboard| B
  S -->|State, PlayerSeason, Render| B
```

### Deployment on Onyx (verifiable)

| What | Block height | Transaction hash | Gas used |
|---|---|---|---|
| Package `p/…/coblyn/miner/v2` | 1399270 | `0nn0DMCaOSptUuDAUPjRC5/91wJSbI5FnqIc68zcHmw=` | 85,514,075 |
| Realm `r/…/coblyn/miner/v2` | 1399274 | `0LMLFza/91YmaE/6TijMtEIXmV9BfhW9arRxCYB11cY=` | 54,838,340 |
| `Start` of the Alpha Season (opens 3 Dec 2026 15:00 UTC) | 1549860 | `2/cAyhj8O2y2z6I64GsfLZ2noTCE9R69bSyUo3mdbUw=` | 8,085,749 |
| Rehearsal realm `r/…/coblyntest/miner/v2` (pre-launch Join/Collect tests) | 1399276 | `aFfuMoNBLe2sCc1nonUfZofIQp6/m8+SV/0awCMH9Zw=` | 54,843,556 |

Deployer and admin: `g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06`.

### Gas (measured, gno v1.8.0)

| Transaction | Gas | File test |
|---|---|---|
| `Join` | 15.5M | `z2_join_gas_filetest.gno` |
| Empty `Collect`, 1 card / 80 cards | 15.7–15.9M / 24.2M | `z5_farm_base_filetest.gno` |
| `Collect` after one day of play, 80 cards | 39.1M | `z6_farm_day_gas_filetest.gno` |
| `Collect` with 500 moves (the cap) | worst case, kept as a test | `z3_collect500_gas_filetest.gno`, `z7_farm_worst_gas_filetest.gno` |
| Deploy package / realm on Onyx | 85.5M / 54.8M | the deployment table above |

Measured on a local gno v1.8.0 chain (`docs/design.md`, "Re-measurement with gno v1.8.0"); the file tests in
`realms/r/miner/v2/` keep these paths under watch. A change that costs more gas shows up as a test diff in review.

### Tests

```bash
node tools/miner-sim.mjs                                       # season simulation of the economy
node tools/miner-vectors.mjs && git diff --exit-code realms/   # JS and Gno economies must match
bash tools/ci-gno-test.sh <path-to-gno-source>                 # 46 unit tests + 11 gas file tests (gno v1.8.0)
bash tools/build-site.sh                                       # static site build
```

GitHub Actions runs all of these on every push and before each deployment, together with a check of the badge art.

### Security review

Realm v1 had an internal security review before release. It found no critical or high issue: no fund loss, no
writing another player's farm, authority checks correct. It found two weaknesses in the rank badges, both fixed in v2:

- **Medium severity:** clone accounts tying at the top could erase the rank badges of every player below them.
- **Low severity:** scripted side accounts could add rank slots.

In v2 every badge is a fixed score threshold, so no other account can take a badge away or create one. v2 also caps
card ids per Collect and the state decoder. `TestClonesTakeNoBadge` (package) and `TestRankTies` (realm) cover these
cases.

### Limits: what is not proven

- **Scripted play and many accounts.** The realm checks that every move follows the rules, not who makes it. A bot
  that plays well, or one person with several wallets, is not detected. Fixed badge thresholds keep this from
  affecting other players' badges; limits on scripted play are planned for mainnet.
- **A single admin key.** The admin's powers are small (see above), but they sit with one key today. A multisig
  admin is on the roadmap.
- **Guest farms stay in the browser.** Guest play is not verified, so it is not moved on chain. Linking Adena loads
  the wallet's on-chain farm, or starts a new one with `Join`; the guest farm is kept in the browser as a backup.
- **Moves wait in the browser until Collect.** Moves made since the last Collect exist only in that browser. They
  survive an unlink and relink of the same wallet in the same browser, not a change of browser.
- **Client clock tolerance.** A move may be dated up to 2 minutes ahead of block time (`MaxAhead`), so a player can
  gain at most a couple of minutes of mining by moving the device clock.

### Verify a player yourself

```bash
node tools/verify-player.mjs <g1address> [realmPkgPath]
```

The script reads the player's `Join` and `Collect` transactions from the Onyx tx indexer, decodes each move log the
way the realm does, replays it with `web/miner/economy.js` and compares the result with what the realm stores
(`State`, `PlayerSeason`, and the `applied` / `skipped` counts of every `Collect` event). It is read-only, needs
Node 20+ and no packages, and exits 1 with a field-by-field diff on any mismatch. Example, the rehearsal realm's
player:

```bash
node tools/verify-player.mjs g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyntest/miner/v2
# MATCH: 60 compared values agree, all bit-exact.
```

`--self-test` replays a recorded vector offline and checks that a tampered log is caught; CI runs it on every push.

### Can you cheat?

- **Fake a bigger farm?** No. The realm keeps the farm state itself and only changes it by replaying your moves through
  the same economy code (`miner.gno`, `realms/p/miner/v2`). A move the rules refuse is skipped and listed in the
  `Collect` event.
- **Collect without waiting?** No. Collecting is the `Collect` transaction itself and uses block time; the 12-hour
  monitoring window cannot be extended from the browser.
- **Move the clock?** Only by up to 2 minutes (`MaxAhead`), so at most a couple of minutes of extra mining.
- **Take someone else's badge?** No. Badges are fixed score thresholds (`TestClonesTakeNoBadge`, `TestRankTies`), and
  no admin function can edit a player's farm or badge (`admin.gno`).
- **Play with a bot or many wallets?** Yes, that is not detected today; see *Limits* above. It cannot lower anyone
  else's badge.

### Build on it

The realm exposes read functions and events that other realms and tools can use:

- `State(addr)`: a player's farm as JSON (the same format as the browser save).
- `PlayerSeason(addr)`, `SeasonResult(n)`, `Season()`: score, projected result, place, badge; season results and
  thresholds; the season calendar.
- `Render(path)`: the season page and player pages on gnoweb.
- Events: `Join`, `Collect` (with `applied`, `skipped`, `projection`), `SeasonStart`, `SeasonEnd`, `SeasonFinal`,
  `Halt`, `Successor`.
- The economy package `p/…/coblyn/miner/v2` is pure and can be imported to compute card economics or projections.

## User appeal

- **Try it in seconds:** guest mode needs no wallet and no sign-up; the farm is saved in the browser.
- **Learn by doing:** an interactive How to play tour lights up the real controls, opens the right tab and shows
  in-game pictures and live charts from the economy.
- **Always a next step:** a Next goal card picks the most useful move (fill a slot, buy a rig, move room, replace idle
  cards, next badge) and jumps to the control.
- **Reasons to come back:** three daily tasks with a streak, trophies on a shelf in your room, 27 achievements,
  reminders before your rigs stop, a season leaderboard, and a profile with your score, place and badge.
- **Shareable:** generated badge cards (SVG) and a one-click share of your farm.
- **Runs on ordinary devices:** three graphics levels with automatic selection, static geometry merged into few draw
  calls, and a phone layout.

![Coblyn: an Arctic Hall full of rigs, the market on the right](docs/img/screenshot-arctic.jpg)

## Creativity

- **A farm you can watch grow:** every room, rack, rig, card, cable and gnome is built in code with three.js; the
  crew carries each new card in and installs it.
- **Rooms with a story:** a first builder's bedroom with a half-built rig, a garage with a duct out of the door, a
  shipping container, a warehouse with a loading door, a data center with cold aisles, and an Arctic hall that heats
  the town greenhouse.

![The six facilities, filled with rigs: Bedroom, Garage, Container Farm, Warehouse, Data Center, Arctic Hall](docs/img/rooms.jpg)

- **An economy with seasons:** halvings, a growing network, electricity prices per room, card generations, daily
  market events and offers make each week of a season play differently.
- **Badges as art:** ten badge tiers drawn by a deterministic SVG generator (`art/badges/`), with winter editions.
  Alpha Season badges carry a gold α seal that later seasons do not get.

![A Diamond badge card from the Alpha Season: the gnome emblem with the gold alpha seal and the winter snowflake, season Alpha, facility Arctic Hall](docs/img/badge-alpha.jpg)

## Development timeline

| Date | Stage |
|---|---|
| 14 Nov 2026 | First build of the browser game (0.1.0); economy, rooms and badges in the following days |
| 16 Nov 2026 | Gno.land link: economy package and season realm, Join and Collect from the game (0.5.0); realm v1 internal review |
| 19 Nov 2026 | First packages uploaded to the Onyx testnet (blocks 1250992–1251011) |
| 23 Nov 2026 | The Gnome Tavern hackathon opens; the game becomes Coblyn, packages uploaded under the new name (block 1350484) |
| 23–27 Nov | All six rooms redesigned, achievements, leaderboard, How to play tour, sound rework |
| 25 Nov 2026 | Realm v2 with the security review fixes uploaded (blocks 1399270–1399276) |
| 27 Nov 2026 | Rehearsal season started on chain; Join and Collect tested with a real wallet (block 1449937) |
| 1 Dec 2026 | Alpha Season scheduled on the main realm (block 1549860); own domain coblyn.xyz |
| 2 Dec 2026 | Jury demo mode, player verifier, gnome theme; this repository becomes public |
| 3 Dec 2026 | Alpha Season opens at 15:00 UTC |

Every release with its date: [`CHANGELOG.md`](CHANGELOG.md).

## What's new during the hackathon

The game started on 14 Nov 2026; the hackathon opened on 23 Nov. Every release since then, with its date, is in
[`CHANGELOG.md`](CHANGELOG.md); the on-chain dates are fixed by Onyx blocks (realm v2 uploaded at block 1399270 on
25 Nov, the Alpha Season `Start` at block 1549860 on 1 Dec). The main steps:

- **Realm v2 on Onyx:** fixed-threshold badges after the security review, per-Collect card-id cap, decoder caps;
  packages deployed, Join and Collect tested with a real wallet on a rehearsal realm, and the Alpha Season scheduled
  on the main realm from 3 Dec 2026.
- **The name and brand Coblyn**, a new site address, logo and social images.
- **All six rooms redesigned**, flicker and overlap checks, and graphics work (Arctic Hall at Low: 14.2 → 4.1 ms a
  frame).
- **Player features:** 27 achievements, season leaderboard, reminders, share my farm, the interactive How to play
  tour, the Next goal card, daily tasks with streaks, trophies, a profile panel.
- **Sound:** synthesized effects, room ambience and music with separate switches.
- **On-chain play fixes:** moves made before an unlink come back when the same wallet links again.
- **Verify a player yourself:** `tools/verify-player.mjs` replays a player's transactions and compares them with the realm.
- **Jury demo** (`?demo`) and a faster first load: minified three.js and module preloads (Lighthouse mobile 51–55 → 63–66).

![The Warehouse: two-level orange racks and the gnome crew](docs/img/screenshot-warehouse.jpg)

## Docs and demo

- Demo video: added with the submission.
- Jury demo: <https://coblyn.xyz/?demo> (or `?demo=0` … `?demo=5` for a room). A full farm, buttons for every room,
  a jump to eight seconds before the next halving or the season end, and fast time. Nothing is saved and the wallet
  stays off.
- Play: <https://coblyn.xyz/> · season page:
  [gnoweb](https://onyx.testnets.gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2).
- Release history with dates: [`CHANGELOG.md`](CHANGELOG.md).
- Design notes with measurements: [`docs/design.md`](docs/design.md) (economy, balance, chain design, gas, security
  decisions, performance).
- Brand and art: [`art/brand/README.md`](art/brand/README.md), badge design: [`art/badges/DESIGN.md`](art/badges/DESIGN.md).

### Try it on chain (Onyx testnet)

1. Install [Adena](https://adena.app) and switch it to the Onyx testnet (`onyx-1`).
2. Get test GNOT at <https://faucet.gno.land>. Joining needs about 0.6 GNOT, mostly a storage deposit.
3. Open the game, press **Guest ▾ → Play on Gno.land → Connect Adena** and sign `Join` (from 3 Dec 2026 15:00 UTC,
   when the Alpha Season opens).
4. Buy a card, then press **Collect** and sign. The `Collect` event shows `applied` and `skipped`; your score and place
   appear in the profile (top right) and on the season page.

### Run locally

```bash
python3 tools/devserver.py 5181 web    # then open http://localhost:5181/miner/
```

## Roadmap

- Mainnet launch with the first full season, then a new season every 28 days.
- A release every month.
- Next: a multisig admin, limits on scripted play for mainnet, more rooms and card series.

## Repository

| Path | What |
|---|---|
| `web/miner/` | The game: `economy.js` (rules), `scene.js`, `models.js`, `props.js`, `gnome.js` (3D), `app.js`, `chain.js` (UI, Gno.land link), `guide.js` (tour), `goals.js` (goals, daily tasks, trophies) |
| `realms/p/miner/v2`, `realms/r/miner/v2` | Gno package and realm, unit tests, gas file tests |
| `tools/` | Simulation, tuning, golden vectors, player verifier (`verify-player.mjs`), site build, Gno test runner |
| `art/badges/`, `art/brand/` | Badge generator and brand kit |
| `docs/` | Design notes and README images |
| `deploy/site/` | nginx and release scripts of the static site |

## Credits

| Component | Use | License |
|---|---|---|
| [three.js](https://threejs.org) r170 | 3D rendering, vendored in `web/miner/vendor/three/` (with its addons) | MIT ([`LICENSE`](web/miner/vendor/three/LICENSE)) |
| [Barlow, Barlow Condensed](https://fonts.google.com/specimen/Barlow), [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) | Interface type, loaded from Google Fonts | SIL Open Font License 1.1 |
| [Adena](https://adena.app) | Wallet used to sign `Join` and `Collect`; not bundled | its own license |
| [Gno](https://github.com/gnolang/gno) v1.8.0 | Language, realm runtime and test toolchain; not bundled | its own license |

Coblyn is built on [gno.land](https://gno.land); the game shows a "Built on gno.land" link at the bottom of its side panel and on its 404 page.

## License

The source code is licensed under the [Apache License 2.0](LICENSE); see also [`NOTICE`](NOTICE).

Not covered by that license, all rights reserved by Hazen Network Solutions: the **Coblyn name and logo**, and the image
files in `art/brand/` (logo, favicon, social images), `web/miner/assets/` (icons, share image, How to play pictures,
Hazen logo), `docs/img/` (screenshots and GIF) and the generated badge images in `art/badges/out/`. The code that
generates the 3D scenes, the gnomes and the badges is part of the Apache-2.0 source.

---

Built on Gno.land by [Hazen Network Solutions](https://hazennetworksolutions.com).
