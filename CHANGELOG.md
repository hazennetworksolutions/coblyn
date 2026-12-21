# Changelog

Every release of the site, with the date its tag was made. The git history of this repository starts at 0.6.60 (it was
squashed into one commit before the repository went public); the dates below come from the release tags kept in the
full history. The chain keeps its own dated record, independent of git; every hash below can be looked up on the indexer or
any RPC of its network (`tx` by hash). The first table is the Onyx testnet, where the Alpha Season ran, with the deployer
`g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06` as the signer; the second is Gno.land mainnet:

| Date | On-chain milestone (Onyx testnet) | Block · transaction hash |
|---|---|---|
| 19 Nov 2026 | First economy package and realm v1 uploaded, under an earlier working title | 1250992 · `MSRbWHhT0CUZJwSYmivUdEyDoRcYYfWafwJ0ORNulmQ=`<br>1251011 · `n2Biq1OKqJdB3EBrqxgP9yYlYws+CDvXqkArG8NTpRU=` |
| 23 Nov 2026 | Economy package and realm v1 uploaded under the Coblyn name, with a rehearsal realm | 1350484 · `cjm5Gmutj3bUm6bazE22rkFc41NkguYbQO2Um9Qq+jc=`<br>1350514 · `0BdMJcBI7omF90M3JhaGsdBaLRuhXIlHfJpYUaboh/g=` |
| 25 Nov 2026 | Economy package and realm v2 uploaded, with the security review fixes (0.6.38), and the rehearsal realm v2 | 1399270 · `0nn0DMCaOSptUuDAUPjRC5/91wJSbI5FnqIc68zcHmw=`<br>1399274 · `0LMLFza/91YmaE/6TijMtEIXmV9BfhW9arRxCYB11cY=`<br>1399276 · `aFfuMoNBLe2sCc1nonUfZofIQp6/m8+SV/0awCMH9Zw=` |
| 27 Nov 2026 | Rehearsal season started on the rehearsal realm v2 (`Start`): Join and Collect tested with a real wallet | 1449937 · `QKLSEwuoHpXtSoCxafWXVgaaWZ3qDAt0mJE3rWvBZww=` |
| 1 Dec 2026 | `Start` of the Alpha Season scheduled on the main realm, for 3 Dec 15:00 UTC | 1549860 · `2/cAyhj8O2y2z6I64GsfLZ2noTCE9R69bSyUo3mdbUw=` |
| 3 Dec 2026 | The Alpha Season opens on the main realm at 15:00 UTC, as scheduled by the `Start` above | (no transaction: the season clock) |
| 8 Dec 2026 | Example realm Coblyn Tavern (`r/…/coblyn/tavern`), built on the season results | 1717125 · `Ofk3WuHaW7P9WR05SFpJd4MEv4msR7JTp/VbTW2m4HU=` |
| 15 Dec 2026 | The Alpha Season closes at 10:00 UTC (`Halt`) | 1875095 · `2cuyvYce3WJ5xW9exVZrD3gY0Tg2vioPOMiai/+GstY=` |

| Date | On-chain milestone (Gno.land mainnet, `gnoland-1`) | Block · transaction hash |
|---|---|---|
| 11 Dec 2026 | The name `nym-coblyn000` registered for the mainnet namespace | 2214060 · `IlH+OgnGHW9NPm3rGyZ6C02nU6XFB4wzgluO8Pkl7P4=` |
| 11 Dec 2026 | Economy package, season realm and Coblyn Tavern uploaded | 2214129 · `L3RG8IfO49CuYYXts5OeNLqx4DoS6z3xPipZNy8reQE=`<br>2214137 · `OT5NiyhsX2LHuSKiQmQa+gq6+R/rgvKYyFXaWvWqc2M=`<br>2214141 · `9M2zneyJyW7yZhTJ+5qD/UW2/GQAoNrAbmQb/v00+0o=` |
| 15 Dec 2026 | `Start` of Season 1, for 15 Dec 16:00 UTC | 2301172 · `+A/D1E0C5lbC5NHcB+Um22gbDFFzZaiZNh9C73MlKt8=` |
| 15 Dec 2026 | The Alpha Pioneer NFT minted (Sinopia collection 2) and sent to every Alpha Season wallet | 2303985 · `mR2b35fNIobKKkSEy1bSjNuj0zI9ijBCUb3bZaLIn2E=`<br>2304003 · `becpsLsUQ0Trpy6SzylFVRVDa5SfbBXdIKFam6uJ9iI=` (last transfer) |
| 15 Dec 2026 | The admin role handed to a dedicated key (`ProposeAdmin`, `AcceptAdmin`) | 2304200 · `sFlnP4V3d9cRuqdrBhnNlbG5qwxY5cehf+FSriwfAaY=`<br>2304203 · `DqtwSgg7mMx7TR0kvROHlVEeGkSi030cKLv+kxPE2fI=` |
| 15 Dec 2026 | Season 1 opens at 16:00 UTC, as scheduled by the `Start` above | (no transaction: the season clock) |
| live | The version the site is running | <https://coblyn.xyz/VERSION> |

Two dates split the list: the Gnome Tavern hackathon opened on **23 Nov 2026**, and this repository became public on
GitHub on **2 Dec 2026**, the day before the Alpha Season opened.

## After the repository went public (2 Dec 2026 →)

### Docs — 19 Dec 2026 (README only, no site release)

- README roadmap: the Coblyn token. Its design (supply, how players earn it, what it buys) is published and tested on
  the Onyx testnet in March; in April it launches on Gno.land mainnet as a GRC20 token with the player market and a
  GnoSwap pool. Like GNOT, it buys cosmetics and items, never hashrate or rank.

### Docs — 17 Dec 2026 (README only, no site release)

- README: a month-by-month roadmap for January–June 2027 (seasons, cards, customization, on-chain items and a player
  market, cross-chain payments once IBC is live on Gno.land, tournaments, the fair-play rule that score cannot be
  bought, monthly targets), a "Who runs it" section on Hazen's validator and RPC, and Wanderhat's Coblyn stop under
  Build on it. Linked from the top of the README and the judges' table.
- README roadmap: drand-seeded days in February (against day-one bot planning, the open point in the realm source)
  and one-click Collect with a Collect-only delegate key in March (realm v3).

### 0.6.93 — 21 Dec 2026

#### Changed
- Warehouse: the overhead busway (the grey duct along the back wall and its three drops to the racks) is gone. It
  crossed the farm monitor. The steel column in the middle of the floor, in front of the racks, is gone too. The trophy shelf with the old friends' photo now hangs above the rack tops, a little
  larger, and the gnome emblem moved up above it. Visual only.

#### Fixed
- Card shrouds: on the Core and Pro models of the Volt, Storm and Quasar series the chamfered corners grew into the
  fan holes, and the shroud face was drawn with dark panels across the fans. The chamfers now stop 3 mm short of the
  holes. `props.js` now loads the same `models.js` as the scene, so the browser loads it once. Visual only.

### 0.6.92 — 19 Dec 2026

#### Added
- Container Farm: the laptop on the crate by the end wall is now open and shows the live farm monitor, like the
  screens in the other rooms. It reuses the shared monitor texture and adds no light. Visual only.

### 0.6.91 — 18 Dec 2026

#### Changed
- Max cards get a new pump: a larger cap in a hexagonal metal housing, mirrored rings that fall away into depth, a
  light that runs around the outer ring, thin impeller blades and a dark hub. Light lines run from the pump to the
  card's front end and along the bottom edge, in the series colour (a flowing rainbow on RGB cards, dark when the card
  is off). Drawn into existing meshes, so the scene has no extra draw calls. Visual only.

### 0.6.90 — 18 Dec 2026

