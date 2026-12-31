# Development progress

| Area | Status |
| --- | --- |
| Ball, table, net, racket and spin physics | Done, automated tests |
| Rules and scoring | Done, automated tests |
| Shots, serves, equipment effects | Done, automated tests |
| AI: 6 styles, 4 difficulties | Done, balanced against a simulated person |
| Rendering: players, rackets, 5 venues, effects, 5 cameras | Done, procedural |
| Yassin character, lifelike opponents, name flag | Done |
| Realistic surfaces, reflections and film-style finish | Done on Medium and High; simpler on Low |
| Arabic interface (right-to-left, default) and English | Done, automated tests |
| Quality presets and adaptive resolution | Done, needs real-device tuning |
| Keyboard, mouse, touch, gamepad | Done; gamepad and real touch hardware untested |
| Sound and music | Done, synthesised |
| Shop, racket lab, customisation | Done |
| XP, coins, achievements, challenges, daily reward | Done, automated tests |
| Quick match, career, tournament, practice | Done |
| Saving and resuming a match | Done, on this device only |
| Installable offline app | Done; see docs/TESTING.md |
| Cloud sync, online play | Not started, needs a backend |

## Notes from development

- **Difficulty was retuned late.** Early balancing compared AI with AI only. A simulated person with normal assists beat Expert 11-0, because the player's assisted shots were far steadier than the AI's. The AI is now more consistent, stretched shots and very long rallies cause more errors for both sides, and `difficulty.test.js` guards the result.
- Esc in the pause menu used to pause again immediately. Fixed.
- Opponents no longer wear a shirt that looks like yours.
- A serve press made just before serving is allowed is now remembered instead of ignored.
