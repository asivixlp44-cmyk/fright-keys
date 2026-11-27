---
game: Fright Keys
slug: fright-keys
canDie: true
hasScore: true
multiplayer: true
hostedOnBoxity: true
roomSize: 16
gameplayAds: false
inAppPurchases: false
---

# Fright Keys: Boxity integration notes

Answers from the developer (2026-11-27):

- **canDie: true.** These knock the player out on the Nightmare Run (the haunted keyboard course):
  - Clackjaw (the chaser) and the molten wall (the Molten Run's chaser);
  - the red laser;
  - Grinballs (rolling down Grinball Hill, and across the Grin Bridge);
  - the Maw (a giant mouth that chomps shut);
  - the Vanishing Bridge dropping from under you;
  - the Cable Spider (walking round its room);
  - spiked ceilings and falling skull lanterns;
  - the lava (pits, lakes, the Lava Flood) and each world's own (crypt magma, toxic sludge, void plasma).

  A knock-out opens `Legion.SDK.deathScreen.show()` and the game's own death card in the centre of the screen (`#revive` in
  `client/index.html`, `reviveShow` in `client/src/ui.js`). The card has three buttons:
  - **REVIVE at Stage N.** FREE once every 3 minutes, else 5 Gems.
  - **▶ WATCH AD.** A rewarded ad (`revive`) for a FREE revive, shown only while `ads.isAvailable()`.
  - **BACK TO the Foyer.**

  Every button stays greyed out under Boxity's countdown, and respawns only when `death.respawn()` returns true. Nothing respawns the
  player on a timer.
  - A short cinematic (about 1 s) plays first; the card comes up after it (the death screen is shown at once).
  - REVIVE keeps your run's unclaimed Wins; BACK TO the Foyer (or the offer running out) loses them.
  - The server keeps the revive on offer for 120 s while the card is up. After that only BACK TO the Foyer is left.
  - A rebirth or a world switch while knocked out calls `deathScreen.hide()`.
  - Boxity's "Reset Character" (`respawn_request`) still sends a living player straight back to the Foyer.
- **hasScore: true.** Three boards, declared in `shared/config.js` (`LEADERBOARDS`).
  - The client calls `leaderboard.define()` right after init.
  - The server reports scores from server-owned state (`server/src/bloxity.js` `queueScore`, `server/src/RunRoom.js`) and batches them
    every 15 s.

  | id | label | order | mode | format | reset |
  |---|---|---|---|---|---|
  | `wins` | Wins | desc | sum | compact | weekly |
  | `speed` | Top Speed | desc | best | compact | none |
  | `stage` | Highest Stage | desc | best | number | weekly |

  When each one is reported:
  - `wins`: every Win as it becomes yours (a run claimed on a gold pad or at a world's last door, rewards, quests, codes).
  - `speed`: once a second, only when the player's top Speed has gone up.
  - `stage`: when a door is passed further than ever before, counted across the worlds (Stage 1 of the Crimson Crypt is 21: a world
    has 20 stages).

  Only `legion_` identities are reported. The in-game TOP SPEED / TOP WINS / HIGHEST STAGE boards in the Foyer show the server's own
  top 10; the Leaderboards panel's button opens Boxity's panel (`leaderboard.open('wins')`).
- **Gameplay banners: off.** The screens declared:
  - `panel`: Shop, Items Shop, Inventory, Upgrades, Quests, Daily, Playtime gifts, Wheel, Rebirth, Teleport, Worlds, Leaderboards,
    Codes, Settings, Stats.
  - `results`: the WORLD ESCAPED card when the last door of a world is passed.
  - `gameplay`: declared with no banners.

  There is no start menu and no lobby screen: the player lands straight in the Foyer.
- **No in-app purchases.** Everything costs Wins or Gems earned in the game, so there is no Gems purchase and no webhook.
- **Rewarded ads:**
  - `revive`: a FREE revive on the death card.
  - `skip-stage`: a FREE SKIP of the stage you're in.
  - `x2-speed`: x2 Speed for 10 minutes.

  Each is offered only while `ads.isAvailable()`. The server checks every token with `POST {BLOXITY_API_URL}/v1/ads/reward/verify`
  before granting anything (`onAdRevive`, `onAdSkip`, `onAdX2`).

Where things live:

- **Client SDK wrapper:** `client/src/bloxity.js`. It holds:
  - the only `onUserChanged` subscription;
  - the environment helper `env()` (every Boxity URL is built from what Boxity tells the page; prod when nothing is told);
  - avatar slots, the character kit and custom characters;
  - chat, ads, the death screen, leaderboards and settings.
- **Avatars:** `client/src/avatar.js`.
  - It draws every slot from `avatar.getAccessorySlots()`.
  - It uses the platform character kit when `character.canDress` is true.
  - It loads custom characters from `avatar.getCharacterFor`, and takes skins from `avatar.getSkinTextureUrlFor`.
- **Server:** `server/src/bloxity.js` handles:
  - identity: `POST /v1/auth/game-token/verify`, with `carriedFrom` guest progress;
  - rewarded-ad verification;
  - the leaderboards report;
  - profile stats (Highest Stage, Wins, Top Speed, Rebirths, Items Bought, Times Caught, Worlds Escaped, Playtime).

  Guest progress adoption is in `server/src/profiles.js` (`adoptGuestProgress`). Open Rooms come from
  `server/src/legion-room-reporter.js` (`installRoomReporter()` after `listen`).
- **Matchmaking:** `client/src/main.js` `serverEndpoint()` resolves a pod with `Legion.SDK.net.resolveEndpoint('fright-keys')` on every
  connect.
  - It builds a new Client each time and retries with a backoff for up to a minute.
  - No socket ever opens to `fright-keys.host.bloxity.io`.
  - A `?roomId=` joins that room through its pod's relay first (`{playUrl}/v1/dir/fright-keys/list`), else normal matchmaking.
- **Chat:** with Boxity chat, each player's latest line shows over their head, found by their Boxity id (`PlayerState.bx`).
- **Emotes:** `game.registerFeature('emotes')` runs right after init. `play_emote` plays on your avatar and is relayed to the room.
- **Ad breaks:** `ads.onBreakStart` stops the frame loop and suspends the audio; `onBreakEnd` resumes both.
- **Party play / CrazyGames instant join:** automatic. The SDK is loaded by script tag from `https://sdk.bloxity.io/v1/legion-sdk.min.js`
  before the game's code, every connect goes through `net.resolveEndpoint` then `joinOrCreate`, the room's `maxClients` is 16, and
  nobody is ever moved to another room. P is never bound (Boxity's pause menu on CrazyGames).
