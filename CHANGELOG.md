# Changelog

Every release of the site, with the date its tag was made. The git history of this repository starts at 0.6.60 (it was
squashed into one commit before the repository went public); the dates below come from the release tags kept in the
full history. The chain keeps its own dated record, independent of git:

| Date | On-chain milestone (Onyx testnet) | Blocks |
|---|---|---|
| 19 Nov 2026 | First economy package and realm v1 uploaded, under an earlier working title | 1250992–1251011 |
| 23 Nov 2026 | Economy package and realm v1 uploaded under the Coblyn name, with a rehearsal realm | 1350484–1350514 |
| 25 Nov 2026 | Economy package and realm v2 uploaded, with the security review fixes (0.6.38), and the rehearsal realm v2 | 1399270, 1399274, 1399276 |
| 27 Nov 2026 | Rehearsal season started on the rehearsal realm v2 (`Start`): Join and Collect tested with a real wallet | 1449937 |
| 1 Dec 2026 | `Start` of the Alpha Season scheduled on the main realm, for 3 Dec 15:00 UTC | 1549860 |
| live | The version the site is running | <https://testnet.coblyn.xyz/VERSION> |

Two dates split the list: the Gnome Tavern hackathon opened on **23 Nov 2026**, and this repository became public on
GitHub on **2 Dec 2026**, the day before the Alpha Season opened.

## After the repository went public (2 Dec 2026 →)

| Version | Date | What changed |
|---|---|---|

## During the hackathon, before the repository went public (23 Nov – 2 Dec 2026)

Made while the repository was private; its git history starts at 0.6.60.

| Version | Date | What changed |
|---|---|---|
| 0.6.61 | 2 Dec | This changelog, with the on-chain dates that do not depend on git |
| 0.6.60 | 2 Dec | The crew are gnomes in every text and on the share image; README rewritten for the jury (gas table, "Can you cheat?"); `tools/verify-player.mjs` replays a player's transactions and compares them with the realm |
| 0.6.59 | 2 Dec | Jury demo mode: `?demo` opens a full farm with room buttons, jumps to the next halving and the season end; nothing is saved or signed |
| 0.6.58 | 1 Dec | Security contact (`/.well-known/security.txt`) and a contact address in the footer |
| 0.6.57 | 1 Dec | Faster first load: minified three.js, module preloads, font preconnect, smaller logo (Lighthouse mobile 51–55 → 63–66) |
| 0.6.56 | 1 Dec | Before the Alpha Season opens, the season clock counts down to it |
| 0.6.55 | 1 Dec | The game moves to its own domain, testnet.coblyn.xyz |
| 0.6.54 | 1 Dec | Alpha Season scheduled on the main realm (Start at block 1549860 for 3 Dec 15:00 UTC); season-1 badges get a gold alpha seal |
| 0.6.53 | 1 Dec | A visible "Built on gno.land" link in the side panel and on the 404 page |
| 0.6.52 | 1 Dec | Release scripts renamed to the Coblyn name |
| 0.6.51 | 1 Dec | Top bar: the network line no longer spills over the Collect button on 1600 px screens |
| 0.6.50 | 29 Nov | Unlinking the wallet keeps the moves made since the last Collect; linking the same wallet again brings them back |
| 0.6.49 | 29 Nov | Wall clocks show 10:10 on a sharper face |
| 0.6.48 | 27 Nov | Top bar redesigned; the wallet button becomes a profile with score, place, badge and leaderboard |
| 0.6.47 | 27 Nov | Next goal card, three daily tasks with a streak, trophies on a shelf in every room |
| 0.6.46 | 27 Nov | How to play becomes an interactive tour: it lights up the real controls, with in-game pictures and live charts |
| 0.6.45 | 27 Nov | How to play: a step-by-step guide from the top bar |
| 0.6.44 | 27 Nov | Season 1 is shown as the Alpha Season |
| 0.6.43 | 27 Nov | Reminders explain how to allow notifications when the browser blocks them |
| 0.6.42 | 26 Nov | Rack posts stand between rigs, so none hides a rig's label |
| 0.6.41 | 26 Nov | Rig label plates no longer crossed by the rail's groove |
| 0.6.40 | 26 Nov | Softer logo and new favicon, touch icon and share image |
| 0.6.39 | 25 Nov | Sound rework: varied effects, room ambience with its own character, sectioned music that ducks under big effects |
| 0.6.38 | 25 Nov | Realm v2: every badge is a fixed threshold (security review F1, F2), per-Collect card-id cap, decoder size caps |
| 0.6.37 | 24 Nov | Flicker sweep with a coplanar-surface finder; props get millimetres of clearance |
| 0.6.36 | 24 Nov | Sound off keeps the music; data center fiber drops land in a cable tray |
| 0.6.35 | 24 Nov | Reminders: browser notices and an .ics file |
| 0.6.34 | 24 Nov | Graphics-card boxes with four series designs; a steady fan hum |
| 0.6.33 | 23 Nov | Bedroom monitor shows the realm page in a dark theme |
| 0.6.32 | 23 Nov | Bedroom window glass no longer flickers |
| 0.6.31 | 23 Nov | 27 achievements, share my farm, season leaderboard from Join/Collect events, reminders |
| 0.6.30 | 23 Nov | High graphics keeps only the window area lights (full Arctic Hall: 39–41 → 25 ms a frame) |
| 0.6.29 | 23 Nov | Shadow map drawn once per change; gnomes get a soft contact shadow |
| 0.6.28 | 23 Nov | Arctic Hall redesigned: heat exchanger for the town greenhouse, snowmobile, frosted windows |
| 0.6.27 | 23 Nov | Data Center redesigned: cold-aisle tiles, badge-reader door, fiber raceway |
| 0.6.26 | 23 Nov | Warehouse redesigned: switchgear and busway, roll-up loading door, packing table |
| 0.6.25 | 23 Nov | Container Farm redesigned: door-end frame, security camera, intake filters |
| 0.6.24 | 23 Nov | Coblyn name in storage keys, docs and tooling (old saves moved once) |
| 0.6.23 | 23 Nov | Garage redesigned: duct to the door, breaker panel, repair spot |
| 0.6.22 | 23 Nov | Bedroom redesigned as a first rig builder's room |
| 0.6.21 | 23 Nov | Low graphics leaves out the area lights (Arctic Hall 14.2 → 4.1 ms a frame); overlap and frame-cost tools |
| 0.6.20 | 23 Nov | The site serves and checks only its new address |
| 0.6.19 | 23 Nov | Site moves to a new address under the Coblyn name |
| 0.6.18 | 23 Nov | Coblyn packages deployed on Onyx; a rehearsal realm switch |
| 0.6.17 | 23 Nov | Cache-busting for the share image and favicon |
| 0.6.16 | 23 Nov | Coblyn brand: favicon, touch icon, share image, symbol next to the title |
| 0.6.15 | 23 Nov | Golden vectors generate the realm file tests on the Coblyn package path |
| 0.6.14 | 23 Nov | The game is renamed Coblyn: site, badges, realm titles and package paths |

