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
| Tests | 46 Gno unit tests, 11 gas file tests, 413 golden vectors shared by the JS and Gno economies; CI against gno v1.8.0 |
| Code | Gno 2,543 lines (package) + 1,275 (realm). Client: plain ES modules and three.js, no build step |
| Releases | 73 since 14 Nov 2026, dated in [`CHANGELOG.md`](CHANGELOG.md); on-chain milestones listed there by block and tx hash |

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
refuse, and stores the farm, score, ladder place and badge. CI keeps the JavaScript and Gno economies identical with
413 golden vectors.

```mermaid
flowchart LR
  P[Player] -->|plays, free| B[Browser: economy.js + three.js]
  B -->|Collect: one tx via Adena| R[Realm r/…/coblyn/miner/v2]
  R -->|replays with| E[Package p/…/coblyn/miner/v2]
  R --> S[(Farm, season, ladder, badge)]
  S -->|State, PlayerSeason, Render| B
```

What the realm guarantees: no move can fake a bigger farm (each is replayed, or skipped and reported in the `Collect`
event); collecting happens only at block time; a move may be dated at most 2 minutes ahead (`MaxAhead`); badges are
fixed score thresholds that no other account or admin can change. Each Collect is bounded: 500 moves, 20,000 bytes,
2,000 card ids.

| Deployed on Onyx | Block | Transaction hash |
|---|---|---|
| Package `p/…/coblyn/miner/v2` | 1399270 | `0nn0DMCaOSptUuDAUPjRC5/91wJSbI5FnqIc68zcHmw=` |
| Realm `r/…/coblyn/miner/v2` | 1399274 | `0LMLFza/91YmaE/6TijMtEIXmV9BfhW9arRxCYB11cY=` |
| `Start` of the Alpha Season | 1549860 | `2/cAyhj8O2y2z6I64GsfLZ2noTCE9R69bSyUo3mdbUw=` |

Deployer and admin: `g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06`.

### Verify a player yourself

```bash
node tools/verify-player.mjs g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap
# MATCH: 52 compared values agree, all bit-exact.
```

The script reads a player's transactions from the Onyx indexer, replays them with `web/miner/economy.js` and compares
every value with the realm's state. Read-only, Node 20+, no packages; CI runs its `--self-test` on every push.

### Gas and tests

`Join` costs 15.5M gas; a `Collect` after a day of play with 80 cards, 39.1M. The worst case (500 moves) is a file
test, so any gas change shows up in review.

```bash
node tools/miner-vectors.mjs && git diff --exit-code realms/   # JS and Gno economies must match
bash tools/ci-gno-test.sh <path-to-gno-source>                 # 46 unit tests + 11 gas file tests
```

### Security review

Reviewed in several security passes by different models, most recently Claude Mythos 5.2 (Anthropic's security model,
available through its Cyber Verification Program) on 3 Dec 2026: no critical or high issues found. Earlier passes
fuzzed the move parser and state codec with 10.5 million inputs; realm v2 carries their fixes, under tests such as
`TestClonesTakeNoBadge` and `TestRankTies`.

### Build on it

Read functions `State`, `PlayerSeason`, `SeasonResult`, `Season` and `Render`; events `Join`, `Collect` (with
`applied`, `skipped`, `projection`), `SeasonStart`, `SeasonEnd`, `SeasonFinal`. The economy package is pure and can
be imported.

## For players

Guest mode starts in seconds with no wallet. A How to play tour, a Next goal card, daily tasks with streaks, trophies,
27 achievements, a season leaderboard and share cards give every session a goal. Three graphics levels and a phone
layout keep it running on ordinary devices.

![An Arctic Hall full of rigs, the market on the right](docs/img/screenshot-arctic.jpg)

Badges come from a deterministic SVG generator (`art/badges/`); Alpha Season badges carry a gold α seal.

![A Diamond badge card from the Alpha Season with the gold alpha seal](docs/img/badge-alpha.jpg)

## Try it on chain

1. Install [Adena](https://adena.app) and switch it to Onyx (`onyx-1`).
2. Get test GNOT at <https://faucet.gno.land> (Join needs about 0.6 GNOT, mostly a storage deposit).
3. Open <https://coblyn.xyz>, press **Guest ▾ → Play on Gno.land → Connect Adena** and sign `Join`.
4. Buy a card, press **Collect** and sign. Your score and place show in the profile and on the season page.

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

## Roadmap

Mainnet with a new season every 28 days · multisig admin · anti-bot rules for mainnet · more rooms and card series.

## Repository

| Path | What |
|---|---|
| `web/miner/` | The game: `economy.js` (rules), `scene.js` / `models.js` / `gnome.js` (3D), `app.js`, `chain.js` |
| `realms/p/miner/v2`, `realms/r/miner/v2` | Gno package and realm, unit and gas tests |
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
