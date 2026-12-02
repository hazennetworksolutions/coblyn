# Coblyn brand notes

Coblyn is Hazen Network Solutions' 3D GPU mining game that runs in the browser.
This folder contains the logo, favicon, share image and social media images. All of them are generated from a single source.

- Source: `brand.mjs`. Geometry and colors are defined only here.
- Generation: `node build.mjs`. Writes the SVG files and `preview.html`.
- `node build.mjs --png` additionally produces PNG and JPG copies and `preview.png` with headless Chrome. A network connection is needed because the fonts load from Google Fonts.
- No manual edits; changes are made in `brand.mjs` and regenerated.

![Preview of all files](preview.png)

## Story and symbol

In Welsh folklore, the **coblynau** are small mine gnomes. By knocking on the wall, it shows the miner where the rich vein is. In the game, too, gnome crews build and run graphics card rigs.

The symbol is a coblyn seen from the front:
- **Miner's helmet and lit lamp:** Light; the helmet is orange (Sodium), the visor dark orange (Ember).
- **Two eyes glowing in the shadow of the visor:** They say it is a spirit; the face stays in darkness.
- **Nose:** The only warm, human touch. It makes the face read as friendly rather than mask-like.
- **Soft, rounded beard:** Full and lit from the left, with a shaded hem underneath; friendly rather than sharp.
- **The knock:** In the social images, the coblyn strikes the glowing vein with a hammer; three short arcs show the "knock knock".

**Deliberately avoided:**
- The Gno.land logo consists of a pointed cap and a faceless beard. Coblyn has no pointed cap; in its place are a miner's helmet, a lamp, eyes and a nose.
- No official Gno.land files were used or traced. Neither the name nor the logo contains "gno".
- The vein is always drawn as a **solid band of irregular thickness**, never as a thin zigzag line. A thin line with nodes reads like a price chart (the first draft looked like that; it was fixed).

**Note (for the game):** The gnomes in the game wear pointed hats; the coblyn in the logo wears a helmet. The two do not conflict: the logo reads as the crew's "foreman". Later, adding helmets or helmet lamps to the crew would strengthen visual unity. The decision belongs to the game side.

## Files: which one is used where

All of them were checked in `preview.png` on dark and light backgrounds and at small sizes.

### Logo (`logo/`)

| File | Preview | Where |
|---|---|---|
| `coblyn-lockup-dark.svg` / `.png` | ![](logo/coblyn-lockup-dark.png) | **Main logo.** The game site's top bar, the splash screen, READMEs, dark presentations. PNG 1200 px, transparent. |
| `coblyn-lockup-light.svg` / `.png` | ![](logo/coblyn-lockup-light.png) | Light backgrounds: documents, white presentations, hackathon forms, print. |
| `coblyn-stacked-dark.svg` / `.png` | ![](logo/coblyn-stacked-dark.png) | Square spaces: loading screen, sticker, video end card, DoraHacks project image. |
| `coblyn-stacked-light.svg` / `.png` | ![](logo/coblyn-stacked-light.png) | Square space, light background. |
| `coblyn-symbol-dark.svg` / `.png` | ![](logo/coblyn-symbol-dark.png) | Symbol only, dark background (with lamp halo). Small in-game brand mark, Discord server icon, 48 px and up. |
| `coblyn-symbol-light.svg` / `.png` | ![](logo/coblyn-symbol-light.png) | Symbol only, light background (no halo). |
| `coblyn-wordmark-dark.svg` | wordmark, bone color | The name alone where the symbol is already visible: the game's HUD title, video captions. |
| `coblyn-wordmark-light.svg` | wordmark, ink color | The same, light background. |

### Favicon (`favicon/`)

| File | Preview | Where |
|---|---|---|
| `favicon.svg` | ![](favicon/favicon-32.png) | The site's `<link rel="icon" type="image/svg+xml">`. Replaces `web/miner/assets/favicon.svg`. A simplified version of the symbol inside a dark rounded tile: two-tone beard, large eyes and nose, no outline. At 16 and 32 px the helmet, lamp, eyes and beard read separately (checked with pixel magnification). |
| `favicon-32.png` | | `<link rel="icon" sizes="32x32">` for older browsers that do not accept SVG. |
| `favicon-180.png` | ![](favicon/favicon-180.png) | `<link rel="apple-touch-icon">` (iOS home screen). |
| `favicon-512.png` | | Web manifest icon, Discord bot and app avatar. |

Below 32 px, this favicon is used instead of the regular symbol.

### Social (`social/`)

| File | Preview | Where |
|---|---|---|
| `og.jpg` (source `og.svg`) | ![](social/og.jpg) | **1200×630, 115 KB.** The site's `og:image` and `twitter:image` (`summary_large_image`); replaces `web/miner/assets/og.jpg`. Logo and a two-line tagline on the left, a scene from the game on the right: rigs on orange racks and a coblyn striking the vein. The logo and text are at least 58 px in from the edges; when cropped, only the right edge of the scene (the knock arcs) can get shorter. |
| `x-profile.png` (source `x-profile.svg`) | ![](social/x-profile.png) | **400×400.** X/Twitter profile image; can also be used as the Discord, Telegram and GitHub avatar. The symbol is fully visible in a circle crop. |
| `x-banner.png` (source `x-banner.svg`) | ![](social/x-banner.png) | **1500×500.** X/Twitter header image. Because the profile image covers the bottom-left corner, the logo sits left of center and the scene on the right. The text survives even if ~60 px is cropped from the top and bottom. |

**About the source SVGs:** The tagline in the social images is written with `<text>` and requires Barlow Condensed / IBM Plex Mono. For sharing, always use PNG/JPG. The logo files contain no text; "COBLYN" is a drawn path and looks the same everywhere without loading a font.

