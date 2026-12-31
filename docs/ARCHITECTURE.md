# Architecture

```
src/
  core/       constants, vector maths, seeded random numbers, event emitter
  physics/    ball flight, table/net/racket collisions, trajectory prediction and solver
  gameplay/   shots, scoring, referee, athletes, shot planner, MatchSim (the whole match, no graphics)
  ai/         styles, difficulties and the AI controller
  input/      InputManager (devices to intents) and HumanController (intents to swings, assists)
  render/     Three.js scene: table, players, rackets, venues, effects, cameras, quality
  audio/      synthesised sound effects, crowd and music
  data/       items, profile and progress, saving, settings
  modes/      opponents, career, tournaments, practice drills
  ui/         HUD, screens, styles
  Game.js     connects one MatchSim to graphics, sound and HUD
  main.js     start-up
```

`MatchSim` knows nothing about the browser. The game, the demo behind the menu, the tests and the balance scripts all run the same code.

## Coordinates and units

Metres, seconds, radians. `x` is across the table, `y` is up, `z` runs along the table. The player is at `+z`, the opponent at `-z`. The table is 2.74 x 1.525 m, 0.76 m high; the net is 15.25 cm.

## Physics

- Fixed 240 Hz steps, independent of the frame rate, with smaller sub-steps for fast balls.
- Swept collision tests for the racket, table and net, so fast balls cannot pass through.
- Gravity, drag, Magnus force and spin decay. Bounces use a hollow-sphere impulse model with friction, so spin changes the bounce angle and speed.
- The rebound off the table is limited to about 60 degrees so extreme spin stays playable.
- A small purpose-built solver is used instead of a general physics library: the game needs one ball with precise spin, not many rigid bodies.

**How a shot works.** The planner picks a target and spin, finds a trajectory that clears the net, and works out the racket angle and speed that would produce it. The swing then happens as a real collision with the rubber's real properties. A misread spin or poor timing therefore makes the shot go wrong physically.

## Difficulty

`src/ai/profiles.js` holds every tuning value. The AI sees the ball after a reaction delay and with noise. It never reads the player's input. After changing it, run `npm run balance:human`, which plays a simulated person through the real controls. AI-against-AI results (`npm run balance`) do not show how hard the game feels, because the AI does not get the player's assists.

## Saving

`SaveManager` in `src/data/Storage.js` keeps settings and the match in progress in LocalStorage. The profile is written to both LocalStorage and IndexedDB, and the newest valid copy is loaded, so losing one does not lose progress. Match history is in IndexedDB. Both stores use the same adapter interface.

**There is no cloud sync.** To add it you would need a backend with accounts, an adapter with the same `load` / `save` / `remove` methods, and a rule for conflicts between devices. Coins should then be checked on the server, since local saves can be edited.

## Offline

`vite.config.js` writes `dist/sw.js` during the build with the list of all built files. The service worker is only active in production builds.

## Adding content

- **Item:** add an entry to `src/data/items.js`. The shop, lab, thumbnails and 3D preview pick it up.
- **AI style or difficulty:** add it to `src/ai/profiles.js`.
- **Drill:** add it to `src/modes/practice.js`.
- **Venue:** add a builder to `src/render/Environments.js`.

## App stores

The build is a static folder with relative paths, so a wrapper such as Capacitor (iOS, Android) or Tauri/Electron (desktop) can load `dist/` directly. No wrapper is included. Bluetooth, vibration and full-screen behaviour would need testing in each.

## Characters, flag and venues

- `render/HeroModel.js` loads `public/models/yassin.glb` (a copy of `Character/Exports/character.glb`; the `Character/` folder itself is never changed). A hidden built-in player works out each pose and the skeleton follows it, so timing and racket contact stay exact. If the file cannot load, the built-in player is used.
- To update the character, export again and copy the new file over `public/models/yassin.glb`. Keep the bone and material names.
- Opponents have `look.model: 'rival'`: the same body, with a head from `render/Face.js` and colours chosen from their seed.
- `render/Flag.js` draws the flag. Change `FLAG_TEXT` to change the words.
- `render/surfaces.js` makes matching colour, relief and roughness maps from one height field. `render/Post.js` adds bloom, colour grading, vignette and grain on Medium and High.
- `Stage.reflect()` captures each venue so floors and table reflect its own lamps.
- Low uses smaller, flat textures with no shadows or finishing effects.

## Languages

- The code is written in English. `ui/i18n.js` translates every text and label as it enters the page and switches to right-to-left; `ui/ar.js` holds the Arabic text (exact phrases, plus rules for phrases with numbers or names).
- Arabic is the default. Settings > Language offers English.
- When you add text, add its Arabic to `ui/ar.js`. `tests/arabic.test.js` fails if an item, achievement, shot, opponent or drill has none, and `auditAll()` lists untranslated text on every screen.
- The match display keeps its physical sides in both languages, so the shot buttons stay under the right thumb.