#### Changed
- The pump window on Max cards is now a round pump cap: a dark bezel, a glowing outer ring, an inner ring and five
  impeller blades that spin while the card runs. RGB cards run a rainbow around the ring; other Max cards glow in their
  series colour; a switched-off card stays dark. Visual only.

### 0.6.89 — 17 Dec 2026

#### Fixed
- The sticky note on the garage whiteboard no longer cuts off its text: the next badge, its threshold and what is left
  are three lines, and each line shrinks to the note's width when a long value needs it ("Next: Sapphire",
  "1,234,567 to go"). The "← today" label and the note at the bottom of the board fit the same way. Visual only.

### 0.6.88 — 17 Dec 2026

#### Added
- `tools/visual-only.mjs`, run in CI: it checks that the light switch and the whiteboard log never touch the farm, the
  move log, the save or anything the chain replays (no `act`, `save`, farm-state write or economy call; their own
  storage keys). In a browser test, switching the lights off and on left the farm state and the saved game
  byte-identical on desktop and phone, in the guest game and the jury demo.

#### Changed
- The light preference and the day log moved to the `coblyn:` key prefix (`coblyn:lights`, `coblyn:daylog`); values
  saved by 0.6.87 are still read.
- Phones get fewer night glows (one at the rigs, one screen, the tree) so the dark room costs no more than three extra
  lights.
- README: the light switch and whiteboard log, a 17 Dec timeline row (Verify a player, CI on gno v1.9.0, the light
  switch), mainnet gas from the first players, the verifier's current result, the Caveat font in the credits.
- Design notes: a section on mainnet Season 1 and the features since; stale lines fixed (the CI gno version, the
  mainnet namespace and indexer, the faucet on Onyx only, the early close of the Alpha Season, the removed test
  switch, the certificate date).

### 0.6.87 — 17 Dec 2026

#### Added
- A light switch (💡) next to the View button. With the room lights off, only what shines stays lit: the cards' RGB,
  the rig LEDs, the screens, the string lights and the winter tree, with a soft glow in front of the rigs and the
  screens; daylight through the windows and doors turns to night. The choice is remembered in the browser.
- The garage whiteboard is now the farm's log in marker: one line per season day (rigs, cards, hashrate, an arrow
  up or down against the day before), a hand-drawn hashrate line, a sticky note with the next badge and how far it
  is, and a note at the bottom that follows the farm (rigs stopped, a halving close, or the door vent). The days
  are kept in the browser for the current season. Three markers and an eraser sit in the tray.

### 0.6.86 — 17 Dec 2026

#### Changed
- The garage laptop and its cool box moved onto the mat next to the winter tree, 15 % larger, its screen to the room.
  It stays clear of the rack's end post, of the spot where the gnome picks up the parcels and of the gnome's lane;
  the mat reaches the tree.

### 0.6.85 — 17 Dec 2026

#### Changed
- CI runs the Gno tests and the mutation testing against gno v1.9.0 (tag commit fc88fda), the version Gno.land
  mainnet runs since 15 Dec 2026. Every test passes with the logic and every expected output unchanged, and 35/35
  mutants are still killed. Only the gas of the realm's nine gas-checked filetests moved, by at most 0.003 %
  (z1 Start −544, z2 Join −21, z3 500 actions +532, z5 +21,546, z6 +22,099, z7 +22,099, z8 +22,119, z9 base +439,
  z9 cut +459); storage is unchanged. The realm and package sources are untouched (the deployed code stays as it is).
  The README and the design notes name v1.9.0.

### 0.6.84 — 17 Dec 2026

#### Fixed
- The presents under the winter tree cut into its lowest branches: they now stand just outside them, on the front and
  on the side away from the rigs, each turned to the trunk and tied with a ribbon.

### 0.6.83 — 17 Dec 2026

#### Fixed
- The garage drum fan's front wires stuck out past its ring: each wire is now as long as the ring is wide at its
  height.

### 0.6.82 — 17 Dec 2026

#### Added
- An "old friends" photo on the trophy shelf: two of the crew side by side, shot with the game's own gnome models and
  printed as an old photo (sepia, a white border, a handwritten caption). The shelf now stands in every room from
  the start, with the photo; trophies join it as they are earned.

#### Changed
- The garage's duct fan shows its open end: a dark throat, a spinning impeller and a wire guard.
- The garage laptop has a keyboard deck (keys with a faint backlight, a trackpad) and a hinge, and it moved to the
  front left of the room, its screen (the live farm monitor) to the camera.

### 0.6.81 — 17 Dec 2026

#### Added
- **Verify a player** at <https://coblyn.xyz/verify/>, no wallet needed. Pick a player (an example is filled in, the
  players with a farm load from the indexer on request) and press Replay: the browser reads their Join and Collect
  transactions, reads each block's time, replays every logged move with the game's own economy code and compares
  every value with the realm's `State`, `PlayerSeason` and Join/Collect events, then shows MATCH with the number of
  values, or each value that differs. Season 1 on mainnet and the Alpha Season on Onyx. The chain is read only when
  a button is pressed. "Run the query yourself" gives the CLI command, the raw `vm/qeval` query and the realm pages.
- Links to it: under the side panel ("No wallet? Check the chain's replay in 30 seconds"), in the jury demo bar and
  at the top of the README. The sitemap lists it.

#### Changed
- The replay and the comparison moved from `tools/verify-player.mjs` to `web/miner/verify-core.js`, shared by the
  CLI and the page; the CLI's output and self-test are unchanged. Block times can be read from a list of RPC nodes
  (ours first, Gno's public node as the fallback).

### 0.6.80 — 16 Dec 2026

#### Changed
- A clearer share text, the hook first: "My Warehouse in Coblyn runs 46 GPUs ⛏️ Season 1 score: 600,004 · Bronze
  badge. Can you beat it? Browser mining game on @_gnoland". The number is named as the season score (it read
  "600,004 mined", with no unit), and a linked player's place is shown without the number of players.

### 0.6.79 — 16 Dec 2026

#### Fixed
- Shared farms on X now get the Coblyn card. The share text said "on Gno.land", which X turns into a link and can
  build the post's card from (a player's post showed the gno.land card). It now names the account, "on @_gnoland",
  which is no link, so coblyn.xyz is the only link and gives the card. It also reads "in Season 1" (it said
  "in the Season 1"); the Onyx test site keeps "in the Alpha Season".

### 0.6.78 — 16 Dec 2026

