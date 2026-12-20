# Trial 07: Solid walls + Chinese-style music on the Great Wall

**Date:** 2026-12-20 · **Outcome:** ✅ shipped and deployed · **Agents:** orchestrator + 4 resumed builders (5)

## The request
"The Great Wall should have Chinese-style music. And the car can't go through the wall. That's against physics."

## Why this shape
Solid walls need three things that live in three different files: **shapes** (landmarks know what they built),
**a fast lookup** (the world owns spatial queries), and **a collision response** (vehicles own physics). The music
is fully independent. So: one contract section, then **four builders in parallel**, all *resumed* from earlier
rounds so they already knew their own code.

| Agent | Job this round | File |
|---|---|---|
| Orchestrator | Contract v4.3 (collider shapes + `collidersNear` API + response rules), music wiring, wall-hit toast, tests, deploy | `CONTRACT.md`, `main.js` |
| Landmarks builder | A collider for every solid (wall segments, towers, pillars, trunks, moving camels) + fixes for 2 gate bugs QA found in Trial 06 | `landmarks.js` |
| World builder | A spatial grid: `collidersNear(x, z)`, no allocation per call, moving colliders | `world.js` |
| Vehicles builder | Push-out + bounce + scrape, sub-stepped so a car at 80 can't tunnel through, ghosts blocked too, AI unsticks from walls | `vehicles.js` |
| Audio builder | An original Chinese-style score (pentatonic; guzheng, erhu, dizi, drum, wood block, gong) that switches with the scene | `audio.js` |

```
Contract v4.3 ──► Landmarks (shapes) ─┐
                ► World (grid) ───────┤  parallel, all resumed with context
                ► Vehicles (physics) ─┤  (each tested its part against stubs of the others)
                ► Audio (music) ──────┘
                                      ▼
            merge ─► wall crash test in 3 scenes ─► frame-rate check ─► deploy
```

## Coordination details worth noting
- **Stubs make parallel work possible.** Vehicles tested collisions against a *fake* `collidersNear`, world tested its grid
  against a *fake* collider list, and landmarks drew its colliders as red outlines over screenshots. All three plugged together
  on the first merge.
- **Interfaces include units and edge cases.** The contract said who pushes, how far (radius + 1.5), how much bounce (0.25),
  how much scrape (85%), when a car can fly over (`car.y > top − 0.3`), and that gate *spans* never collide, only pillars.
- **Bugs travel to their owners.** The two gate bugs QA found in Trial 06 (pillars too close to the road, a slab poking
  through sloped road) were forwarded to the landmarks builder and fixed in the same pass.
- **Handing off file ownership cleanly.** QA had been allowed to edit `main.js`. Before the orchestrator edited it again,
  QA was asked to stop and report, so two agents never edited the same file at once.

## Verification
| Check | Result |
|---|---|
| Car launched at 60 (≈216 km/h) straight at the Great Wall parapet | ✅ stopped in front of it |
| Same against Moscow's fortress wall and the desert fort | ✅ blocked in both |
| AI on all 4 tracks with walls active | ✅ 0 resets, 0 stalls (vehicles builder) |
| Collision builder's stub tests: head-on at 80, scrape, corner, circle | ✅ never inside or behind a wall |
| Music: both styles in menu, race and finish, plus switching scene mid-race | ✅ sound in every mode, no errors |
| Console errors in all scenes | ✅ none |

**Open item:** in headless software rendering, Moscow draws at ~0.6× the frame rate of Alien Pass (desert 0.7×, Great Wall
0.7×). On a real graphics card this gap should be much smaller, but a performance pass (fewer shadow casters, merged
static meshes) is planned for the next round.

## Lessons
- **Split a feature by ownership, not by feature name.** "Solid walls" became shapes + lookup + response, each in the file that already owns that knowledge.
- **Resuming agents is cheap and accurate.** All four builders finished in 2–5 minutes because they already knew their code.
- **A new standing rule from the user: deploy after every change.** From this trial on, the final step of every round is a push to the live site.
