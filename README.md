# Ultimate Ping Pong 3D

A 3D table tennis game that runs in the browser on computers, tablets and phones, and can be installed as an app that works offline. Built with Three.js and plain JavaScript modules. The player is your own **Yassin** character; the venues, surfaces, sounds and music are generated in code, so there are no other art files.

**Play it:** https://wesamelsayed2023.github.io/Yaseen-ping-pong-3d/ (published automatically from `main`)

**Language:** Arabic by default, English in Settings > Language.

**Look and feel:** opponents share the realistic body with their own sculpted faces, hair, skin and outfits. Venues use surfaces with real relief (wood, brick, vinyl, concrete, grass), true reflections and film-style colour. A flag reading **ياسين وسام** waves behind the opponent in every venue.

## Install and run

You need [Node.js](https://nodejs.org) 20.19+, 22.12+ or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:5173.

To play on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address it prints. Installing the app and offline play need HTTPS (or localhost), so use a hosted build for those.

## Build and publish

```powershell
npm run build
```

```powershell
npm run preview
```

`npm run build` writes the finished game to `dist/`. It is a static site with relative paths: upload the folder to any HTTPS host. `npm run preview` serves that build at http://localhost:4173.

## Install as an app

- **Chrome / Edge:** the menu shows *Install app* when the browser allows it.
- **iPhone / iPad (Safari):** Share, then *Add to Home Screen*.

## What is in the game

- **Modes:** quick match, 20-opponent career in 5 leagues, 4/8/16-player tournaments, 8 practice drills
- **Opponents:** 6 playing styles and 4 difficulties
- **Rules:** official scoring, deuce, lets, serve rotation, best of 3, 5 or 7
- **Shots:** forehand and backhand drive, loop, counter, smash, push, chop, block, defend, lob and a special
- **Serves:** 11 spins and several techniques, with adjustable spin, power, direction, depth, racket angle and toss
- **Progress:** coins, XP, shop, racket lab, player customisation, 25 achievements, daily rewards and challenges, statistics
- **Settings:** graphics presets with adaptive resolution, assists, key rebinding, touch layout, sound

## Good to know

- Progress is saved **on this device only**. There is no account and no cloud sync. Clearing browser data erases it.
- The game has been tested in a desktop browser with emulated screen sizes and simulated touches, **not yet on physical phones or tablets**. See [docs/TESTING.md](docs/TESTING.md).

## Documentation

| File | Contents |
| --- | --- |
| [docs/CONTROLS.md](docs/CONTROLS.md) | Keyboard, mouse, touch and gamepad controls |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the code is organised, physics model, saving, adding content |
| [docs/TESTING.md](docs/TESTING.md) | Automated tests, manual checks, what has and has not been verified |
| [PROGRESS.md](PROGRESS.md) | What is done |
| [TODO.md](TODO.md) | What is left |
