# Fright Keys

**[👻] +1 Speed Nightmare Keyboard Escape**: a 3D multiplayer "+1 Speed" escape game for Bloxity. Every step is +1 Speed. Your
Level sets how fast you can walk. Run up the Nightmare Run, a haunted keyboard of dark halls floored with giant keycaps, and escape
past Clackjaw, Grinballs, the Maw, the Vanishing Bridge and the lava.

- Slug `fright-keys`. Three.js (Vite) client, Colyseus 0.18 server, `shared/` for the data and formulas both use.
- Local ports: server **3261** (start-local falls back up to 3267), Vite dev **5789**, test runs **3268**.
- Made after the Roblox game "+1 Speed Horror Keyboard escape" for the genre, the loop, the stage order and the HUD's layout.
  Everything players see is our own (see [Our own](#our-own)).

## Run it locally

You need Node 20 or newer. Double-click `start-local.bat`. It installs what's missing, builds the client, starts the server on
http://localhost:3261 (or the next free port up to 3267) and opens the browser. It checks `/health` says `fright-keys`, so another
game's server on the port is never opened by mistake.

Or by hand:

```sh
npm install          # installs client and server too
npm run build        # builds the client into client/dist
npm start            # server + game on http://localhost:3261
```

For development:
- Run `npm run dev:server` and `npm run dev:client`, then open http://localhost:5789.
- The dev server injects `window.BLOXITY_ENV = { env: 'local', ... }` before the game's code. This is in `client/vite.config.js` and
  applies to serve only. A production build is told nothing: Boxity tells it where it runs.
- Dev builds, or a build with `VITE_QA=1`, expose `window.__qa`. `QA=1` on the server lets that page give itself Speed, Wins, items
  and so on. Legion refuses it.

## Gameplay

### The loop
- **Every step is +1 Speed and +1 XP**, times all your boosts:
  - the daily **Streak**: x1.1 on day 1, +0.1 for every day in a row, up to x1.7;
  - rebirths;
  - the **Items Boost** of the items you carry;
  - your trail and aura;
  - Ghost Sneakers;
  - the world;
  - x2 Speed;
  - the **Friend Bonus** (+10% for every other player in the server, up to +50%).
- **XP fills your Level, and your Level is your top walking speed**: 16 studs/s at Level 1, +1.75 a Level. **Custom Speed** lets you
  walk slower.
- **Every door you pass adds Wins to your run** (x3 the first time through each rebirth). The run is yours only when you **claim**
  it: step on the glowing **gold pad** just past any door (you go home with it), or pass a world's last door. Each door in a row
  without claiming adds +10% (up to x2). Get knocked out and not revive, or leave, and the run's Wins are gone (a dropped
  connection keeps half). Wins buy upgrades, trails and items; Wins earned in total open the faster treadmills.
- **BLACKOUT:** every ~3 minutes the lights go out on the course for 30 s (everyone together): only a lantern's circle round you,
  eyes in the dark, and a run claimed in the dark pays **double**.
- **Rebirth** at Level 10, then 15, 20 and so on. Your Speed and Level start again for a multiplier that stays.
- **Clearing a world's 20th door** shows the WORLD ESCAPED card. The next world opens after enough rebirths.

### The Nightmare Run (4 worlds x 20 stages)
Each stage is a hall of its own, with its own keycap colourway, like a custom keyboard. Between two halls stands a timber wall with
an X-braced plank door in the middle. Over every door hang a STAGE N sign (its name and 1 to 5 skulls) and a Recommended Level
board. Gaps are sized for that Level: too slow and you fall short. Midnight Manor opens in the reference's order:

| # | Stage | What's in it |
|---|---|---|
| 1 | The Front Door | creaky keys, gravestone pillars, a barrier, boost arrows (nothing deadly) |
| 2 | Creaky Hall | the first gaps to jump |
| 3 | Clackjaw's Den | **Clackjaw** bursts out behind the door and chases you, lunging now and then: stumble and it has you |
| 4 | Red Laser Room | a **red laser** sweeping round its post: jump it |
| 5 | Grinball Hill | a climb; giant **Grinballs** roll down three lanes at you |
| 6 | Grin Bridge | a narrow walkway over lava; Grinballs roll **across** it, row after row |
| 7 | The Wall Maze | walls too high to jump, each with one gap, zig-zagging |
| 8 | Vanishing Bridge | a lava lake and a bridge of keys that **comes and goes**: the sign counts down, it shudders red, then drops |
| 9 | The Maw | giant **mouths** across the hall that chomp shut: run through while they're open |
| 10 | Molten Run | a **wall of lava** comes down the hall after you |
| 11-20 | Spider Nursery, Spike Ceiling, Flooded Cellar, Lava Pools, Flicker Hall, Stepping Keys, Rotten Keys, Double Maw, Spring Keys, The Last Door | the **Cable Spider** crawling round its room, spiked ceilings, the **Lava Flood** (climb a key pillar), lava pools, flickering keys, stepping keys, crumbling keys, spring keys, then everything at once |

The other worlds are the **Crimson Crypt**, the **Toxic Asylum** and the **Shadow Realm** (glowing RGB legends). Each runs through
the same kinds in its own order, harder from the start, and pays more.

### Getting caught
Touch a hazard and you're knocked out. Boxity's death screen counts down, then our own card in the middle offers three choices:
- **REVIVE** at the stage you were in: FREE every 3 minutes, otherwise 5 Gems;
- **▶ WATCH AD** for a free revive;
- **BACK TO the Foyer**.

Nothing respawns you on a timer.

### The Foyer (the lobby)
A big haunted hall floored with purple keys, its walls crowded with trinkets. Facing north from the spawn:
- **North wall:** the STAGE 1 mouth, with **TOP SPEED** on its left and **TOP WINS** on its right, the x2 WINS trophy and the TOP 3
  podium beside it, and Clackjaw asleep in an iron cage in the corner.
- **West wall:** **Mortis's ITEMS SHOP**, an alcove with a skeletal shopkeeper and a green lantern.
- **East wall:** the **Rebirth altar** and the **Upgrade bench**, with the **HIGHEST STAGE** board between them.
- **South wall:** the **WORLDS** portal, with four **treadmills** on either side.
- Beside the spawn: the FREE GIFT chest.

### Items, treadmills and the rest
- **Mortis's Items Shop** restocks every 5 minutes with six offers picked for how far you've got: 32 haunted items in 8 sets, from
  a Rusty Key to the Eye of the Void.
  - The items you carry (3, up to 6 with the Item Pouch) float round you and add their Items Boost to every step.
  - The Inventory puts items on and takes them off. "Best" carries your strongest.
- **Treadmills** run from X1 to X60 SPEED. The X2 to X12 ones open with the Wins you've earned (X8 and X12 also want rebirths, like
  the reference's "needs rebirths" treadmill). X35 and X60 cost Gems.
- **Upgrades:** Ghost Sneakers, Shadow Serum, Spell Book, Spring Boots, Long Legs, Lucky Bone, Item Pouch.
- **Trails** cost Wins and **auras** cost Gems.
- **Free rewards:** quests (always a next goal), 5 daily quests, a 7-day daily reward, free playtime gifts up to 2 hours, a lucky
  wheel spin every 7 minutes, and codes (FRIGHTKEYS, SPOOKY, MIDNIGHT, GRINBALL, CLACKJAW, BLOXITY, LEGION).
- **Boosts for Gems:** x2 Speed, x2 Wins, Speed packs, and a SKIP for the stage you're in. A rewarded ad can also give a SKIP or
  x2 Speed.
- **No in-app purchases.** Gems are earned in the game.

## Bloxity integration

The answers and where everything lives are in `BLOXITY_CODE_METADATA.md`. In short:
- **One wrapper**, `client/src/bloxity.js`. It holds the only `onUserChanged` subscription, and the environment helper `env()`
  builds every Boxity URL from what Boxity tells the page.
- **Startup:** the SDK is loaded by script tag from `https://sdk.bloxity.io/v1/legion-sdk.min.js` before the game's code. `init` runs
  with the slug, then `registerFeature('emotes')`, `ads.onBreakStart`/`onBreakEnd`, `ads.declareScreens` and `leaderboard.define`.
- **Leaderboards:** `wins` (sum, weekly), `speed` (best, all time) and `stage` (best, weekly), reported by the server from
  server-owned state.
- **Death screen:** `deathScreen.show()`; our Respawn waits for its countdown and only respawns on `respawn() === true`.
- **Ads:**
  - Rewarded ads (`revive`, `skip-stage`, `x2-speed`) are verified by the server.
  - Screens declared: `panel`, `results` (WORLD ESCAPED) and `gameplay` (no banners: the developer's choice).
- **Multiplayer:** `net.resolveEndpoint('fright-keys')` and a new Client on every connect, with a backoff. `?roomId=` joins that
  room. Party play and CrazyGames instant join are automatic: rooms of 16, nobody ever moved.
- **Identity:** the server verifies the token with `/v1/auth/game-token/verify` and adopts `carriedFrom` guest progress.
- **Chat, avatars, settings:** chat bubbles over heads; avatars from every accessory slot, the character kit and custom
  characters; settings listeners.
- **Deploy** (`.github/workflows/deploy.yml`): prod always, stage as well when its token is set, in separate matrix jobs.

## Controls

| Action | Keyboard / mouse | Controller | Touch |
|---|---|---|---|
| Run | WASD / arrows | Left stick | The stick |
| Jump | Space | A | JUMP |
| Dash / sprint on a treadmill (hold) | Shift, F, Enter | RT, LT or X | DASH |
| Revive (death card) / use (a prompt: the Items Shop, the altar, the bench) | E | Y | The card's buttons, the prompt |
| Back to the Foyer (death card) / home | R | L3 | The card's button |
| Camera | Drag, wheel | Right stick | Drag, pinch |
| Inventory / Upgrades / Teleport / Wheel / Quests / Shop / Sound | J / U / T / C / Q / G / M | D-pad to the HUD, A to press | The buttons |

P is never bound: it's Boxity's pause menu on CrazyGames.

## Sound

Everything is synthesised. The music is rendered once into loops in the background (OfflineAudioContext) and cross-faded by
intensity. No audio nodes are built per note while playing.
- **The Foyer: "Mortis's Lullaby".** A minor waltz at 84 BPM: music box, celesta, a dark pad, distant chimes, a little vinyl
  crackle.
- **The Nightmare Run: "Nightmare Run".** E minor at 116 BPM: pizzicato strings, timpani, a choir pad, a bell motif. While Clackjaw
  or the molten wall is close it adds a heartbeat, faster stabs and a riser.
- **An ambient bed on the course:** wind through the halls, creaks, faint whispers.
- **Effects:**
  - Clackjaw's screech, the Maw's chomp, iron gate slams, lava bloops.
  - Music-box chimes for Wins.
  - A clack as each key under you goes down.

## Graphics and performance

Matte only: Lambert and unlit materials, no reflections, environment maps, bloom or post-processing. The house light rig
(hemisphere 1.1, ambient 0.45, sun 1.5, PCFShadowMap, NoToneMapping) is tinted by each world's mood. Indoors there is a dark haze down
the halls.
- Each hall's walls, beams, wainscot and timber doors are merged per material. The keycap floor is instanced per chunk, and chunks
  out of view are skipped.
- **The keys under you:** each key under a foot goes down on its own spring and bounces back up. Runners stand on the pressed
  key's top, so feet never sink into it. Only the moving keys go to the shader (up to 24, yours first).
- **Wall decor:** 16 canvas-drawn trinkets in one atlas, batched into a single draw and culled per stage. Candle flicker runs in the
  shader.
- **Hazards:** each kind is pooled and instanced: Grinballs, Maw jaws and teeth, gate bars, lanterns, lava planes.
- **Monsters:** Clackjaw (3.8k triangles, 1.9k on Low) and the Cable Spider (4.2k) animate in their vertex shaders.
- **Floating items:** one InstancedMesh per shape, drawn only when someone carries one. 96 items over all 24 shapes add about 16
  draws.
- **Shaders:** every one is warmed behind the loading screen; the program count stays constant during play.
- **Weak devices:** phones and weak PCs start on Low (fewer decals, simpler props and meshes, one music loop per song). When the
  frame rate drops, the resolution drops first, then the quality.

Measured with `tests/perf.mjs` in headless Chrome on Intel UHD integrated graphics (2026-11-27, final build). The weak laptop and the
phones are simulated: CPU throttled 4x, Low quality, the phones with touch at 2x. Other programs (a browser, an editor) were running on
the PC, so these are on the low side.

| Device | Running the course | Clackjaw's chase | Grin Bridge | Spawn | CPU work / frame |
|---|---|---|---|---|---|
| Desktop 1920x1080, High | 72 FPS | 68 FPS | 72 FPS | 71 FPS | 2.2-2.5 ms |
| Desktop 1600x900, Medium | 82 FPS | 71 FPS | 108 FPS | 75 FPS | 1.5-2.5 ms |
| Weak laptop 1366x768, Low, CPU 4x | 83 FPS | 35 FPS | 52 FPS | 58 FPS | 7.5-17.7 ms |
| Phone 844x390, Low, CPU 4x | 55 FPS | 32 FPS | 40 FPS | 64 FPS | 10-16 ms |
| Phone 390x844, Low, CPU 4x | 34 FPS | 28 FPS | 25 FPS | 30 FPS | 15-26 ms |

A back-to-back run on the same PC (same day, interleaved) with the art from before the realism pass: the new graphics cost about
15% more CPU time per frame on the throttled devices (roughly 2 ms at 4x), mostly during chases; the see-through window costs
nothing measurable. The first build (before the realism pass and the new features) measured 66-137 FPS on the same simulated devices
earlier the same day.

## Testing

| Script | What it checks | Result |
|---|---|---|
| `npm --prefix tests run server` (`server.test.mjs`) | Headless: the whole loop and its guards over the network (steps, the move guard, treadmills, doors and Wins, deaths and revives, Items Shop stock limits, upgrades, rebirth, worlds, the Streak, saves) | 102 passed, 0 failed |
| `economy.mjs` | Pacing of a new player over 25 simulated 30-minute runs (buys items from the restocking shop) | first rebirth at ~13 min, the next world at ~27-30 min |
| `passable.mjs <world>` | The autopilot clears every stage at its Recommended Level, revived on a death | all 80 stages passed (4 worlds x 20). Midnight Manor: at most 1 death on a stage (the red laser, the flood) |
| `smoke.mjs` | Join, music loops, Speed per step, SKIP, the death card, revive, the Boxity SDK calls (slug, emotes, boards, screens, the death-screen countdown, ad breaks, the results screen) | 18 / 18 |
| `autopilot.mjs` | The loop end to end on the autopilot, then a run in each other world | 21 / 21 (stepping, doors, a death and a revive, the Treadmill stop, Custom Speed, a run through a door in each world, no snaps) |
| `prod.mjs` | The production build with real input only: HUD, running, a door, a knock-out, revive, Custom Speed, a code, an upgrade, walking to Mortis and buying an item, every menu, the treadmill, the daily reward, touch on a phone | 50 / 50 |
| `screens.mjs` | Every screen at 390x844, 360x800, 375x667, 844x390, 1280x720, 1920x1080, 1366x768 and more: overlaps, cut-offs, the Boxity corner | clean at 13 sizes (a 2 px counter overlap at 1366x768 fixed and re-checked) |
| `perf.mjs` | Frame rates: desktop, a weak laptop (CPU 4x, 1366x768, Low), phones (touch, Low, CPU 4x) | see the table above |
| `horror-look.mjs`, `hazard-look.mjs`, `items-look.mjs` | Screenshots of the halls and Foyer, every hazard in action, every item | no console errors |
| `covers.mjs` | Renders the two store covers from the game | `covers/` |
| `setup-page.mjs` | Writes `bloxity-setup.html` | |

Run a browser suite with `node tests/<name>.mjs`; `TEST_PORT`, `VITE_PORT` and `OUT_DIR` move it. Run them one at a time: they
share the test ports.

## Project layout

| Folder | What it is |
|---|---|
| `client/` | Vite + Three.js client |
| `server/` | Colyseus server: `RunRoom.js` (the `run` room: steps and guards, doors, deaths and revives, the Items Shop, upgrades, rebirths, quests, rewards, bots), `bloxity.js` (token verify, rewarded-ad verify, leaderboards, profile stats), `profiles.js` (MongoDB on Legion, guest progress), `legion-room-reporter.js` (Open Rooms) |
| `shared/` | `config.js` (the economy, worlds, keyways, items and the shop's stock, treadmills, quests, codes, `LEADERBOARDS`), `stages.js` (every kind of stage and its timing), `world.js` (the Foyer's layout and the course), `physics.js` |
| `tests/` | The suites above |
| `tools/` | `local-port.mjs`, the port picker `start-local.bat` uses |

Client files:

| File | What it holds |
|---|---|
| `main.js` | Boot, your runner, judging the hazards, the death screen, the network, the camera, input, the autopilot |
| `world.js`, `lobby.js`, `decor.js` | The halls and doors, the Foyer, the wall trinkets |
| `stagefx.js`, `monster.js`, `spider.js`, `grinball.js`, `maw.js`, `lava.js` | The moving hazards and the monsters |
| `keycaps.js` | The instanced keycap floor: per-key colourways, glowing legends, the keys going down underfoot |
| `ui.js`, `index.html`, `icons.js` | The HUD, panels, death card, drawn icons and item art |
| `pals.js` | The floating items |
| `audio.js`, `fk-sound.js`, `asmr.js` | Music, horror effects, key clacks |
| `bloxity.js`, `avatar.js`, `chars.js` | The Boxity SDK, avatars, name tags |

The race (`arenaview.js`, `server/src/Match.js`, `shared/arena.js`) and the Team Battle come from the game this was forked from. Both
are switched off (`CFG.race = 0`, `CFG.battle = 0`).

## Deploying (prod + stage)

`.github/workflows/deploy.yml` deploys every push.
- `main` goes to the production channel and `dev` to the playtest channel. Every push goes to prod, and to stage too once the repo
  has `LEGION_DEPLOY_TOKEN_STAGE`. A manual run (Actions → Run workflow, `target`: staging or prod) deploys any branch to one platform.
- The platforms are separate matrix jobs (`fail-fast: false`). A staging job reads only the stage token. There is one client build
  with no environment baked in. Server images are tagged per platform.
- Repository secret: **`LEGION_DEPLOY_TOKEN`** from hosting.bloxity.io. Optionally **`LEGION_DEPLOY_TOKEN_STAGE`** from
  hosting.stage.bloxity.io.
- After the first run, make the GHCR package `fright-keys-server` public once, or Legion can't pull it.

Repository: https://github.com/asivixlp44-cmyk/fright-keys (branch `main`). Every push to `main` deploys to
https://fright-keys.play.bloxity.io. `bloxity-setup.html` has every field of Bloxity's Create New Game form with copy buttons,
and the two covers.

Play stats are at `GET /api/stats?key=<stats key>&days=7` on the host. The key is in `server/STATS_KEY.local.txt` (git-ignored);
only its SHA-256 is in the code.

## Our own

The reference gave the genre, the loop, the stage order and the HUD's arrangement. Everything players see is made for this game:
- the name;
- the worlds and every stage name;
- Clackjaw, the Cable Spider, the Grinballs, the Maw, the Vanishing Bridge and the molten wall;
- Mortis and his 32 items;
- the wall trinkets, the halls and the Foyer;
- the music and the sounds;
- every word on screen.

The reference's decorations (characters from other games) are not used anywhere.
