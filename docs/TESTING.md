# Testing

## Automated tests

```powershell
npm test
```

64 tests in six files:

| File | Covers |
| --- | --- |
| `physics.test.js` | Tunnelling at very high speed, net contact, heavy spin, bounce limit, trajectory solver |
| `rules.test.js` | Scoring, deuce, serve rotation, lets, best of 3/5/7 |
| `match.test.js` | Complete simulated matches, long rallies, shot quality, legal serves |
| `progress.test.js` | Shop, equipment, coins, XP, achievements, saving and loading, career, tournaments, all drills |
| `arabic.test.js` | Arabic text exists for all game content |
| `difficulty.test.js` | A simulated person finds Easy winnable and Expert very hard |

## Phones and tablets

With `npm run dev` running in another terminal:

```powershell
npm run test:mobile
```

It opens an installed Chrome or Edge as 11 phones and tablets (360x640 to 1180x820, portrait and landscape) and uses real browser touch events: scrolling menus, serve sliders and strips, serving, joystick plus button, swipe, a live rally, pause and sound. All 11 pass. This is Chromium on a PC, not Safari or a real device.

## Balance reports

```powershell
npm run balance:human
```

```powershell
npm run balance hard expert attacker defensive 6
```

## Browser checks done

Chromium in the desktop app, using the real game.

| Check | Result |
| --- | --- |
| 1920x1080, 1366x768, 1180x820, 820x1180, 844x390, 390x844: every screen and the match HUD | No overlapping or off-screen controls, no control under 44 px, no sideways scrolling |
| Keyboard and mouse: serve, hit, defend, shot, spin, camera, mute, pause, resume | Pass |
| Rebinding a key and restoring defaults | Pass |
| Touch gestures: tap, four swipes, hold, two-finger camera, joystick plus button together | Pass with real browser touch events (`npm run test:mobile`) |
| Left-handed touch layout | Pass |
| Rotating during a match | Score and layout kept |
| Pause, restart, reload and *Resume match* | Pass |
| Buy, equip, and saved to storage | Pass |
| Practice drill and a full tournament to the trophy | Pass |
| Production build with the server stopped | Pass: with the server stopped, the game starts and a match can be played |

To repeat the layout checks, run `await import('/tests/browser-helpers.js')` in the browser console on the dev server, then `await auditAll()` for every screen, or `audit()` for the current one. `tick(condition)` fast-forwards a match.

## Not verified

- Real phones and tablets: touch feel, frame rate, heat, notches, Safari and iOS sound behaviour
- Firefox and desktop Safari
- A physical gamepad
- 60 fps: the test browser was limited to about 30 fps. On integrated Intel graphics at 1366x768 it measured about 29 fps on Low, 24 on Medium and 16 on High
- Installing from the browser's install prompt
- Screen readers

## Suggested check on a real phone

1. Play a full match in landscape, then portrait. Rotate during a rally.
2. Swipe from the screen edges and check that system gestures do not interrupt play.
3. Switch to another app and back. The match should be paused.
4. Turn on *Show FPS* in Settings and compare the three graphics presets.
5. Install the hosted build, switch on airplane mode, and start it.
