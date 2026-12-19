<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="art/brand/logo/coblyn-lockup-light.svg">
    <img src="art/brand/logo/coblyn-lockup-dark.svg" alt="Coblyn" width="360">
  </picture>
</p>
<p align="center"><b>▶ <a href="https://www.youtube.com/watch?v=tziMZ7S19T8">Watch the demo video</a></b> (2 min)</p>
<p align="center"><b><a href="https://coblyn.xyz/">Play now</a></b> (free as a guest) · <b><a href="https://coblyn.xyz/?demo">Jury demo</a></b> · <b><a href="https://coblyn.xyz/verify/">Verify a player</a></b> (no wallet, 30 s) · <a href="https://gno.land/r/nym-coblyn000/coblyn/miner/v2">Season 1 on Gno.land mainnet</a> · <b><a href="#roadmap">Roadmap 2027</a></b></p>

<p align="center"><b>A gnome crew builds your GPU-mining farm, from a bedroom to an Arctic hall. You play free in the browser; a Gno realm replays every move and records your score.</b></p>

![In the Warehouse, the courier gnome wheels in a boxed graphics card and a technician gnome fits it into the rig](docs/img/coblyn-delivery.gif)

## At a glance

| | |
|---|---|
| **Season 1** | **Live on Gno.land mainnet** (`gnoland-1`), 15 Dec 2026 16:00 UTC → 12 Jan 2027 16:00 UTC · realm [`gno.land/r/nym-coblyn000/coblyn/miner/v2`](https://gno.land/r/nym-coblyn000/coblyn/miner/v2) |
| Alpha Season | Onyx testnet, 3–15 Dec 2026, closed by the realm's own `Halt`. Every Alpha Season wallet received the [Alpha Pioneer NFT](https://gno.land/r/nym-sinopia000/sinopia/gallery:c/2), minted and sent on mainnet |
| Jury demo | <https://coblyn.xyz/?demo>: a full farm in any room, jumps to the next halving and the season end; nothing saved or signed |
| Verify a player | <https://coblyn.xyz/verify/>: your browser replays a player's on-chain moves with the game's code and compares every value with the realm; no wallet |
| Tests | 128 Gno tests: 107 unit tests, 11 gas file tests and 6 rejection file tests for the game, 4 for the Tavern example; 35/35 mutants killed; 413 golden vectors shared by the JS and Gno economies; CI against gno v1.9.0, the version Gno.land mainnet runs |
| Code | Gno 2,543 lines (package) + 1,275 (realm). Client: plain ES modules and three.js, no build step |
| Next six months | [Roadmap](#roadmap), January–June 2027: a new season every 28 days, far more cards, on-chain items players own and trade, payments in more tokens once IBC reaches Gno.land |
| Releases | 101 since 14 Nov 2026, dated in [`CHANGELOG.md`](CHANGELOG.md); on-chain milestones listed there by block and tx hash |

## For judges: evidence per criterion

| Criterion | What you can check, and where |
|---|---|
| **Technical** | The realm replays every logged move at block time with a one-to-one Gno port of the game's economy ([`realms/p/miner/v2`](realms/p/miner/v2)); 413 golden vectors check the JavaScript and Gno economies against each other: of 12,513 compared numbers, 91.3% match bit for bit and the largest difference is 1.1e-14 (the test allows 1e-9 relative). 128 Gno tests and 35/35 mutants killed run in CI on every push, against gno v1.9.0, the version Gno.land mainnet runs. `node tools/verify-player.mjs --network mainnet g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap` replays a player's mainnet transactions and reports `MATCH: 69 compared values agree, 3 float(s) within 1e-9 relative, the rest bit-exact` (17 Dec 2026). The same check runs in the browser at [coblyn.xyz/verify](https://coblyn.xyz/verify/), no wallet needed. |
| **User appeal** | [Play now](https://coblyn.xyz/): free as a guest, no wallet, a farm in seconds. Six rooms, 16 card models, daily events and offers, tasks with streaks, 27 achievements, a season leaderboard and share cards, a live farm monitor in every room and a light switch for a night-time farm; a phone layout and three graphics levels. |
| **Creativity** | A score the chain computes: the browser plays instantly, the realm re-runs the moves and keeps the result. Badges are fixed thresholds that no admin or other account can change, and other realms build on the results: [Coblyn Tavern](https://gno.land/r/nym-coblyn000/coblyn/tavern) gives every badge holder a title, read live from the season realm. The Alpha Season ended in a reward minted and sent on mainnet: the [Alpha Pioneer NFT](https://gno.land/r/nym-sinopia000/sinopia/gallery:c/2). |
| **Docs & demo** | [2-minute video](https://www.youtube.com/watch?v=tziMZ7S19T8) · [jury demo](https://coblyn.xyz/?demo) (every room, the next halving and the season end, nothing signed) · [Season 1 page on mainnet](https://gno.land/r/nym-coblyn000/coblyn/miner/v2) · [design notes](docs/design.md) · every release and on-chain milestone in [`CHANGELOG.md`](CHANGELOG.md) · the [roadmap](#roadmap) for the next six months. |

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

| On Gno.land mainnet (`gnoland-1`) | Block | Transaction hash |
|---|---|---|
| Name `nym-coblyn000` registered | 2214060 | `IlH+OgnGHW9NPm3rGyZ6C02nU6XFB4wzgluO8Pkl7P4=` |
| Package `p/nym-coblyn000/coblyn/miner/v2` | 2214129 | `L3RG8IfO49CuYYXts5OeNLqx4DoS6z3xPipZNy8reQE=` |
| Realm `r/nym-coblyn000/coblyn/miner/v2` | 2214137 | `OT5NiyhsX2LHuSKiQmQa+gq6+R/rgvKYyFXaWvWqc2M=` |
| Example realm `r/nym-coblyn000/coblyn/tavern` | 2214141 | `9M2zneyJyW7yZhTJ+5qD/UW2/GQAoNrAbmQb/v00+0o=` |
| `Start` of Season 1 | 2301172 | `+A/D1E0C5lbC5NHcB+Um22gbDFFzZaiZNh9C73MlKt8=` |
| Alpha Pioneer NFT minted (Sinopia collection 2) | 2303985 | `mR2b35fNIobKKkSEy1bSjNuj0zI9ijBCUb3bZaLIn2E=` |
| Alpha Pioneer NFT, last transfer to its wallet | 2304003 | `becpsLsUQ0Trpy6SzylFVRVDa5SfbBXdIKFam6uJ9iI=` |
| Admin handover: `ProposeAdmin` | 2304200 | `sFlnP4V3d9cRuqdrBhnNlbG5qwxY5cehf+FSriwfAaY=` |
| Admin handover: `AcceptAdmin` | 2304203 | `DqtwSgg7mMx7TR0kvROHlVEeGkSi030cKLv+kxPE2fI=` |

The mainnet code is the Onyx code with the namespace as the only change (`tools/mainnet-stage.sh`). Deployer
`g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06`; since block 2304203 the admin is a dedicated key,
`g19snsregxd5cv5pdd2msmwlaw0v7dlvkatc38ue`.

| On Onyx (`onyx-1`), the Alpha Season | Block | Transaction hash |
|---|---|---|
| Package `p/…/coblyn/miner/v2` | 1399270 | `0nn0DMCaOSptUuDAUPjRC5/91wJSbI5FnqIc68zcHmw=` |
| Realm `r/…/coblyn/miner/v2` | 1399274 | `0LMLFza/91YmaE/6TijMtEIXmV9BfhW9arRxCYB11cY=` |
| `Start` of the Alpha Season | 1549860 | `2/cAyhj8O2y2z6I64GsfLZ2noTCE9R69bSyUo3mdbUw=` |
| Example realm `r/…/coblyn/tavern` | 1717125 | `Ofk3WuHaW7P9WR05SFpJd4MEv4msR7JTp/VbTW2m4HU=` |
| Alpha Season closed (`Halt`) | 1875095 | `2cuyvYce3WJ5xW9exVZrD3gY0Tg2vioPOMiai/+GstY=` |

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

**Next for the realm.** Anti-bot rules on top of the replay. Realm v3 adds Sapphire and Diamond
counters that keep season reads cheap as seasons grow, settle steps that split at day and halving boundaries, and Collects
that can carry a long backlog in parts.

### Verify a player yourself

```bash
node tools/verify-player.mjs --network mainnet g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap
# MATCH: 69 compared values agree, 3 float(s) within 1e-9 relative, the rest bit-exact.
# (17 Dec 2026; the count grows with the player's history)
```

The script reads a player's transactions from the indexer (mainnet with `--network mainnet`, Onyx by default),
replays them with `web/miner/economy.js` and compares every value with the realm's state. Read-only, Node 20+, no
packages; CI runs its `--self-test` on every push.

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
- **Gas:** 11 gas file tests. On Gno.land mainnet (gno v1.9.0) every `Join` and `Collect` so far succeeded: `Join`
  15.2–16.9M gas, `Collect` 15.9–21.0M (17 Dec 2026). The worst case (500 moves) is a file test, so any gas change
  shows up in review.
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

**Example: [Coblyn Tavern](https://gno.land/r/nym-coblyn000/coblyn/tavern)** ([`realms/r/tavern`](realms/r/tavern),
live on mainnet) imports the season realm, reads `PlayerSeason` and gives every badge a tavern title, from Mug Washer
(Copper) to Tavern Legend (Diamond). Badge holders sign its wall with `Sign`. It writes nothing to Coblyn and keeps no
copy of its data, so every title is read live. Look up any player at
[`…/coblyn/tavern:<address>`](https://gno.land/r/nym-coblyn000/coblyn/tavern:g1nelq24z8gwzmusc82fhacxpe9s785s68l8l2ap).

**Already in use on mainnet: Wanderhat**, another team's realm, has a Coblyn stop.
[`wanderhat/stops/coblyn/v1`](https://gno.land/r/g1lqmhwlz3hagn5rdqr8wz2umlqtg4n42r8sasn6/wanderhat/stops/coblyn/v1$source)
imports the season realm and reads `PlayerSeason` to check whether the player has joined a Coblyn season.

```go
import miner "gno.land/r/nym-coblyn000/coblyn/miner/v2"

js := miner.PlayerSeason(addr) // {"season":1,"projection":138074,"badge":"Copper","final":false,…}
```

## For players

Guest mode starts in seconds with no wallet. A How to play tour, a Next goal card, daily tasks with streaks, trophies,
27 achievements, a season leaderboard and share cards give every session a goal. The screens in every room are a live
farm monitor: hashrate, every rig, wallet, pool, the next halving and the chain status; click the bedroom monitor for a
close-up. The 💡 switch turns the room lights off, so only the rigs, the screens and the string lights glow, and the
garage whiteboard keeps the farm's log in marker, day by day. Three graphics levels and a phone layout keep it running
on ordinary devices.

![An Arctic Hall full of rigs, the market on the right](docs/img/screenshot-arctic.jpg)

Badges come from a deterministic SVG generator (`art/badges/`): no randomness, no clock. The images meant for minting
are 1.8–8.7 KB and pass the on-chain SVG safety rules of Sinopia (`node art/badges/check.mjs`). Season 1 on mainnet
has plain badges; the Alpha Season ones carry a gold α seal. The Alpha Pioneer card went through the same path and is
minted on mainnet: one card, the same for every Alpha Season wallet, a transferable GRC721 collection on Sinopia.

![A Diamond badge card from the Alpha Season with the gold alpha seal](docs/img/badge-alpha.jpg)

## Your first Collect in 90 seconds

Steps 1 and 2 set up a wallet once. From step 3, the first on-chain Collect takes about a minute and a half:

1. Install [Adena](https://adena.app), create a wallet and keep it on Gno.land mainnet (`gnoland-1`).
2. Hold a little GNOT: `Join` takes about 0.6 GNOT (mostly a storage deposit) and each Collect a small fee.
3. Open <https://coblyn.xyz>, press **Guest ▾ → Play on Gno.land → Connect Adena** and sign `Join`.
4. Buy a card in the Market, press **Collect** and sign. The realm replays your move; your score, place and badge
   show in the profile, on the [season page](https://gno.land/r/nym-coblyn000/coblyn/miner/v2) and in the [tavern](https://gno.land/r/nym-coblyn000/coblyn/tavern).
5. Check it yourself: `node tools/verify-player.mjs --network mainnet <your address>`.

The Onyx test site stays at <https://testnet.coblyn.xyz>, with free test GNOT from <https://faucet.gno.land>.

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
| 11 Dec 2026 | **Gno.land mainnet:** package, season realm and Tavern under `nym-coblyn000` (blocks 2214129–2214141) |
| 15 Dec 2026 | Alpha Season closed on Onyx (`Halt`, block 1875095); **Alpha Pioneer NFT minted and sent on mainnet** (block 2303985); admin handed to a dedicated key (block 2304203); **Season 1 live on mainnet** at 16:00 UTC |
| 16 Dec 2026 | Live farm monitor in every room; share posts name `@_gnoland` and carry the coblyn.xyz card |
| 17 Dec 2026 | [Verify a player](https://coblyn.xyz/verify/) in the browser, no wallet; CI on gno v1.9.0, the version mainnet runs; light switch and the whiteboard farm log |

## Roadmap

**Where Coblyn is going.** Season 1 is the first of many. Over the next six months Coblyn grows into a season game
with far more cards, a farm each player makes their own, items that live on chain and change hands between players,
its own token, and payments in more than one token once IBC reaches Gno.land. One rule holds through all of it: **score and rank
cannot be bought.**

| 2027 | Game | On chain and across chains | Community |
|---|---|---|---|
| **January** | Season 1 ends 12 Jan 16:00 UTC; **Season 2 opens the next day**, then a new season every 28 days. A new card series with every halving | Season badges minted as NFTs through [Sinopia](https://gno.land/r/nym-sinopia000/sinopia/gallery:c/2), readable by any realm | Season 1 recap with real numbers; a Discord or Telegram home for players |
| **February** | **drand-seeded days:** daily events and prices come from drand rounds verified on chain; the realm records each round it uses and [/verify](https://coblyn.xyz/verify/) reads it. Daily and weekly goals that complete with a Collect; share cards that open the player's verification | Randomness from Sinopia's drand provider (written and tested, not yet on mainnet); `HasBadge(addr, season, tier)` read API for other realms; multisig admin | Two updates a month: patch notes and how the chain replays a farm |
| **March** | **One-click Collect** with a delegate key (realm v3 through `SetSuccessor`): the player calls `Delegate(addr, expiry)`, the delegate can only call `CollectFor(player, log)`, and the player funds its gas. Crews and a new facility. Customization: card paint, stickers and RGB themes, room and rig cosmetics, outfits for the gnome crew | Cosmetic items and special-edition card skins for sale on chain in GNOT; anti-bot rules; **the Coblyn token design** published (supply, how players earn it in seasons, what it buys) and tested on the Onyx testnet | Month-3 check against the targets below |
| **April** | Rare, special-edition and season cards. Mobile polish; a guest farm moves on chain in fewer steps; login from Telegram if the wallet side allows it | **Player market:** items become GRC721 tokens that players sell and trade with each other, with a small share of every sale to the creator and the game. **Coblyn token** (GRC20) on Gno.land mainnet: earned in seasons, spent in the market, and tradable in a GnoSwap pool | AMAs in the Gno.land and AtomOne communities |
| **May** | Community tournaments; badge perks and events in other realms; a simple mode played from gnoweb, with actions on the realm's own page | **Cross-chain payments**, when IBC goes live on Gno.land mainnet: ATONE and PHOTON from AtomOne for season entry, cosmetics and items | Cosmos gaming communities and streamers |
| **June** | A ranking across seasons; an on-chain "year in review" page | More chains after AtomOne: USDC and ETH from Ethereum over IBC v2 (`gno-eth-ibc`); more realms built on Coblyn's results | Month-6 check |

**Fair by design.** Cards that add hashrate come from play, bought with in-game cash, as they are today. What GNOT,
the Coblyn token and other tokens buy is cosmetic, or a special edition with the same stats as its in-game card. The realm replays
every move whatever a wallet owns, so every score stays a result the chain computed. drand-seeded days close the
open point the realm source names ([`miner.gno`](realms/r/miner/v2/miner.gno), "Bot play is an open point for
mainnet"): no one, script or player, can plan a day before its round is out. A delegate key never touches the
ranking: its moves are replayed like any other, and it cannot move funds.

**Sponsored seasons.** Seasons with token prizes, and tournaments with prizes, run when a sponsor outside the team
funds them.

**Targets.** A tagged release every month and two player-facing updates a month.

| | Month 3 (March) | Month 6 (June) |
|---|---|---|
| Unique player addresses on mainnet | 50 | 100 |
| Game transactions | 500 | 1,500 |
| Monthly active addresses | 20 | 50 |

### Who runs it

Coblyn is built by [Hazen Network Solutions](https://hazennetworksolutions.com), a validator on Gno.land mainnet and
AtomOne mainnet.

- The game and the browser verifier read the chain through Hazen's own Gno.land mainnet RPC first
  (`gnoland-mainnet-rpc.hazennetworksolutions.com`), with Gno's public node as the fallback
  ([`web/miner/chain.js`](web/miner/chain.js), [`web/miner/verify/verify.js`](web/miner/verify/verify.js)). Hazen also
  runs a Gno.land mainnet indexer.
- [Hazen Explorer](https://explorer.hazennetworksolutions.com/gnoland-mainnet/realms/) lists every Gno.land realm and
  package and searches them by name.
- Planned: a relayer for the Gno.land ↔ AtomOne path once IBC goes live, the same path Coblyn's ATONE and PHOTON
  payments will use.

## Repository

| Path | What |
|---|---|
| `web/miner/` | The game: `economy.js` (rules), `scene.js` / `models.js` / `gnome.js` / `screen.js` (3D, farm monitor), `app.js`, `chain.js` |
| `web/miner/verify/` | The no-wallet player verifier page; `verify-core.js` is the replay core it shares with `tools/verify-player.mjs` |
| `realms/p/miner/v2`, `realms/r/miner/v2` | Gno package and realm, unit and gas tests |
| `realms/r/tavern` | Example realm built on the season results |
| `tools/` | Simulation, golden vectors, player verifier, site build, Gno test runner |
| `art/`, `docs/` | Badge generator, brand kit, [design notes](docs/design.md), README images |

## Credits and license

[three.js](https://threejs.org) r170 (MIT, vendored in `web/miner/vendor/three/` with its [`LICENSE`](web/miner/vendor/three/LICENSE)),
[Barlow](https://fonts.google.com/specimen/Barlow), [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) and
[Caveat](https://fonts.google.com/specimen/Caveat) (SIL OFL 1.1), [Adena](https://adena.app) and [Gno](https://github.com/gnolang/gno) v1.9.0 (not bundled).

Source code: [Apache License 2.0](LICENSE), see [`NOTICE`](NOTICE). The Coblyn name and logo and the image files in
`art/brand/`, `web/miner/assets/`, `docs/img/` and `art/badges/out/` are all rights reserved by Hazen Network
Solutions; the code that generates the scenes, gnomes and badges is part of the Apache-2.0 source.

---

Built on [gno.land](https://gno.land) by [Hazen Network Solutions](https://hazennetworksolutions.com/), a validator on Gno.land and AtomOne mainnet.
