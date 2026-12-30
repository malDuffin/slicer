# Game design: Slicer / Fifty-Fifty

This document is required reading for anyone changing the game. Current-state claims come from the code in this repository. Statements from Mal Duffin are labelled. Suggestions that he has not confirmed sit in their own section.

The app page title is **Slice**. The repository README calls the project **Slicer**. The volley mode is **Fifty-fifty** in the menu and **Fifty-Fifty** in the README.

This prototype is not listed on FaceForGames.com. It is documented here because Mal asked for that, alongside the studio's other games.

## Concept

The player cuts 3D objects with a swipe, a laser, or a sword. Pieces are real meshes. After a cut they keep their shape, take a physics impulse, and fall or fly.

Two modes share the same slicer:

- **Static Slice**: furniture and block assemblies sit on a table. The goal is a target piece count.
- **Fifty-Fifty**: an object is thrown over a brick wall towards the camera. The player tries to cut it down the middle.

Mal described the Fifty-Fifty idea as trying to slice objects in half, with a Fruit Ninja theme. A public post from the Face For Games account called the mode "Fifty-Fifty" and "Fruit Ninja energy". The live prototype page describes a 40-level slice campaign: cut furniture, chase stars, play on desktop, mobile, or WebXR.

The Fruit Ninja theme is a stated mood. The prototype does not currently throw fruit. Catalog objects are blocky furniture and primitives. Random Polyfork models and GLB uploads can stand in for other shapes.

## Who it is for

Mal has not named a specific audience for this prototype.

What the code supports today: anyone who can swipe on a desktop or phone, or use WebXR hands or controllers. Play does not need an account.

Do not invent an accessibility purpose for this title. Face For Games as a studio makes accessible browser games with novel inputs. That studio aim is not the same as a stated design brief for Slicer.

## Core loop

### Static Slice

1. Pick Static Slice from the menu, or open Levels and choose an unlocked stage.
2. An object (or assembly) appears, held still.
3. Cut until the piece count reaches the level goal, without spending more than the cut budget or running out of time.
4. A win awards one to three stars, unlocks the next level, and can be retried or advanced.
5. A fail is running out of cuts or time before the goal.

The camera auto-orbits. The player can switch to Orbit to look around, then back to Cut.

### Fifty-Fifty

1. Pick Fifty-fifty. An object is placed behind a wall, held for a short beat, then thrown over the wall towards the player.
2. Time runs at full speed while the object rises. After the apex, time eases into slow motion (about one fifth speed).
3. The player swipes once to split the object. A successful cut returns time to realtime.
4. The halves fly, land, and settle. The game scores the volume split and shows a grade.
5. After a short reload the next object is thrown. Throw again skips the wait.

If the object hits the ground uncut, the result is a miss. If it reaches the camera uncut, the result is "Right in the face".

## Controls and accessibility

### Desktop and touch

- Cut tool: swipe or drag. A short tap in "on contact" mode cuts across the hit piece.
- Orbit tool: drag to rotate, scroll or pinch to zoom. Pan is off.
- Keyboard while playing: `C` cut, `V` orbit, `W` cycle wire / solid / both, `R` retry, `Escape` close a panel or return to the menu.

Static Slice defaults to through-cut: the swipe must leave the far side of a part (empty, part, empty, or part then empty). Settings can switch to cut on contact. Fifty-Fifty always cuts on the swipe, so a single slash can catch a moving object.

### WebXR

Settings can enter VR or AR when the browser supports it.

- Point weapon: index finger extended, other fingers curled, or controller trigger held, fires a laser. The laser cuts when it hits a piece.
- Sword weapon: a short blade sits in the palm or on the controller grip. Stabbing or swinging the blade through a piece cuts it.
- In-world HUD: look, point or sword, floor up or down, smash, retry, and next level in the campaign.

Hand tracking here is WebXR joint tracking for the laser pose. It is not a Face For Games face-tracking or webcam mode.

### What is not in the prototype

There is no face tracking, microphone, or single-switch control. There is no dedicated colour-blind palette beyond the existing mint accent and share colours (green, amber, red). `prefers-reduced-motion` shortens CSS animation. Slow-motion in Fifty-Fifty is a gameplay effect, not a reduced-motion option.

Keep pointer, touch, and keyboard working if new inputs are added.