#### Changed
- Links across the repository point at mainnet: the design notes say that coblyn.xyz plays Season 1 on Gno.land
  mainnet since 15 Dec and that "View on chain" opens the realm page of the network the game plays; the sitemap date
  is today. The demo video link is the mainnet cut everywhere (https://www.youtube.com/watch?v=tziMZ7S19T8). Onyx
  links stay where they describe the Alpha Season or configure the Onyx test site.

### 0.6.77 — 16 Dec 2026

#### Changed
- README for Gno.land mainnet: Season 1 first, with its realm, the mainnet deployment table, the admin handover and
  the Alpha Pioneer NFT; the Onyx deployment and the Alpha Season stay as their own table. The player check, the
  Tavern links and the first-Collect steps point at mainnet; the demo video link is the mainnet cut.
- The on-chain record at the top of this file has a mainnet table next to the Onyx one.

### 0.6.76 — 16 Dec 2026

#### Added
- A live farm monitor (`web/miner/screen.js`). The screens in the rooms now show the player's own farm, redrawn
  every second: hashrate with its last minutes as a line, BLK per hour, every rig with its cards (mining, idle or
  empty), wallet, pool, the next halving, the season day and the network. A status line shows the chain side: a
  guest farm, a linked farm in sync, or the number of actions waiting for Collect. The desk monitors, laptops and
  the wall screens of the Warehouse and the Data Center show the same live screen.
- The bedroom monitor is interactive. Hovering it brightens the screen; a click brings the camera to it, and a
  second click opens the chain section of the Facility tab. View, or a double click elsewhere, goes back.

#### Changed
- The bedroom monitor is a slim, wide screen on an aluminium stand, with a soft amber backlight on the wall.

### 0.6.75 — 15 Dec 2026

#### Fixed
- On mainnet, the colour share card's stats strip read "SEASON ALPHA" for Season 1. It now reads "SEASON 1"; the
  testnet Alpha Season cards still read ALPHA. The strip now follows the same Alpha switch as the rest of the card.

### 0.6.74 — 15 Dec 2026

#### Added
- The "While you were away" dialog has a **Later** button next to Collect. A player can keep the pool and collect
  several sessions in one go from the top bar; the dialog says so.

### 0.6.73 — 15 Dec 2026

#### Fixed
- "Play Season 1 on mainnet" and the coblyn.xyz link in the closing banner open `https://coblyn.xyz/?s=1`. Until
  today coblyn.xyz answered with a permanent redirect to the testnet, and a browser that had followed it kept
  sending players back to testnet.coblyn.xyz.

### 0.6.72 — 15 Dec 2026

#### Changed
- The Alpha Pioneer NFT is minted. On Gno.land mainnet it is Sinopia collection 2, `Coblyn Alpha Pioneer`: 7 tokens,
  transferable, 5% royalty, each sent to the wallet that played the Alpha Season. Mint
  `mR2b35fNIobKKkSEy1bSjNuj0zI9ijBCUb3bZaLIn2E=`, the last transfer `becpsLsUQ0Trpy6SzylFVRVDa5SfbBXdIKFam6uJ9iI=`.
  The closing banner on testnet.coblyn.xyz now says so and links to the collection on gnoweb.

### 0.6.71 — 15 Dec 2026

#### Added
- A big countdown on the stage until mainnet Season 1 opens, read from the realm (`Season().start`), with the time
  in UTC and in the player's own time. At zero the game asks the realm again and the live season takes over
  without a reload.

#### Changed
- coblyn.xyz serves the game on Gno.land mainnet, and testnet.coblyn.xyz stays the Onyx test site. Both serve the
  same release (`deploy/site/nginx/coblyn.vhost`). www.coblyn.xyz and the old address redirect to coblyn.xyz.
- Mainnet reads go to our own mainnet RPC first, with Gno's public RPC as the fallback when ours does not answer.
  The CSP allows both.
- Mainnet Season 1 is plain "Season 1". The Alpha name and the gold alpha belong to the Onyx Alpha Season only, on
  badges and share cards too (`setAlphaSeason`).
- On the closed Onyx season, the season box reads "Closed", with no countdown or place. The profile shows no
  place either. The closing banner shows the Alpha Pioneer NFT card itself (`assets/alpha-pioneer.svg`, the same
  file as `art/pioneer`).

### 0.6.70 — 15 Dec 2026

#### Changed
- The Alpha Season on Onyx closed on 15 Dec at 10:00 UTC (`Halt`, block 1875095,
  `2cuyvYce3WJ5xW9exVZrD3gY0Tg2vioPOMiai/+GstY=`). The site now shows the realm's own closing message in a banner
  on the stage: everyone who played the Alpha Season gets the Alpha Pioneer NFT on Gno.land mainnet, with a
  link to Season 1 on coblyn.xyz. The banner can be hidden. The season clock reads "Closed", and a linked farm
  explains the close instead of sending a Collect. The guest farm keeps working.
- coblyn.xyz is the home of the game: canonical, Open Graph, JSON-LD, sitemap, robots.txt and security.txt name
  coblyn.xyz. testnet.coblyn.xyz stays as the Onyx test site.

#### Added
- Mainnet Season 1 is scheduled: `Start` on `gno.land/r/nym-coblyn000/coblyn/miner/v2` opens it on 15 Dec at
  16:00 UTC for 28 days (block 2301172, `+A/D1E0C5lbC5NHcB+Um22gbDFFzZaiZNh9C73MlKt8=`).
- `art/pioneer`: the Alpha Pioneer card. It is one card, the same for every Alpha Season wallet, with no score or
  rank. The SVG is 10 KB and passes Sinopia's on-chain SVG allowlist. It is minted as a GRC721 collection on
  Sinopia. Rehearsal on Onyx: collection 16 of sinopia4, 7 tokens, each sent to its wallet.
- `realms/r/alpha`: a small record realm for the same roll. It has soulbound entries written by the admin and a
  one-way `Seal`, with tests. It is on Onyx (block 1863839, `CrUTPqG/+aPeqGpM4A5t8mcUgdnP9rlxz3tBM3LUT58=`) as the
  record-only alternative to the NFT.

### 0.6.69 — 11 Dec 2026

#### Added
- Gno.land mainnet (`gnoland-1`). The registered name `nym-coblyn000` (block 2214060) holds the mainnet namespace,
  and the economy package, the season realm and the Tavern are on mainnet, waiting for the package approver:

  | Package | Block | Transaction hash |
  |---|---|---|
  | `gno.land/p/nym-coblyn000/coblyn/miner/v2` | 2214129 | `L3RG8IfO49CuYYXts5OeNLqx4DoS6z3xPipZNy8reQE=` |
  | `gno.land/r/nym-coblyn000/coblyn/miner/v2` | 2214137 | `OT5NiyhsX2LHuSKiQmQa+gq6+R/rgvKYyFXaWvWqc2M=` |
  | `gno.land/r/nym-coblyn000/coblyn/tavern` | 2214141 | `9M2zneyJyW7yZhTJ+5qD/UW2/GQAoNrAbmQb/v00+0o=` |

  `tools/mainnet-stage.sh` builds the mainnet copy from `realms/`: the same files as on Onyx, with the namespace as
  the only change. On gno v1.8.1 every unit test, rejection file test and Tavern test passes on it; only the gas
  numbers of the gas file tests differ, by the shorter path.
- The game knows both chains: coblyn.xyz will play the mainnet season (from the day the realm is enabled), and
  testnet.coblyn.xyz keeps the Onyx Alpha Season. Mainnet seasons are numbered from Season 1; GNOT for mainnet
  comes from the player's own wallet (no faucet).
- `tools/verify-player.mjs --network mainnet`.

#### Changed
- CSP `connect-src` also allows `rpc.gno.land` and `indexer.gno.land`.

### 0.6.68 — 11 Dec 2026

#### Changed
- Ready for Adena 1.24: the wallet now answers as soon as it shows a transaction's result, and on Onyx it sends
  through its own RPC node. After `Join` the game now waits (up to 30 s) until the farm appears on the node it reads
  from, as it already did after a Collect, instead of reading once and reporting "no farm yet". When the wallet
  reports an error for a Collect that the player did not decline, the game looks for it on chain for a few blocks
  before showing the error.

### 10 Dec 2026 (README only, no site release)

#### Changed
- README checked against the hackathon submission text: the player verifier example is today's run (40 transactions,
  306 values, all bit-exact), 79 releases, the badge image sizes and SVG checks, soulbound badge NFTs through Sinopia
  on the roadmap, and 9–10 Dec in the timeline. Every link answered 200.

### 0.6.67 — 10 Dec 2026

#### Fixed
- 0.6.66 was tagged but not deployed: CI stopped it because the generated `web/miner/badges.js` had been edited
  instead of its source `art/badges/badges.mjs`. The comment change is now made in the source and the file rebuilt;
  0.6.67 ships everything listed under 0.6.66.

### 0.6.66 — 9 Dec 2026

#### Added
- Mutation testing: `tools/mutants.mjs` breaks one replay, limit, season or badge rule at a time in a copy of the Gno
  code and checks that the tests catch it (35 of 35 killed). CI runs it on every push, in its own job.
- Two unit tests the first mutation run asked for, which it showed were missing: a card id range one below its start
  (`5-4`) and an rgb flag of 2 in a rig swap must abort the Collect. 107 unit tests now.
