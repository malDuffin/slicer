# Slicer

Physics-based mesh slicing game. Cut objects in **Static Slice** campaign mode, or play **Fifty-Fifty** volley: objects are thrown over a wall and you try to split them down the middle.

First prototype video (31 August 2026): [watch on X](https://x.com/FaceForGames/status/2094558529658978515)

This prototype is documented with the Face For Games projects. It is not listed on [FaceForGames.com](https://FaceForGames.com).

## Documentation

| Document | Purpose |
| --- | --- |
| [AGENTS.md](./AGENTS.md) | Instructions for any AI agent working on this codebase |
| [docs/GAME_DESIGN.md](./docs/GAME_DESIGN.md) | Design, mechanics, current prototype versus intended direction |
| [roadmap.md](./roadmap.md) | Done, next, later |

## Run

```bash
npm install
npm run dev
```

Open the app on port 8080.

## Build

```bash
npm run build
```

This produces a production bundle and runs database migrations used by the optional sign-in stack.

Preview a production build:

```bash
npm run preview
```

## Test

```bash
npm test
```

That command runs the Node tests under `scripts/`. They cover branding and PWA helpers, not gameplay.

Other checks:

```bash
npm run lint
npm run typecheck
```

With the dev server running, optional browser scripts can load the page:

```bash
node scripts/browser-smoke.mjs
node scripts/slice-qa.mjs
```

## Modes

- **Static Slice**: 40-level campaign. Slice glued assemblies into the goal number of pieces.
- **Fifty-Fifty**: objects fly at you over a wall. One swipe, then share percentages.

WebXR (AR/VR), Rapier / Box3D / Ammo / Havok physics, GLB upload, and Polyfork random models are in settings.

## Controls

Desktop and mobile:

- Swipe or drag across an object to cut it. In Static Slice the default is a through-cut: the swipe has to leave the far side of a part.
- Switch to Orbit to rotate and zoom the view. The camera also auto-orbits while you are idle.
- Keyboard: `C` cut, `V` orbit, `W` cycle look (wire, solid, both), `R` retry, `Escape` close a sheet or return to the menu.

WebXR:

- Point: extend the index finger (hands) or hold the trigger (controllers) to fire a laser that cuts on contact.
- Sword: a blade in the hand or on the controller grip. Swing it through a piece to cut.
- An in-world HUD covers weapon, floor height, smash, retry, and (in Static Slice) next level.

Fifty-Fifty uses the same cut input. After a throw, one swipe is the intended play. The next object is thrown automatically after the split result, or you can press Throw again.

## Sign-in and saves

Play does not require an account. Sign-in is optional and is not used by the game loop. Campaign unlocks and stars, plus a few settings, are stored in the browser (`localStorage`).

## Privacy

This prototype does not request the webcam or microphone. WebXR hand and controller poses stay in the browser session. If camera, microphone, or other tracking is added later, that data must stay on the device, and pointer, touch, and keyboard fallbacks must remain.
