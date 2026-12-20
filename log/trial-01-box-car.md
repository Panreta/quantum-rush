# Trial 01: Box Car Racer

**Date:** 2026-12-20 · **Outcome:** ✅ shipped · **Agents:** 5 (1 orchestrator + 3 builders + 1 QA)

## The request
"Make a simple 3D car game with three.js: a box car on a flat track with a few obstacles, arrow keys,
a camera that follows the car, and a timer. Everything in one `index.html`." The user also asked for a
clear explanation of how the agent swarm was organized.

## The team

| Agent | Model | Job | Allowed to write |
|---|---|---|---|
| Orchestrator | Opus | Plan, write the contract, write the game loop, merge, accept | `CONTRACT.md`, `parts/main.js`, `assemble.sh` |
| World builder | Sonnet | Ring track, lights, obstacles, checkpoints | `parts/world.js` |
| Car builder | Sonnet | Car model, driving physics, keyboard | `parts/car.js` |
| Camera/HUD builder | Sonnet | Follow camera, timer, on-screen text | `parts/hud_camera.js` |
| QA | Opus | Review the merged game cold, then drive it in a browser | any `parts/*.js` (fixes only) |

## Shape of the swarm

```
Orchestrator writes the CONTRACT
        │
        ├──► World builder ──┐
        ├──► Car builder ────┤   (all three at the same time;
        ├──► Camera/HUD ─────┤    the orchestrator writes main.js meanwhile)
        │                    ▼
        └──────────► MERGE (assemble.sh → index.html) → smoke test
                             │
                             ▼
                     QA: read + drive a full lap → fix in parts/ → re-merge
                             │
                             ▼
                     Orchestrator: final check → ship
```

## Timeline
1. **Contract.** The orchestrator wrote `CONTRACT.md`. It fixed every function name, which way "forward" points,
   where the car starts, the track size and the exact list of checkpoints.
2. **Parallel build.** Three builders started at the same moment, and each finished in about 15–20 seconds.
   None of them needed to ask anything, because the contract answered it.
3. **Merge.** `assemble.sh` glued the four parts into `index.html`. The first merge worked: no errors, and the
   screenshot looked right.
4. **QA.** A fresh agent that didn't write any code reviewed the game, then drove it with scripted key presses
   in headless Chrome, including a full lap.
5. **Acceptance.** The orchestrator fixed one more issue and re-ran the drive test.

## What went wrong and how it was caught

| Problem | Where | Caught by | Why no builder could see it |
|---|---|---|---|
| The lap ended about 12 units *before* the finish line | main.js: checkpoint radius vs. line position | QA's full scripted lap | It only shows up when the track and the game loop run together |
| Keys "stuck" if you switched windows mid-press | car.js input | QA code review | Not part of the spec. Found by a fresh pair of eyes |
| Leaving the track dropped speed from 40 to 12 in one frame | car.js speed limit | QA flagged it, orchestrator fixed it | Technically met the spec ("strong drag") but felt bad |

## Lessons carried into Trial 02
- The contract-first approach worked: zero merge conflicts and zero renaming. **Keep it.**
- The bugs live **between** modules, so QA must *run* the game, not only read it. **Keep the drive test.**
- QA needed a way to read game state. In v1 it had to inject a hook. **In v2, main.js exposes `window.__game`.**
- Lessons from earlier bugs belong in the next contract ("release keys on blur", "no one-frame speed snaps").