- Six file tests of what the chain rejects (`realms/r/miner/v2/zr_*_filetest.gno`): another realm editing a badge
  threshold (refused by the VM), a realm calling `Collect`, one player's log against another player's farm, a move
  dated in the future, a log over 500 moves, and lines that are skipped and reported. New files only: the deployed
  package and realm are unchanged.
- README: "What the realm guarantees" with the admin role in full and what comes next for the realm, "What the chain
  rejects", and mutation testing at the top of "What has been checked".

#### Changed
- Jury demo on phones: the demo bar opens folded to one line at the bottom left, so the scene stays in view;
  "Controls" opens it and "Hide" folds it again.
- README: the golden vectors are described as measured (12,513 numbers, 91.3% bit for bit, the rest within 1.1e-14)
  instead of "bit-identical".
- `docs/design.md`: an errata note for two comments in the deployed realm v2 that still describe the v1 rank badges.

#### Fixed
- Share cards of an on-chain Sapphire or Diamond badge no longer print a "TOP 2%" rank line: since realm v2 every
  badge is a fixed threshold.

### 0.6.65 — 8 Dec 2026

#### Changed
- A new guest farm now joins the season that is running on chain, as `Join` does: the same season start, so the
  season clock, the day, the halvings and the newcomer boost match the Alpha Season (before, a guest played a
  28-day season of its own that started on the first visit). Only a farm from the last hour with no action yet is
  moved; guest farms already in play finish their own season, so nothing a guest did is lost.

### 8 Dec 2026 (repository and chain, no site release)

#### Added
- Coblyn Tavern (`realms/r/tavern`), an example realm built on Coblyn, live on Onyx. It imports the season realm,
  reads `PlayerSeason` and gives every badge a tavern title; badge holders sign its wall with `Sign`. It writes nothing
  to Coblyn and keeps no copy of its data. CI lints and tests it with the other Gno packages.
- 59 new Gno tests (46 → 105 unit tests, plus the 11 gas file tests): every replay skip rule at its exact edge,
  `MaxAhead` clamping, the log limits at one under and one over, all-or-nothing aborts, rollover, seeded random logs
  checked against the package, codec round trips, settle and claim properties, and ladder counters. New files only:
  the deployed package and realm are unchanged.
- README: a "For judges" table with the evidence for each criterion, a short "Why Gno", a "What has been checked"
  list, the Tavern under "Build on it" and a step-by-step first Collect.

### 0.6.64 — 6 Dec 2026

#### Changed
- Graphics: High no longer uses GTAO (ambient occlusion). Its noisy, denoised shading blurred the thin rig frames and
  card edges, so High looked softer than Medium. High is now Medium at a higher resolution (pixel ratio 1.5) with the
  window lights, sharp and faster.

### 0.6.63 — 5 Dec 2026

#### Fixed
- The page loads `app.js?v=21`, so browsers fetch the 0.6.62 fix at once instead of after their cached copy expires.

### 0.6.62 — 5 Dec 2026

#### Fixed
- After a Collect the game now waits until the realm shows that Collect before loading the farm from chain. The
  RPC the game reads can be a block behind the wallet's node; reading too early brought back the farm as it was
  before the Collect, so a rig swap that the realm had applied looked undone, and actions made on that view were
  skipped by the next Collect. While it waits the button reads "Confirming…".

### 4 Dec 2026 (README only, no site release)