## Colors

The same family as the game's existing palette (`web/miner/miner.css`) and the badges.

| Name | Hex | Use | Contrast |
|---|---|---|---|
| Sodium | `#f2a23a` | **The single accent color.** Helmet, vein, highlighted text | 8.4:1 on basalt |
| Ember | `#d9692a` | Visor, racks, the stone inside the "O" on light backgrounds | 3.0:1 on paper (decoration only) |
| Glow | `#ffc76b` | Eyes, lamp halo, the bright tip of the vein | |
| Lamp | `#fff4dc` | Lamp glass (no pure white) | |
| Bone | `#ede7db` | Text on dark backgrounds, the lit side of the beard | 14.3:1 on basalt |
| Ash | `#9c978c` | Secondary text on dark backgrounds | 6.1:1 on basalt |
| Basalt | `#16191d` | Dark background, favicon tile | |
| Coal | `#0f1114` | Background of the game page | |
| Slate 2 | `#262b31` | Face (visor shadow) | |
| Ink | `#0b0d10` | Symbol outline | |
| Paper | `#f3efe7` | Light background | |
| Ink text | `#1a1d21` | Text on light backgrounds | 14.7:1 on paper |
| Ink muted | `#5d5a53` | Secondary text on light backgrounds | 6.0:1 on paper |
| Skin | `#e8b796` | Nose (the skin tone of the gnomes in the game) | |
| Beard shades | `#ede7db` `#d9d2c3` `#c2bbab` `#a39d8f` | Lit side, shaded side, and the two halves of the hem | |

In scenes, the game's Patina `#6fbf8e` (rig LEDs) and Wafer `#86a9d6` (cables) are used sparingly as secondary colors. There is one accent color per frame: Sodium.

## Fonts

The fonts the game uses. All are on Google Fonts, licensed under the SIL OFL.

- **Barlow Condensed 600/700:** Headings and tagline.
- **Barlow 400/600:** Body text.
- **IBM Plex Mono 500/600:** Labels, numbers, small all-caps overlines (`letter-spacing` ~0.12em).

Note: The task note mentioned "Space Grotesk", but the game and the style guide use the Barlow family. The same family as the game was chosen here.

The "COBLYN" wordmark is not a font. It was drawn specifically for the logo: rounded condensed capitals with soft corners. It matches the signage feel of Barlow Condensed. The inside of the "O" is rounded and holds an orange, drop-shaped vein stone; this is the only color in the wordmark. No other words are written with these letters; other text is set in Barlow Condensed.

## Usage rules

- **Clear space:** Leave at least ¼ of the symbol's height as space around the logo.
- **Minimum size:** Horizontal logo 120 px wide; symbol 48 px. For smaller uses, use the favicon version. Wordmark alone 80 px wide.
- **Background choice:**
  - Use the `-dark` version on dark backgrounds and the `-light` version on light backgrounds.
  - The symbol's dark outline preserves the silhouette on both backgrounds.
  - On a photo or a busy background, place the logo on a basalt plate.
- **Don't:**
  - Stretch or rotate the logo.
  - Paint the helmet any color other than Sodium.
  - Add effects such as shadows, glows or bevels.
  - Change the proportion between the symbol and the wordmark.
  - Re-set "COBLYN" in another font.
- Do not use the logo next to the Gno.land logo in a way that suggests it is "official". If the chain name is needed, write it as plain text: "built on Gno.land".
- No speculative words on the logo, cards or badges: rare, 100x, floor, value, worth. No rising arrows or chart lines next to the logo. The vein is always drawn as a solid, irregular band.
- Text seen by players and on social media is in English. Ready-made taglines:
  - "Gnome crews. GPU rigs. A mine in your browser."
  - "3D MINING GAME · ON-CHAIN SEASONS"
  - "A HAZEN NETWORK SOLUTIONS GAME"

## Badge text

This part belongs to the game code; nothing in `art/badges/` is generated from this folder.

- **Text:** The line in the top left of the badge share cards (`badges.mjs`, `shareCardSVG` and `shareCardColourSVG`) becomes just **`COBLYN`**.
  - Written with the same small stroke font, at the same size and letter spacing (cap 18, tracking 1.4).
  - The color stays the same: Sodium on the dark card, the tier color on the colored card.
  - No subtitle is added after it; do not write "COBLYN · MINER" or "COBLYN GAME". As of 2026-11-23, this change appears to have already been made on line 718 of `badges.mjs`.
- **The small mark next to it:** The classic gnome mark on the cards can stay as it is. The gnome inside the badges is the in-game crew member wearing that tier's hat, and the badge system is built on it.
  - If the Coblyn symbol is to take the mark's place, it replaces the mark rather than being added: the symbol is ~1.2 KB.
  - The colored winter cards are at 15.3–15.5 KB; an addition would exceed the 16 KB limit. This is a hypothesis and should be measured with `check.mjs`.
- **The badge itself:** The plate and icon versions already have no text or only the tier name. No change needed.

## Integration checklist

1. `favicon/favicon.svg` → `web/miner/assets/favicon.svg`. Also `favicon-32.png`, `favicon-180.png` (apple-touch-icon).
2. `social/og.jpg` → `web/miner/assets/og.jpg`. `og:image:width`/`height` values 1200/630, `og:image:alt` "Coblyn: gnome crews run GPU mining rigs in a mine".
3. The overline in the HUD can read "COBLYN · WAREHOUSE". For the title, `logo/coblyn-wordmark-dark.svg` or the horizontal logo at 28 px height can be used.
4. The X profile and header images are uploaded by the account owner.
