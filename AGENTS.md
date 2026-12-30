# Agent instructions

This file is for any AI coding agent working on this repository (Cursor, Grok, Claude, Codex, and others). GitHub is the source of truth.

## Required reading

Before changing the game, read **[docs/GAME_DESIGN.md](./docs/GAME_DESIGN.md)**. It describes the concept, what the prototype implements today, and open questions for Mal Duffin (owner). Also read **[roadmap.md](./roadmap.md)**.

## Project purpose

Slicer is a browser prototype of a physics-based mesh slicing game with two modes:

1. **Static Slice**: a 40-level campaign. Cut furniture and block assemblies into a target number of pieces, within a cut budget and sometimes a time limit.
2. **Fifty-Fifty**: objects are thrown over a wall towards the player. The player tries to slice them as close to half as possible. The split is scored by volume.

The page title in the app is **Slice**. The repository and README use **Slicer**. The volley mode is labelled **Fifty-fifty** in the menu.

This prototype is not listed on FaceForGames.com. Do not describe it as a site title, and do not invent an accessibility purpose for it. Face For Games builds browser games that can use face tracking, hand tracking, a single switch, and sometimes voice. Those studio rules still apply if such inputs are added here later: tracking stays on the device, and fallback inputs stay available.

## Setup and verification

```bash
npm install
npm run dev
```

The dev server listens on port 8080.

```bash
npm run build
npm run preview
npm run lint
npm run typecheck
npm test
```

`npm test` runs Node tests in `scripts/` (branding and PWA helpers). It does not play the game.

After a gameplay or rendering change, run the app and check both modes from the main menu: Static Slice and Fifty-fifty. Optional Playwright helpers, with the server already up:

```bash
node scripts/browser-smoke.mjs
node scripts/slice-qa.mjs
```

Do not treat a passing smoke script as proof that cutting, scoring, or XR still work. Exercise those paths yourself when you change them.

## Architecture

The app is a TanStack Start + React + Three.js project. Gameplay lives under `src/components/slicer/`.

```
src/
  routes/index.tsx              Home route. Client-only load of SlicerApp.
  routes/login.tsx              Optional sign-in. Play works as a guest.
  routes/__root.tsx             Document head. App name "Slice".
  components/slicer/
    SlicerApp.tsx               Canvas, XR wrapper, physics world, overlays.
    Scene.tsx                   Lights, ground, pieces, volley wall, cameras.
    Overlay.tsx                 Menu, HUD, settings, level map, results.
    store.ts                    Zustand game state, campaign save, prefs.
    types.ts                    Piece, tools, look modes, physics engines.
    levels.ts                   Forty campaign levels and star rules.
    objects.ts                  Built-in furniture catalog and custom models.
    cut.ts                      Apply a plane cut to one piece or a swipe.
    clip.ts                     Mesh split, volumes, swipe planes, hulls.
    volley.ts                   Throw aim, wall geometry, bulky-mesh filter.
    PointerSlicer.tsx           Mouse and touch swipe cutting.
    HandBlade.tsx               XR hands and controllers. Point laser or sword.
    HandLaser.tsx               XR laser beam cutting.
    HandSword.tsx               XR sword cutting.
    PieceBody.tsx               Render a piece and bind its physics body.
    glue.ts / Glue.tsx          Weld neighbouring catalog parts (Box3D only).
    support.ts                  After a cut, drop parts that no longer rest on the floor.
    glb.ts                      Parse uploaded or downloaded GLB/GLTF.
    polyfork.ts                 Fetch a random Polyfork model.
    paint.ts                    Per-piece display geometry after cuts.
    simTime.ts                  Slow-motion time scale for Fifty-Fifty.
    audio.ts / music.ts         Slice sounds and a generated music loop.
    physics/                    Engine switch: Box3D, Rapier, Ammo, Havok.
    box3d/                      Default Box3D world and bodies.
    fx/                         Trails, bursts, bullet-time camera, face-bonk.
  lib/auth/                     Optional Better Auth. Not used by gameplay.
  lib/multiplayer/              Unused P2P helper. Not wired into the game.
  lib/db.ts                     PGLite / Postgres helper for auth.
server/middleware/              PWA middleware.
scripts/                        Tests, smoke scripts, migrations.
```