## Before the hackathon (14–22 Nov 2026)

Built under an earlier working title.

| Version | Date | What changed |
|---|---|---|
| 0.6.13 | 22 Nov | Themed props in every facility, merged into few draw calls; pan, zoom to cursor, focus a rig |
| 0.6.12 | 19 Nov | Badge art: the hat band sits on the forehead |
| 0.6.11 | 19 Nov | Performance: lighter geometry (−40% triangles), graphics levels with automatic step-down, idle frame pacing |
| 0.6.10 | 19 Nov | Sound and music volume sliders |
| 0.6.9 | 19 Nov | Season place on the ladder, in the game and on the player page; faucet link and balance check before Join |
| 0.6.8 | 19 Nov | The game shows when season 1 starts before it opens |
| 0.6.7 | 19 Nov | gno v1.8.0 (Onyx): CI pinned, gas goldens updated |
| 0.6.6 | 17 Nov | Wallet status in the top bar |
| 0.6.5 | 17 Nov | The fee shown follows what Adena charges |
| 0.6.4 | 16 Nov | Local chain rehearsal; gas estimate from real gas used |
| 0.6.3 | 16 Nov | Realm gas: daily Collect 39.3M → 22.6M |
| 0.6.2 | 16 Nov | Badge cards: rank line for Sapphire |
| 0.6.1 | 16 Nov | Earned badges in the game; share cards as PNG or SVG |
| 0.6.0 | 16 Nov | Realm v2 design: seasons end to the second, compact storage |
| 0.5.3 | 16 Nov | Fees at the chain's gas price; colour share cards for all ten badges |
| 0.5.2 | 16 Nov | Season end on chain |
| 0.5.1 | 16 Nov | Review fixes in the realm and the client |
| 0.5.0 | 16 Nov | Gno.land link: economy package, season realm, Join and Collect from the game |
| 0.4.0 | 15 Nov | Daily events, procedural sound and music, first-minute tips |
| 0.3.0 | 15 Nov | Badge ladder from a simulated player population |
| 0.2.3 | 14 Nov | Bedroom desk lamp light |
| 0.2.2 | 14 Nov | Bedroom lamp and mug details |
| 0.2.1 | 14 Nov | Copper and Bronze thresholds for regular play |
| 0.2.0 | 14 Nov | Bulk overclock, clearer badge progress |
| 0.1.0 | 14 Nov | First build of the browser mining game |
