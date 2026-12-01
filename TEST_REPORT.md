# Moonpetal Grove — Test Report

Date: 2 Dec 2026 (WIB). Tester: builder B (automated Playwright Chromium + headless Node simulation).

## How it was served

- `node serve.ts --port 8091` (the repo's own static server, stdlib only), game at `http://127.0.0.1:8091/`.
- Playwright Chromium (chromium-1255 from `~/.cache/ms-playwright`), viewport 1280x720, headless.
- Driver: `/tmp/shot-tool/shoot.mjs` — loads each `?shot=` URL, waits for `window.__shotReady`, screenshots as JPEG quality 82, then runs a live input test. Rules logic checked separately by `/tmp/shot-tool/logic.mjs` (Node, no browser).

## Live play-test (real keyboard + mouse, no shot params)

Inputs sent, in order:

1. `Space` — launch from the title screen. Status: `Playing. Night 1, New Moon. Plant a seed, water it, harvest under the moon.` (An earlier build only started on Enter/click; fixed so Space also starts, and Space also resumes from pause.)
2. Mouse click on bed 0 — planted a Moonpetal (status stayed `Playing.`; the click also started the game in the first run, before the Space fix).
3. Mouse click on bed 0 again — watered it (droplets + glowing can visible in the live screenshots).
4. `Digit2` then click on bed 3 — selected Starbloom and planted it.
5. `P` — pause (status `Paused.`), `P` again — resume (status `Playing.`).
6. `N` pressed 7 times — one night ended per press, with the announcement changing each night (`Night 2 — Crescent. Starbloom grows faster tonight.` … `Night 5 — Full Moon. FULL MOON: everything grows double, harvests pay double!` … `Night 7 — Last Quarter.`), then the season report: `Season complete. 0 coins earned, rank NIGHT SEEDLING. Press R to garden again.` (0 coins is correct here: the test planted but never watered twice, so nothing ripened.)
7. `R` — restart: status back to `Playing. Night 1, New Moon…`, fresh season.

Result: title → play → plant/water → pause/resume → 7 night-ends → season over → restart all reached live. 0 console errors, 0 failed requests, 0 responses >= 400 during the whole run.

## Headless rules test (22 assertions, all PASS)

`/tmp/shot-tool/logic.mjs` drives `world.js` directly:

- Fresh world: night 1, 20 coins, can 12/12, seeds 6/4/3/2.
- Plant Moonpetal + Dusk Orchid, water both → can 10; night end refills can to 12.
- Moonpetal (night 1 favourite) grows 1.5 in one watered night; Dusk Orchid 1.0.
- Moist soil carries: unwatered Dusk on leftover moisture (0.45) still grows 0.6 the next night.
- Moonpetal ripe after 2 watered nights; harvest +6 coins; unripe harvest denied.
- Buy seed for 2 coins works; Full Moon (night 5) doubles a 6-coin harvest to 12.
- Night 7 end triggers season over with a rank; `reset()` starts a fresh season.

One test expectation was corrected during testing (not the game): leftover moisture 0.45 counts as moist (growth 0.6), not dry (0.25) — the game was right, the assertion was wrong.

## Screenshots (real renders of the game's own code)

| File | Size | SHA-256 |
| --- | --- | --- |
| 1-cover.jpg | 133,983 B | `ef80c97d9bd9bcce025c5634d0d84036c7e097ad1da8f324896a63aba01285c8` |
| 2-play.jpg | 131,119 B | `c9bb2e4d527bd09123108387539a01f05739a6a1d9f7de61d23cbb7e8646b74e` |
| 3-harvest.jpg | 146,519 B | `c8fa6a4e84f84dc247a3549b55252d932e67a6a3558c0ecc8524360525bd717f` |
| 4-season.jpg | 149,358 B | `c19815f898f84bc7c69cfc1dc4ff8adb1b7e3d5182b3c289253abd633bd1bffa` |

All four are under the 256 KiB cap, 1280x720 (long side 1280, short side 720).

Shot states (from `shots.json`, all deterministic, `seed=7`) — updated by the finisher pass; see the finisher section below for the per-shot detail:

- `1-cover.jpg` — `?shot=cover`: night 3, mid-action. One RIPE Moonpetal glowing, buds and sprouts at several stages, bottom row fully planted, gardener watering the ripe Moonpetal with the enlarged glowing can and its `IN HAND: WATERING CAN` tag, seed pouch stocked 1/1/1/1, harvest basket (Moonpetal ×2, 2 harvested), moon calendar (nights 1–2 done, night 3 current), 1 coin, earned 12, nightlight 52s left.
- `2-play.jpg` — `?shot=play`: night 2, early tending — sprouts and first blooms, gardener watering with the enlarged can, seed pouch 2/1/1/2, can 11/12, nightlight 63s left, status `Moonpetal planted — water it tonight to grow.`
- `3-harvest.jpg` — `?shot=harvest`: night 5, Full Moon. Six RIPE glowing crops on show (Moonpetal, Starbloom, Glowberry), basket Moonpetal ×2, 34 coins, earned 24, seed pouch 1/2/1/1, calendar showing nights 1–4 done, nightlight 34s left, status `Full Moon harvest! Moonpetal sold for 12 coins (doubled).`
- `4-season.jpg` — `?shot=season`: night 7, last night — ten RIPE crops, calendar 6/7 done with night 7 current, gardener watering the final Dusk Orchids with the enlarged can, seed pouch 1/1/1/1, nightlight 18s left, status `Dusk Orchid watered — moist soil grows all night.`

Every shot shows all four judging elements: beds with crops at several growth stages, the watering can in hand, the seed + harvest inventory, and the season's moon calendar. All four were visually inspected after capture; two rounds of overlap fixes were applied and re-shot (seed-slot text vs buy button, calendar fav text vs night label, footer text clipping, sky moon colliding with the top bar).

## Determinism check

`?shot=cover&seed=7` captured twice in the same run, JPEG quality 82: byte-identical (true) on the final build and on every re-capture before it.

## Finisher pass — blind-judging defects fixed (2 Dec 2026, ~05:40 WIB)

All three blind scorers flagged the same four defects; all fixed in `game/src/render.js` and `game/src/shots.js`, then re-shot and re-verified. No concept, palette, or crop-set change.

### 1. Watering can too small → gardener + can enlarged, labelled in hand
- `drawGardener` now draws the gardener 1.55× life-size (robe, hood, and the glowing can all scaled), so the can reads at contact-sheet size.
- A floating pill `IN HAND: WATERING CAN` rides above the gardener's head (below her when she walks near the top bar), and the left-panel gauge line now reads `IN HAND • refills at dawn`.
- Verified visually in all four new shots: the big glowing can, droplets, and the pill are unmistakable in every frame.

### 2. Staged sameness → distinct status line + nightlight per shot
Each staged shot now ends on a different real action, so the status line is the game's own message for what just happened, and the night is caught at a different hour:
- `1-cover.jpg` — Night 3, First Quarter: `Moonpetal watered — moist soil grows all night.` · **52s left**
- `2-play.jpg` — Night 2, Crescent: `Moonpetal planted — water it tonight to grow.` · **63s left**
- `3-harvest.jpg` — Night 5, Full Moon: `Full Moon harvest! Moonpetal sold for 12 coins (doubled).` · **34s left**
- `4-season.jpg` — Night 7, Last Quarter: `Dusk Orchid watered — moist soil grows all night.` · **18s left** (bar turns orange-red below 30%)
- Nights/moon phases already differed across shots (2 Crescent, 3 First Quarter, 5 Full Moon, 7 Last Quarter); the nightlight values are set as a mid-night moment in `shots.js` (`world.state.timeLeft = …`), still fully deterministic.

### 3. Cover seed pouch ×0 → seeds in stock in every shot
Every staged shot now buys seeds with earned coins before the frame, so no crop ever reads ×0:
- Cover: harvested 2 Moonpetals (+12 coins), bought one seed of each crop (31 coins) → pouch **1/1/1/1**, 1 coin left.
- Play: pouch **2/1/1/2** (ends on a Moonpetal planting).
- Harvest: restocked 2 Starbloom on night 4 → pouch **1/2/1/1**, basket Moonpetal ×2.
- Season: bought Starbloom + Glowberry + Dusk Orchid on night 7 → pouch **1/1/1/1**, 3 coins left.

### 4. Bottom row empty in cover → bottom row planted
Cover night 3 plants all six bottom-row beds (Moonpetal, Starbloom, Glowberry, Moonpetal, Dusk Orchid, Starbloom); the garden reads full. One ripe Moonpetal (plot 2) stays on show with its RIPE! tag; plots 0–1 are the two beds just harvested.

### 5. "Dusk Orchid" crowding its price chip → fixed
Seed-slot names longer than 10 characters now draw at 15px instead of 16px, so `Dusk Orchid` clears the `+1 15c` buy button in every shot (visually confirmed).

## Re-shoot + re-verification (same tooling as above)

| File | Size | SHA-256 |
| --- | --- | --- |
| 1-cover.jpg | 133,983 B | `ef80c97d9bd9bcce025c5634d0d84036c7e097ad1da8f324896a63aba01285c8` |
| 2-play.jpg | 131,119 B | `c9bb2e4d527bd09123108387539a01f05739a6a1d9f7de61d23cbb7e8646b74e` |
| 3-harvest.jpg | 146,519 B | `c8fa6a4e84f84dc247a3549b55252d932e67a6a3558c0ecc8524360525bd717f` |
| 4-season.jpg | 149,358 B | `c19815f898f84bc7c69cfc1dc4ff8adb1b7e3d5182b3c289253abd633bd1bffa` |

All four under the 256 KiB cap, 1280×720. All four visually inspected after the re-shoot: the four defects above are gone in every frame, and all four criterion-1 elements (multi-stage beds, watering can in hand, seed + harvest inventory, moon calendar) remain visible in every shot.

- Determinism: `?shot=cover&seed=7` re-captured in the same run, JPEG quality 82: **byte-identical (true)**.
- Live play-test re-run (same `shoot.mjs` driver): title → Space → plant/water clicks → pause/resume → 7× N to season over → R restart, all reached live. **0 console errors, 0 failed requests, 0 responses >= 400.**
- Headless rules test re-run: **22/22 PASS, 0 FAIL** (world.js untouched by this pass).
- Local main.ts verification re-run: `MAKEFUN_OUTPUT_DIR=out node main.ts` and `...=out2` — both succeed, `out/dossier.json` (802,262 bytes, under the 1.5 MiB cap) **byte-identical across runs** (`cmp` clean).
- README: 2 description lines appended via editor (not shell); all 3 badge links still in linked form and curl-verified **HTTP 200** (main, rank, reward).

## Local main.ts verification

- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — succeeds, writes `out/dossier.json` (790,361 bytes, under the 1.5 MiB cap), copies `game/` and `screenshots/`.
- Ran twice into two output dirs: `dossier.json` byte-identical across runs.
- All three README badge URLs curl-verified HTTP 200 (main, rank, reward).