`HandBlade.tsx` exports the XR hand and controller components used by `xrStore.ts`. The `HandBlade` component mounted in `SlicerApp.tsx` currently returns null.

## Key conventions

### State

Game state lives in `src/components/slicer/store.ts`.

- `mode`: `"static"` or `"volley"`
- `pieces`: live sliceable bodies
- `cuts`, `playGoal`, `levelId`, `unlocked`, `stars`: campaign
- `volleyShot`, `splitReport`, `volleyBest`: Fifty-Fifty
- Prefs in `localStorage` key `slice-prefs-v1`
- Campaign progress in `localStorage` key `slice-campaign-v1`

Do not add a server save unless Mal asks for one. Sign-in is optional and unused by the loop.

### Pieces

A `Piece` has an id, local vertices, optional compound hulls, a world pose, and flags:

- `fixed`: static until cut or unsupported
- `glued`: original assembly parts stay welded
- `generation`: cut depth, capped at `MAX_GENERATION` (8)
- `share`: Fifty-Fifty volume percentage after a split

`MAX_PIECES` is 80.

Catalog objects are axis-aligned boxes. Uploaded or Polyfork models keep a display mesh in the paint store and use convex hulls for physics.

### Cutting

Pointer cutting is in `PointerSlicer.tsx`. XR cutting is in `HandLaser.tsx` and `HandSword.tsx`. Both end in `applyCut()` in `cut.ts`.

1. Build a world plane from the swipe, laser, or blade.
2. Split the display mesh when paint geometry exists; otherwise split convex hulls.
3. Replace the piece with two children, copy paint, and kick them apart.
4. In Fifty-Fifty, dump incoming momentum and snap time back to realtime after a successful cut.

Static Slice through-cut (default) waits until the swipe leaves the far side of a part. Fifty-Fifty ignores through-cut and slices on the swipe. One swipe that hits several pieces still counts as one cut on the campaign budget.

### Physics

Default engine is Box3D. Settings can switch to Rapier, Ammo.js, or Havok. Glue welds run only when the engine is Box3D. Changing engine restarts the current mode.

### Models

- Built-in catalog in `objects.ts` (chair, table, crate, and similar block assemblies).
- GLB/GLTF upload, 28 MB max.
- Polyfork random models, on by default. Fifty-Fifty prefers bulky 3D meshes and falls back to the catalog if a download fails.

Polyfork requests leave the browser. Do not put API keys or other secrets into documentation.

### Defaults that surprise people

On a fresh profile, Polyfork random is on, debug physics hulls are on, through-cut is on, cut faces are filled, and music is on.

## Accessibility and privacy

Current inputs are pointer, touch, keyboard shortcuts, and WebXR hands or controllers. There is no face tracking, webcam, microphone, or single-switch mode in this prototype.

If you add tracking or voice:

- Keep camera and microphone data on the device. Do not upload video, audio, or raw landmarks.
- Keep pointer, touch, and keyboard fallbacks.
- Do not claim a novel-input design that Mal has not asked for.

The studio-wide Face For Games line is that tracking runs locally and video never leaves the device. Apply that rule here if those inputs appear.

## Documentation

After a meaningful change:

1. Update `docs/GAME_DESIGN.md` if mechanics, content, or stated direction changed.
2. Update `roadmap.md` when work moves between done, next, and later.
3. Update this file if the architecture or commands changed.

Keep British English. Separate what Mal stated from suggestions. Put unconfirmed ideas under "Proposed ideas (not confirmed by Mal)".

## Hosting

Keep the app easy to host as a normal web project. GitHub is the source of truth. Lovable hosting and Lovable Cloud storage are a possible later step and are not set up now. Do not add a hard dependency on one host.

## Code style

- TypeScript and React
- Prettier and ESLint (`npm run lint`, `npm run format`)
- British English in user-facing copy

## Questions for the owner

If a design choice is unclear, check the open questions in `docs/GAME_DESIGN.md`. Add new questions there rather than guessing Mal's intent.