#### Added
- README: link to the demo video (<https://youtu.be/2sM2kTatRbQ>, 2 min) under the logo.

## During the hackathon, before the repository went public (23 Nov – 2 Dec 2026)

Made while the repository was private; its git history starts at 0.6.60.

### 0.6.61 — 2 Dec 2026

#### Added
- `CHANGELOG.md`: every release since 14 Nov with its tag date, and the on-chain milestones dated by their Onyx
  blocks, which do not depend on git. The README's At a glance table and What's new section link to it.

#### Changed
- Later the same day, without a new site release: the README gained a dated development timeline, a sharper hero GIF
  (880 px, 12 fps, fixed camera, recorded frame by frame from the game's own scene), a picture of the six rooms and an
  Alpha badge card drawn by the game's badge code.

### 0.6.60 — 2 Dec 2026

#### Added
- `tools/verify-player.mjs`: anyone can check a player's season. It reads the player's `Join` and `Collect`
  transactions from the Onyx tx indexer, decodes each move log the way the realm's `parseLog` does (500 lines,
  20,000 bytes, 2,000 card ids, `MaxAhead` 2 min, 72 h backdate window), replays it with `web/miner/economy.js` at
  block time and compares the result with the realm's `State`, `PlayerSeason` and the `applied` / `skipped` counts of
  every `Collect` event. Floats must agree within 1e-9 relative.
- The verifier is read-only (it never signs or sends), needs Node 20+ and no packages, and exits 1 with a
  field-by-field diff on any mismatch. On the rehearsal realm's player it reported 60 compared values, all bit-exact.
- `--self-test` replays a recorded vector offline and checks that a tampered log is caught; CI runs it on every push.

#### Changed
- The crew are gnomes in every text: the How to play tour, the page descriptions, the design notes, the brand kit and
  the share image ("Gnome crews. GPU rigs.", served as `og.jpg?v=4`).
- README rewritten for the jury: the coblynau mine-gnome folklore, video and jury demo links at the top, a measured gas
  table with the file test behind each line, a "Can you cheat?" section, a "Verify a player yourself" section, and the
  badge step in the architecture diagram. The finished domain move left the roadmap.

#### Fixed
- CI: the verifier step name no longer breaks the workflow file.

### 0.6.59 — 2 Dec 2026

#### Added
- Jury demo mode: `?demo` opens a full Arctic Hall farm with a DEMO bar; `?demo=0` … `?demo=5` opens a full farm in
  any of the six rooms.
- The DEMO bar has a button for every room, a jump to eight seconds before the next halving or before the season end
  (the game's own halving and season-end dialogs then play out), and a ×600 time switch.
- Like the developer `#demo`, it never saves, the wallet stays off, and nothing is read from or sent to the realm.

### 0.6.58 — 1 Dec 2026

#### Added
- Security contact per RFC 9116: `security.txt` with security@coblyn.xyz (expires 2027-11-30), served at
  `/.well-known/security.txt` as `text/plain`. The release payload may not hold hidden folders, so the file ships as
  `/security.txt` and the web server maps it.
- A contact address in the footer (hello@coblyn.xyz).

### 0.6.57 — 1 Dec 2026

#### Changed
- Faster first load. Lighthouse mobile score 51–55 → 63–66.
- three.js is vendored as its minified build (the same r170 code): 342 KB → 171 KB gzipped.
- `modulepreload` for the deep and large modules, so the import chain downloads in parallel; the site build fails if a
  preload does not exist or does not match an import exactly.
- Preconnect to the font host.
- The Hazen logo is never drawn larger than 256 px, so a 256 px copy ships instead (94 KB → 38 KB).

### 0.6.56 — 1 Dec 2026

#### Changed
- Before the Alpha Season opens, the season clock counts down to it, with the date and a small button that unfolds
  the note; the Facility tab no longer repeats it.

### 0.6.55 — 1 Dec 2026

#### Changed
- The game moves to its own domain: testnet.coblyn.xyz serves the game, coblyn.xyz and www redirect to it, and the
  previous address answers with a plain 301 that keeps the path and query. Canonical link, share links and the
  post-release checks follow the new host.
- Browser storage belongs to an address, so guest farms and unsent moves saved on the old address do not carry over;
  on-chain farms reload from the realm.

#### Added
- Search basics: `robots.txt` with the sitemap, `sitemap.xml`, JSON-LD (WebSite, Organization, VideoGame),
  `og:image:alt`, and `noindex` on the 404 page.

### 0.6.54 — 1 Dec 2026

#### Added
- Alpha Season scheduled on the main realm
  `gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2`: `Start` at block 1549860 (8,085,749 gas) opens
  season 1 on 3 Dec 2026 15:00 UTC; it runs to 31 Dec 2026 15:00 UTC.
- Every season-1 badge carries a gold alpha seal in the upper left of the emblem, mirroring the winter seal; share
  cards add an ALPHA pill. Badge plates stay under 9.2 KB with both seals. Only season 1 gets the seal.

#### Changed
- The `?realm=test` switch is removed: the site plays the main realm only. The rehearsal realm stays deployed but the
  site no longer opens it; a local `?chain=local` rehearsal and `#debug` remain for development.
- The README lists the Alpha Season dates and the main realm first.

### 0.6.53 — 1 Dec 2026

#### Added
- A visible "Built on gno.land" link at the bottom of the side panel and on the 404 page; the README credits name it
  too.

#### Changed
- License: Apache-2.0 for the source, with a `NOTICE` file; the Coblyn name, logo and image files stay all rights
  reserved. README credits for three.js, the fonts, Adena and Gno.

### 0.6.52 — 1 Dec 2026

#### Changed
- Release and deploy scripts use the Coblyn name; an interim server configuration and old placeholder pages are
  removed.
- The repository is prepared for publishing: an open-source license and NOTICE file, and the design notes tidied up.
- README for players and judges: how to try the game with and without a wallet, what the realm verifies,
  architecture, measured gas, the security review, tests, limits of what is proven, read functions and events to build
  on, and a roadmap; in-game screenshots.

### 0.6.51 — 1 Dec 2026

#### Fixed
- Top bar: the network line shows only from 1760 px wide and clips inside its own column; at 1600 px it spilled over
  the Collect button.

### 0.6.50 — 29 Nov 2026

#### Changed
- Unlinking the wallet keeps the moves made since the last Collect, with their farm, in the browser. Linking the same
  wallet again brings them back for the next Collect, unless the chain moved on in the meantime. The unlink prompt says
  how many moves are waiting.

### 0.6.49 — 29 Nov 2026

#### Changed
- Wall clocks show 10:10 on a sharper face with minute ticks and a red second hand.

### 0.6.48 — 27 Nov 2026

#### Changed
- The top bar is a full-width grid: Collect takes the free space (up to 600 px from 1760 px wide), the network line
  shows on wide screens, and the halving countdown sits under the season clock.
- The wallet button becomes a profile button with a short address. Its panel shows the season score and badge
  progress, place, streak, trophies, achievements, the leaderboard, sharing and the wallet actions.

### 0.6.47 — 27 Nov 2026

#### Added
- Next goal card (`web/miner/goals.js`): one goal with progress, chosen from the farm in a fixed order: rigs stopped
  or about to stop, fill an empty slot (today's offer when cheaper, else the card with the best net earnings per BLK),
  buy a rig, move room, monitoring upgrade, replace idle cards, next badge. Clicking it opens the right tab and makes
  the control pulse.
- Three daily tasks per UTC day, the same for everyone: a Collect task, "mine X BLK today" sized to about 6 hours of
  current net income, and one of buy, offer, overclock or share. A day with all three done extends the streak.
- Eight trophies, for streaks of 3, 7, 14 and 28 days, 10 completed days, and 5, 15 and all achievements. They stand
  on a wall shelf in every room, at a spot found by a free-space and visibility search.
- The shelf is merged by material: all eight trophies add 11 draw calls in the Arctic Hall (251 → 262).

#### Changed
- All of this lives only in the browser and gives no BLK: the realm replays the same economy, so a browser-side reward
  would make Collect fail.
- The top bar becomes one row, with the monitoring bar and Collect next to How to play.

### 0.6.46 — 27 Nov 2026

#### Changed
- How to play becomes an interactive tour (`web/miner/guide.js`): it lights up the real controls, opens the right tab
  and moves the camera.
- In-game pictures of every room and of a rig.
- Live charts drawn from `economy.js`: power price, efficiency, overclock, and the season's halvings with the BLK value.
- The badge ladder with its icons.
- Try-it goals for a first Collect and a first card.

### 0.6.45 — 27 Nov 2026

#### Added
- A How to play button in the top bar opens a 9-step guide (mining and Collect, cards, power, halvings, rooms, badges,
  on-chain play, controls), with numbers read from `economy.js`.

#### Fixed
- Dialog OK actions belong to their own dialog, so a dismissed "While you were away" dialog can no longer fire a
  Collect from a later dialog, and the season-end dialog cannot be dismissed with Escape.

### 0.6.44 — 27 Nov 2026

#### Changed
- Season 1 is shown as the Alpha Season: season clock, panels, dialogs, leaderboard, share text and badge cards.
  Display only: on chain and in saves it stays season 1.

### 0.6.43 — 27 Nov 2026

#### Fixed
- Remind me: when the browser blocks notifications, the dialog explains how to allow them instead of showing a button
  that did nothing; a dismissed prompt is explained too. The side panel shows "Reminder: on" only while notices can
  really show.

### 0.6.42 — 26 Nov 2026

#### Fixed
- Rack middle posts stand in the gaps between rigs instead of every 2.2 m, so none hides a rig's label (the Garage's
  third rig).

### 0.6.41 — 26 Nov 2026

#### Fixed
- Rig label plates sit in front of the rail's groove strip, which crossed the `r/miner/rig-NN` text as a dark line.

### 0.6.40 — 26 Nov 2026

#### Changed
- Softer logo: a rounded condensed wordmark, a round O with a drop-shaped vein stone, a soft rounded beard. PNGs are
  rendered at 3× and downscaled, the share image is saved at JPEG quality 92.
- New favicon, touch icon, share image and title mark on the site (cache tag `v=3`).

### 0.6.39 — 25 Nov 2026

#### Changed
- Every sound is still synthesized in `web/miner/sound.js` (no audio files, strict CSP), now reworked for character
  and cost. Frequently repeated sounds vary a little each time (pitch, coin count, timing); pitches stay in the music's
  key.
- A room move and a new rig get their own sounds; a monitoring upgrade, silent before, plays the buy sound. The card
  install click, once the brightest sound in the game, drops from a 3.7 kHz to a 1.0 kHz spectral centroid.
- Fan hum with room character (lowpass, resonance, motor pitch, stereo width, air movement) at equal loudness: at
  8 cards every room except the Bedroom sits between −33.0 and −33.7 dB(A).
- Music: 24 bars (~85 s) in six 4-bar sections with their own melody density and pad level; it ducks under big effects
  (Collect −1.4 dB, events −3 dB, badge and move −6 dB, halving −9 dB).
- Cheaper audio graph: a WaveShaper soft limiter (0.014% of a core) replaces the compressor (~0.18%), the hum is
  unplugged while silent, the audio context is suspended when Sound and Music are both off, effects use fewer nodes
  (badge 37 → 15), filters run at k-rate and level ramps end.
- Audio-thread cost on an M2: music only 1.23% → 0.82% of a core, sound on with no running cards 0.47% → 0.08%, stress
  test (hum, music, an effect every 0.5 s) 5.1% → 3.9%.

#### Added
- A developer sound lab (`web/dev/sound-lab.html`) that renders the engine offline and compares it with an older copy.

### 0.6.38 — 25 Nov 2026

#### Changed
- Realm v2 after the internal security review of realm v1, which found no critical or high issue (no fund loss, no
  writing another player's farm, authority checks correct) and two weaknesses in the rank badges.
- A medium-severity weakness: clone accounts tying at the top could erase the Sapphire and Diamond badges of every
  player below them. A low-severity one: scripted side accounts could add rank slots. Fixed by making Sapphire (4,200,000) and Diamond (5,200,000)
  fixed thresholds like every other badge, so no other account can take a badge away or create one.
- `eco.RankBadge(v)` is now the threshold badge; `Ladder.Cuts()` only counts results at or above the thresholds.
  `SeasonResult` keeps its fields, with the fixed thresholds as cutoffs. Share cards no longer print a "TOP 2%" line.
- Packages move to `p/…/coblyn/miner/v2` and `r/…/coblyn/miner/v2`, with the rehearsal realm
  `r/…/coblyntest/miner/v2`; the site points at v2 from this release.
- Uploaded to Onyx at blocks 1399270 (package, 85.5M gas), 1399274 (realm, 54.8M) and 1399276 (rehearsal realm,
  54.8M).

#### Added
- A whole Collect log may name at most 2,000 card ids (`MaxLogCardIDs`, ranges expanded); the client warns at 75% and
  refuses above.
- `Decode` caps runs and sizes far above the game (64 rigs, 64 slots, 4,096 cards), so a crafted state string cannot
  make decoding expensive.
- `TestClonesTakeNoBadge` (package) and `TestRankTies` (realm) check that tied clones at the top change nobody else's
  badge; the rank-slot tests became threshold tests and the gas goldens were regenerated on gno v1.8.0.

### 0.6.37 — 24 Nov 2026

#### Added
- Flicker sweep: `web/dev/coplanar.js` finds surfaces in the same plane (within 1.5 mm), facing the same way and
  overlapping, with different materials.

#### Fixed
- The bookshelf back against the skirting board, the logo on the Bedroom monitor, the desk and cart dashboards, the
  breaker panel label and the rack beam ends get millimetres of clearance, so they no longer flicker.

### 0.6.36 — 24 Nov 2026

#### Changed
- Sound off silences only the effects and the fan hum; the music keeps playing under its own switch.

#### Fixed
- Data Center fiber drops, which ended in the air about 5 cm above the rack, land in a rack-top cable tray; the yellow
  is a matte plastic tone that no longer glares.

### 0.6.35 — 24 Nov 2026

#### Changed
- Reminders keep browser notices and the `.ics` calendar file; the Google Calendar link is dropped.

### 0.6.34 — 24 Nov 2026

#### Changed
- Graphics-card boxes in retail proportions (0.35 × 0.085 × 0.2 m) with one 1024² atlas holding four series designs;
  each face has its own UV region, so it stays one material and one merged draw call.
- The fan hum fades in over the first ~8 cards and then stays steady; before, it grew with the farm, and a Data Center
  farm hissed six times louder than the first Bedroom card.

### 0.6.33 — 23 Nov 2026

#### Changed
- The Bedroom monitor shows the realm page in a dark theme at 2× resolution, titled Coblyn, with a softer glow; the
  monitor gets a chin for the logo, which was half behind the screen.

### 0.6.32 — 23 Nov 2026

#### Fixed
- Bedroom window glass sits 5 mm in front of the frame; they were coplanar and flickered when the camera moved.
- CSP allows the public Onyx indexer, which the leaderboard reads.

### 0.6.31 — 23 Nov 2026

#### Added
- 27 achievements in five groups (Start, Facilities, Cards, Season, On chain), checked after every action and shown as
  a grid in the Facility tab (`web/miner/achievements.js`).
- Share my farm (`web/miner/social.js`): a short post with facility, GPU count, season result, badge and place; phones
  open the system share sheet, desktops a new X post.
- Season leaderboard: the realm keeps no per-season player list, so the game reads the `Join` and `Collect` events
  (`player`, `season`, `projection`) from the public Onyx tx indexer, keeps each player's latest projection and ranks
  them; ties share a place. Names come from `r/sys/users`. Top 20 plus the player's own row.
- Monitoring reminders: browser notices 30 minutes before the monitoring window ends and at the end, and a calendar
  event as an `.ics` file.
- All four are client-only: no change to the economy, the save format or the realm. Achievements give no BLK and are
  never sent on chain.

### 0.6.30 — 23 Nov 2026

#### Changed
- High keeps only the window area lights; the ceiling panels' area lights are off, with no visible difference in
  side-by-side 1920×1080 captures.
- Full Arctic Hall (112 cards), High, M2: 38.7–40.6 → 25.0–25.2 ms a frame at pixel ratio 1.5, and 24.3–26.4 →
  16.8–17.9 ms at pixel ratio 1.
- Full Data Center (80 cards), High: 34.9–35.4 → 21.4–22.1 ms at pixel ratio 1.5, and 22.1–22.6 → 13.2–14.2 ms at 1.

### 0.6.29 — 23 Nov 2026

#### Changed
- The shadow map is drawn only when something that casts changes (room build, new rigs or cards, a quality change).
  Moving gnomes, boxes and fan blades cast no shadow; gnomes get a soft contact shadow instead.
- Full Arctic Hall: Medium 9.9–11.7 → 9.2–10.4 ms and 373 → 264 draw calls; High 736 → 518 draw calls.
- The perf tool parks the page's own frame loop while it measures.

### 0.6.28 — 23 Nov 2026

#### Changed
- Arctic Hall redesigned around hydro power and waste heat sold to the town: a plate heat exchanger for the town
  greenhouse, a snowmobile, an outside/inside temperature display, a warm-up corner and frosted window panes.

#### Fixed
- Snow drifts reached through the side wall, a shelf stood inside the pipe run, cones crossed the forklift's forks; the
  winter tree gets its own spot.

### 0.6.27 — 23 Nov 2026

#### Changed
- Data Center redesigned as a colocation hall: perforated cold-aisle floor tiles, a badge-reader door, a fiber raceway
  to the rig rack, an open floor tile with cables, new cabinets in stretch wrap.

#### Fixed
- The figurine and the winter tree spot no longer overlap other props.

### 0.6.26 — 23 Nov 2026

#### Changed
- Warehouse redesigned: switchgear with a busway and drop cables to the rack, a roll-up loading door, a ceiling fan,
  a packing table and a vending machine.

#### Fixed
- The forklift stood inside the pallet stack and the winter tree reached through the back wall.

### 0.6.25 — 23 Nov 2026

#### Changed
- Container Farm redesigned: the red door-end frame with an owner code, a security camera, a 4G router, intake dust
  filters and a dehumidifier.
- The early placement puzzle and a grey-box prototype, both superseded by the mining game, are removed; three.js
  becomes a root dev dependency; new README.

#### Fixed
- The winter tree stood half outside the container, the toolbox sat inside a crate, the breaker panel and the cable
  tray crossed, the emblem was hidden in a louvre.

### 0.6.24 — 23 Nov 2026

#### Changed
- Browser storage keys move under `coblyn:`; `storage.js` moves old saves once. Docs and tooling drop the earlier
  working title.

### 0.6.23 — 23 Nov 2026

#### Changed
- Garage redesigned: a duct fan with a foil duct to a vent in the door, the door left ajar, a breaker sub-panel, a card
  repair spot, a camp chair, a shop vacuum and a farm-log whiteboard.
- All docs, comments and tool output in English; design notes moved to `docs/`.

#### Fixed
- The winter tree stood inside the workbench; in every room the winter string lights hung through the rack posts and
  now hang in front of them.

### 0.6.22 — 23 Nov 2026

#### Changed
- Bedroom redesigned as a first rig builder's room: a half-built second rig, parts on the bed, a cork board with the
  plan, a power meter, a window box fan, a router and a hoodie; a wider default view. Cost on Low 1.9 → 2.3 ms.
- Medium also leaves out the area lights: Arctic Hall at Medium 46.4 → 15.7 ms a frame.

#### Fixed
- Overlapping props; rig feet sank 1 cm into every shelf, fixed in all rooms.

### 0.6.21 — 23 Nov 2026

#### Changed
- Low graphics leaves out the area lights. They are computed per pixel for every light and caused the stutter in the
  later rooms, while adding 2–4% of the brightness. Low frame: Data Center 11.5 → 3.8 ms, Arctic Hall 14.2 → 4.1 ms.
- Measured and ruled out as the cause: draw calls (~1.2 ms of CPU in the Data Center), garbage collection (~2.6 KB a
  frame), gnome and rotor simulation (< 0.1 ms), matrix updates (0.02 ms).

#### Added
- Developer tools in `web/dev/` (not part of the site): `overlap.js` finds props that sink into each other, the rigs,
  the gnome walkway or a wall; `perf.js` measures frame cost with the GPU synced and runs before/after benches per room.

### 0.6.20 — 23 Nov 2026

#### Changed
- The release script and the web server configuration serve and check only the new address; a temporary title marker
  is dropped.

### 0.6.19 — 23 Nov 2026

#### Changed
- The site moves to a new address under the Coblyn name: share URLs, canonical link and post-deploy checks.

### 0.6.18 — 23 Nov 2026

#### Added
- `?realm=test` points the game at the rehearsal realm `r/…/coblyntest/miner/v1`, with its own save, to try Join and
  Collect with a real wallet before the season starts.
- The Coblyn packages are uploaded to Onyx (blocks 1350484–1350514; package 86.0M gas, realms 55.5M each), awaiting
  the chain's package approval. They were superseded by v2 before they were enabled.

### 0.6.17 — 23 Nov 2026

#### Fixed
- Cache-busting query on the share image and favicon links, which the CDN keeps for 7 days.

### 0.6.16 — 23 Nov 2026

#### Added
- Coblyn brand: favicon, touch icon, share image, and the symbol next to the title in the top bar; brand sources in
  `art/brand/`.

### 0.6.15 — 23 Nov 2026

#### Changed
- `tools/miner-vectors.mjs` generates the realm file tests on the Coblyn package path.

### 0.6.14 — 23 Nov 2026

#### Changed
- The game is renamed Coblyn, after the knocking mine gnomes of Welsh folklore.
- Site title and header, badge texts and realm page titles use the new name.
- Package paths become `p/…/coblyn/miner/v1` and `r/…/coblyn/miner/v1`; an earlier deployment under a previous path is
  abandoned.
- The Adena connection name changes; gas goldens are regenerated on the shorter path.

## Before the hackathon (14–22 Nov 2026)

Built under an earlier working title.

### 0.6.13 — 22 Nov 2026

#### Added
- Themed props in every facility, made of boxes, cylinders and a few canvas textures with shared materials, kept away
  from the rigs, the gnome walkway and the delivery point.
- Parts that never move are merged by material (`Scene.batchStatic`): Data Center 389 → 259 draw calls, Container Farm
  233 → 175; every room except the Garage draws fewer calls than before.
- Camera: right-drag or two-finger pan, the wheel zooms toward the cursor, double-click or the card list focuses a rig,
  a view button resets.

### 0.6.12 — 19 Nov 2026

#### Fixed
- Badges and the gnome mural: the hat band is drawn over the forehead, so the hat sits on the head instead of behind
  it.

### 0.6.11 — 19 Nov 2026

#### Changed
- Before this release every device opened at the highest quality: on an M2 a Data Center with 80 cards took 57 ms a
  frame (pixel ratio 2, all effects, 1.14M triangles).
- Lighter geometry: fan rotor 1284 → ~330 triangles, fewer segments in case profiles, rings, heat pipes and cables.
  Data Center 1.14M → 684K triangles (−40%).
- Three graphics levels: High (pixel ratio ≤ 1.5, shadows, GTAO, bloom), Medium (≤ 1.25, shadows, bloom), Low
  (pixel ratio 1, no effects). Side by side: old default 131.9 ms → High 78.8, Medium 52.4, Low 30.6 ms.
- Auto mode: desktop starts at High, mobile at Low, and drops one level when a 60-frame window averages above 24 ms.
- Idle frame pacing: after 4 s without input every second frame is drawn; fans keep spinning.

#### Added
- A Graphics setting (Auto, High, Medium, Low) in the side panel.

### 0.6.10 — 19 Nov 2026

#### Added
- Sound and music volume sliders (0–100%) next to the on/off buttons.

### 0.6.9 — 19 Nov 2026

#### Added
- Season place: `Ladder.Place` gives how many results are ahead and how many are tied; `PlayerSeason` returns
  `players`, `ahead` and `tied`. Exact rank at Pearl and above, a range of the badge band below. Shown in the game and
  on the player's realm page. Join and Collect gas unchanged.
- Before Join the wallet balance is read; under 0.6 GNOT the Join is not sent and a faucet link is shown.
- A "View on chain" link to the player's realm page.

### 0.6.8 — 19 Nov 2026

#### Changed
- Before the first on-chain season the game shows when season 1 starts instead of a Connect button.

### 0.6.7 — 19 Nov 2026

#### Changed
- Onyx runs gno v1.8.0: CI is pinned to v1.8.0 and the gas goldens are updated (mostly ±1%, the 500-move worst case
  +10%).
- The realm documents bot play: prices, events and offers are pure functions of the day, so backdating gives no
  hindsight; a script can only play a plan perfectly. Left open for mainnet.

### 0.6.6 — 17 Nov 2026

#### Added
- Wallet status in the top bar: Connect wallet, Get Adena, the linked address, or Guest.

#### Fixed
- Collect never stays on Signing: the test time-speed setting dated moves in the future, the realm refused them and
  the wallet never answered. Time speed is off while linked, and future-dated lines are sent at the current time.
- Adena calls give up after 2 minutes and RPC reads after 15 s; after a failure the chain is read and a Collect that
  went through is taken.

### 0.6.5 — 17 Nov 2026

#### Fixed
- The fee shown follows what Adena charges: Adena simulates the transaction and asks for ~1.1× the gas used, so the
  fee is expected gas × 1.1 at the live price (it was ~2.5× too high). `gasWanted` keeps its ×1.3 margin for wallets
  that take it as given. A daily offer is counted at 3.6M (3.7M measured).

### 0.6.4 — 16 Nov 2026

#### Added
- Local chain rehearsal with a local gno v1.7.0 chain, on a fresh local key. On chain: Join 15.5M, empty Collect 24.7M
  (80 cards) and 15.9M (1 card), the daily Collect of an 80-card farm 39.0M. Deploying cost 132.9M gas + 15.28 GNOT
  deposit (package) and 66.8M + 5.13 GNOT (realm). About 13M of every transaction is the chain loading packages and
  objects.
- `?chain=local&pkg=…` points the game at a local node with its own save, on localhost only.

#### Changed
- The gas estimate uses the farm size and a per-move table, ×1.3: a daily log asks for 55.5M (was 71M; 0.6.2 asked
  96M).

### 0.6.3 — 16 Nov 2026

#### Changed
- Realm gas, daily Collect of an 80-card farm (file test): 39.3M → 22.6M (−42%). Join 3.42M → 2.80M, season rollover
  Collect 12.75M → 9.12M, worst case of 500 moves on an 80-card farm 952M → 505M.
- `math.Exp` replaced by a bit-identical `fexp` (a 2^k multiply instead of `Ldexp`): ~58K → ~19K gas a call;
  `TestFexp` checks 60k inputs.
- Installed-card groups are cached in the state and updated in place by buy, sell, overclock and rig swap, instead of
  being counted at every settle; the day's value index and event are cached across settles and prices; the hourly
  settle step is inlined; `Model` is read by pointer.
- The log parser and the codec no longer call `len()` per byte (~2.7K gas a byte). Overclock lines accept id ranges
  `a-b` (at most 1,000 ids): overclocking a whole farm shrinks from ~300 to ~60 bytes.
- `Collect` no longer returns or emits wallet and value (formatting the floats cost ~0.74M); the client reads `State`.
- Tests `TestFexp`, `TestGroupCache`, `TestGroupCacheOff`, `TestLogIDRanges`; gas file tests refreshed.

### 0.6.2 — 16 Nov 2026

#### Changed
- Sapphire badge cards read TOP 2–5%; old test images removed.

### 0.6.1 — 16 Nov 2026

#### Added
- The Facility tab lists the current season and every finished one with its badge icon.
- Each badge opens its tier-coloured share card (winter edition, rank line for on-chain Sapphire and Diamond), as a
  1800×945 PNG drawn in the browser or as SVG; nothing is minted. The game's copy of the badge generator is kept in
  sync by the build and checked in CI.

### 0.6.0 — 16 Nov 2026

#### Changed
- Realm v2 design: the start and the end of a season are known, so results are final at the season's last
  millisecond. `FinalizeSeason` and closing other players' farms are removed: storage changes only in a player's own
  transactions, and deposits and refunds stay with that player.
- The farm is stored as one compact string (codec with an exact float round-trip): an 80-card farm 97.6 KB → 5.6 KB of
  deposit storage, Join 11.9 KB → 3.1 KB, permanent growth per season 2.9 KB → 45–50 B.
- After every Join and Collect the realm keeps the projected season-end score ("if the player did nothing more").
- Rank badges from a per-season score histogram (`eco.Ladder`): at most 2% Diamond and 5% Sapphire, ties share a badge;
  cutoffs for 1000 ranked results 6.84M gas (was ~19M).
- Rollover gives the next season's start cards from the real badge; new `PlayerSeason` and `SeasonResult` queries.
- The cost: a daily Collect rises from 26.5M to 39.3M gas (file test) for decoding, encoding and the projection.
- Client: a season countdown over the scene (amber in the last 3 days, red mm:ss in the last hour) with notices,
  confirmation for a Collect in the last 2 minutes, no logged moves after the season end, and the on-chain season
  result. The Finalize button is removed.

### 0.5.3 — 16 Nov 2026

#### Fixed
- Fees use the live `auth/gasprice` (1 ugnot per 1000 gas on Onyx) with a 50% margin; the old gas/30 was 33 times too
  much. The Facility tab shows the next Collect's network fee; moves are free, only Collect is a transaction.
- The Join toast (the farm is created at Join).

#### Added
- Tier-coloured share cards for all ten badges plus winter, with a rank line for Sapphire and Diamond.

### 0.5.2 — 16 Nov 2026

#### Added
- Season end on chain: the Facility tab shows when the last season is waiting to be finalized; a linked farm still in
  the ended season is told to Collect first; anyone with Adena can finalize in batches of 30 farms.
- Golden vectors for an Arctic Hall farm (14 rigs, 110 cards, 186 moves): the Gno economy matches the JavaScript
  exactly.

#### Changed
- The season clock refreshes every 5 minutes; CSP allows the game's Onyx RPC.

### 0.5.1 — 16 Nov 2026

#### Changed
- Realm review fixes: rank slots count only players at Copper or above; stale, out-of-order, too-old (over 72 h) and
  after-season log lines are skipped and reported instead of failing the Collect; a farm enters a new season only at
  block time; `FinalizeSeason` rejects seasons that have not started; `Start` refuses a past time.
- Admin powers: a one-way `Halt`, `SetSuccessor`, and a two-step `ProposeAdmin` / `AcceptAdmin`. No admin function
  can edit a player's values, log or badge. 11 regression tests.
- Sapphire and Diamond by season rank (top 5% / top 2%, Pearl floor), written by `FinalizeSeason(n, max)`, which anyone
  may call 3 days after a season ends. Ranking a 1000-player season 18.5M gas, closing an idle player ~2.9M. 15 unit tests and
  8 file tests.
- Client: moves are stamped after the last Collect and in order, lines the chain already saw are dropped, moves are
  refused while a Collect is being signed.

#### Added
- CI on every push (`.github/workflows/ci.yml`): JS syntax, the economy simulation, golden vectors regenerated from
  `economy.js` that must match the committed Gno tests, site build, badge art check, and Gno lint and test against
  gno v1.7.0. Deployment waits for CI.
- Badge art (`art/badges/badges.mjs`): a deterministic generator for 10 tiers plus winter, icons and share cards;
  family by silhouette, rank by countable marks, material by colour; text as paths, no filters. All 62 SVGs pass a
  safe-SVG allowlist and stay under 8 KB.

### 0.5.0 — 16 Nov 2026

#### Added
- Economy package `p/…/miner/v1`: the browser economy ported to Gno, checked against the JavaScript with generated
  golden vectors (bit-exact noise, at most 1.1e-14 relative difference over 537 replayed moves); grouped settle for gas.
- Season realm `r/…/miner/v1`: shared 28-day seasons, `Join`, and `Collect(log)`, which replays the logged moves with
  the same rules and collects at block time. Skipped moves are reported; season rollover keeps badge history; `Render`
  shows the season top list.
- Collect limits: at most 500 moves (`MaxLogLines`) and 20,000 bytes (`MaxLogBytes`) per Collect; a move may be dated
  at most 2 minutes ahead of block time (`MaxAhead`).
- Gas (file test): Join 1.6M, a daily Collect for an 80-card farm 26M. 10 unit tests and 6 file tests.
- Client: a move log, the Adena link with Join, Collect as a transaction with gas estimated from the log; "coming
  soon" until the realm is live.

#### Changed
- The settle step is hourly (was 5 min), with the same simulation results; repeated ids in a bulk overclock are
  ignored (JavaScript and Gno).
- Diamond 4.6M → 5.2M: with events, 2.7% of the simulated population reached it.

### 0.4.0 — 15 Nov 2026

#### Added
- Daily events on about one day in three, on a new calendar each season and announced a day ahead: energy crisis, heat
  wave, hash rush, flash sale, miner exodus, windy day. Balanced over 8 simulated seasons.
- Procedural sound and music with Web Audio only (no files, CSP-safe): a fan hum, one-shots for the main actions and
  events, a generative music loop, Sound and Music switches.
- First-minute tips for new players: Collect, buy a card, Cards, Facility, monitoring and halvings; skippable.

### 0.3.0 — 15 Nov 2026

#### Changed
- Badge ladder from a simulated player population (`tools/badge-population.mjs`: play rhythm, skill, late joining,
  quitting). With the old ladder nobody in a simulated population of 600 reached Diamond and 14% piled up at Onyx.
- New thresholds: Copper 100k, Bronze 250k, Silver 650k, Gold 1.3M, Platinum 2.1M, Onyx 2.7M, Topaz 3.0M, Pearl
  3.3M, Sapphire 4.2M, Diamond 4.6M (bands 6–11%, Diamond ~2%), checked on a second population.

#### Added
- Topaz badge and its amber gnome hat.

### 0.2.3 — 14 Nov 2026

#### Fixed
- Bedroom desk lamp: a soft, short cone on the desk corner instead of glare on the rig's aluminium frame, with a
  glowing bulb in the shade.

### 0.2.2 — 14 Nov 2026

#### Fixed
- The Bedroom lamp stands on the desk (it stood past its edge), and the mug logo wraps the mug.

### 0.2.1 — 14 Nov 2026

#### Changed
- Copper 100k and Bronze 250k, so the first badges reward regular play (simulated: twice a week earns no badge, every
  other day earns Bronze).

### 0.2.0 — 14 Nov 2026

#### Added
- Overclock all +1 and Overclock rig +1: only cards that gain, cheapest payback first, as far as the wallet goes.
- Badge texts show what is left to the next badge.

#### Changed
- Gem tiers respaced from the simulation with bulk overclock.

### 0.1.0 — 14 Nov 2026

#### Added
- First build of the browser mining game in three.js: an economy with halvings, power costs and card editions, six
  facilities, rig swap, a nine-tier badge ladder and the gnome crew.
- Tools: an economy simulation with human-like agents, a site build and vendoring.
- A static site with security headers and CSP, deployed on every `v*` tag through a release script and a deploy gate.