## Mechanics, levels, and content

### Cutting and pieces

A cut is a plane through a piece. The display mesh is split when one exists. Collision uses convex hulls, or several hulls when an assembly is combined into one body.

After a cut:

- The two children separate along the plane.
- Unsupported parts of a glued assembly can fall. Parts that still rest on the floor stay put.
- Generation is capped at 8. Piece count is capped at 80.
- One swipe that splits several pieces still counts as one campaign cut.

Smash (settings, and the XR HUD) unglues every piece and tosses them. It is a toy, not a campaign win condition.

Glue welds between touching original parts run only on the default Box3D engine.

### Static Slice campaign

Forty levels in four tiers of ten: Easy, Medium, Hard, Expert.

Each level names an object, whether it starts as separate parts or one combined mesh, a goal piece count, a maximum cut count, an optional timer, and an optional spin.

Early levels teach a single swipe, a second cut, two separate blocks, and simple furniture. Later levels add timers, spinning targets, tighter cut budgets, and combined meshes that must be sliced many times.

If Polyfork or an upload replaces the catalog mesh, the goal is adapted: keep the same number of extra pieces the catalog level asked for, on top of the new starting piece count.

Stars:

- 0 if the goal, cut budget, or timer is missed
- 3 if the player used no more cuts than the minimum extra pieces needed
- 2 if cuts are within one of the budget, or a timed level finished in 65 percent of the allowed time
- otherwise 1

Progress (highest unlock and best stars per level) is stored in the browser. There are 120 stars in total.

A running score also exists: 80 points per split, plus a combo bonus if cuts land within 1.4 seconds, plus 400 points per star on a win. The campaign HUD emphasises pieces, cuts left, time, combo, and stars more than this score.

Catalog objects: chair, table, crate, bench, column, bottle, stairs, block, plank, stool, twins, tower, lamp, frame, needle.

### Fifty-Fifty scoring

The split uses mesh volume when possible, then convex hull volume, then a bounding-box fallback. Shares are shown as percentages on the pieces.

The report compares the larger share with 50:

- Perfect split: less than 1.5 points from even
- Close: less than 5
- Decent: less than 10
- Off center: 10 or more
- Missed, or Right in the face: no split

Best score in the session is the smallest distance from even. It is not written to `localStorage`.

Throws pick a new bulky object when Polyfork is on, otherwise another catalog object with real thickness. Flat cards, signs, and similar meshes are skipped.

The throw is aimed so the object clears the wall while still rising, then travels towards a point in front of the camera. A hidden collider at that point can bonk an uncut object.

### Settings that change play

- Physics engine: Box3D (default), Rapier, Ammo.js, Havok
- Polyfork random on or off, plus shuffle
- Through-cut or on contact
- Filled cut faces or open holes
- Debug hull overlay
- Look: wire, solid, both
- Parts or one mesh
- XR point or sword
- Music on or off
- Catalog object picker and GLB upload

### Audio and effects

Slice, impact, slow-motion, bonk, win, and fail sounds are generated with the Web Audio API. Music is a generated loop. A laser hum plays while an XR laser or sword is active.

Visual effects include a swipe trail, cut burst, sparks, burning cut edges, slow-motion air, bullet-time camera drift in Fifty-Fifty, and a short flash if an object hits the camera.

## Look and feel

The scene is dark (`#070708`) with a mint accent (`#7ee8c8`), IBM Plex Sans and IBM Plex Mono, and a graph-paper ground. Objects read as pale solids, wireframes, or both. Cut faces can be capped and edged with a glow.

Fifty-Fifty adds a brick wall, a closer first-person camera, share labels on the halves, and a bullet-time wireframe treatment while time is slowed.

The menu headline is "Pick a mode". Fifty-Fifty play copy is "Cut it down the middle".

## What the prototype implements today

Implemented in this repository:

- Static Slice, 40 levels, stars, local unlocks
- Fifty-Fifty volley, volume grades, miss and face-hit results, auto reload
- Pointer and touch cutting, orbit camera, keyboard shortcuts
- WebXR VR and AR, hand tracking for the point laser, controllers, sword
- Four physics engines, with Box3D as default
- Catalog furniture, GLB upload, Polyfork random models
- Slow motion, slice audio, generated music
- Optional sign-in UI that gameplay does not use

Not implemented:

- Fruit as the default Fifty-Fifty content
- Face tracking, voice, or single-switch play
- Multiplayer (a unused peer-to-peer helper exists under `src/lib/multiplayer/` and is not connected to the game)
- Online leaderboards or cloud saves
- A listing on FaceForGames.com

## Prototype today versus intended design

| Topic | Prototype today | Stated intent |
| --- | --- | --- |
| Fifty-Fifty fantasy | Cut a thrown object in half; furniture, Polyfork meshes, or uploads | Mal: slice objects in half, Fruit Ninja theme |
| Campaign | 40 furniture levels with stars | Live prototype copy: 40-level slice campaign, cut furniture, chase stars |
| Platforms | Desktop, mobile, WebXR | Live prototype copy: desktop, mobile, or WebXR |
| Novel Face For Games inputs | Not used | Nothing stated for this prototype |
| Multiplayer | Not in the game | Nothing stated for this prototype. Studio site copy says multiplayer will be added where it fits, for titles on that site. This title is not on the site. |
| Name | Slice / Slicer / Fifty-Fifty | Public post used Fifty-Fifty. Live page title is Slice. |

## Known differences between versions

The git history in this repository is a single commit: the physics mesh-cutting game with Fifty-Fifty volley mode.

Public descriptions are not identical:

- The README describes both Static Slice and Fifty-Fifty.
- The HTML description and live prototype blurb emphasise the 40-level campaign and do not mention Fifty-Fifty.
- The Open Graph description says "Forty levels. Real cuts. Rigid-body physics. Hands in VR."

Treat the code as the current game. Treat the blurbs as partial descriptions of the same prototype.

Default settings also differ from a first glance at the catalog: Polyfork random is on, so Static Slice may load a downloaded model instead of the level's furniture unless the player turns Polyfork off.

## Where the game is aiming

Mal has not written a long-term plan for this prototype beyond the slicing fantasy, the Fruit Ninja theme note, and the campaign that the live page describes.

Face For Games site copy, which covers the studio's listed titles, says early prototypes will be developed further over time and that multiplayer will be added where it fits. That is studio context. It is not a confirmed roadmap for Slicer.

Until Mal answers the questions below, keep both modes working, keep the campaign data intact, and avoid replacing the slicer with a different game.

## Open questions for Mal

1. What should this prototype be called in public: Slice, Slicer, Fifty-Fifty, or something else?
2. Should it be listed on FaceForGames.com, and if so under which mode as the lead?
3. Is Fifty-Fifty the main game, with Static Slice as a sandbox or campaign, or the other way round?
4. Should Fifty-Fifty throw fruit and kitchen objects to match the Fruit Ninja theme, or keep furniture and random models?
5. Who is the player: a general arcade audience, XR owners, or a Face For Games accessibility audience?
6. Should face tracking, hand tracking outside XR, voice, or single-switch input be added? If yes, which actions map to which input?
7. Should Fifty-Fifty keep endless throws, or gain rounds, lives, fruit bombs, or a campaign of its own?
8. Should session best scores persist, and should campaign progress stay local-only?
9. Is Polyfork random meant to stay on by default?
10. Should debug hulls stay on by default?
11. Should glue and support behaviour match across Rapier, Ammo, and Havok, or is Box3D the only supported campaign engine?
12. Is optional sign-in meant to stay, given that play does not use it?
13. Should multiplayer be considered later, and in which mode?
14. What does "done" look like for this prototype: a public Face For Games page, a tighter Fifty-Fifty toy, or a finished 40-level campaign?

## Proposed ideas (not confirmed by Mal)

These are suggestions only. They are not Mal's plan.

- Add a small fruit and produce set for Fifty-Fifty so the stated theme is visible without relying on Polyfork.
- Persist Fifty-Fifty best split in `localStorage`, next to campaign stars.
- Turn debug hulls off by default for players, and leave them in settings.
- Add a short first-run hint for through-cut versus a single Fifty-Fifty swipe.
- If the title is listed later, replace placeholder social copy so it mentions both modes.
- If novel inputs are requested, map a single switch to "cut now" on the current aim, and keep swipe as the fallback.
- If multiplayer is requested later, Fifty-Fifty split comparison is a natural head-to-head loop. That is a design guess, not a brief.
