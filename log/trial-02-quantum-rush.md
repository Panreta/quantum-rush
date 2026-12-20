# Trial 02: Quantum Rush (long track, hazards, AI rivals)

**Date:** 2026-12-20 · **Outcome:** ⏭️ Superseded by Trial 03 before final QA · **Agents:** orchestrator + 3 builders (+ QA, cancelled)

## The request
"The track is too short. Make it longer, add things that change the ground (water, ice, fire), add some cars
that compete with me, and give it a superhero sci-fi feel." Midway through, the user also asked for this `log/` folder.

## The team

| Agent | Model | Job | Allowed to write |
|---|---|---|---|
| Orchestrator | Opus | New contract (v2), race control (countdown, laps, ranking, wrong-way), merge | `CONTRACT.md`, `parts/main.js`, `assemble.sh` |
| World builder | Sonnet | Long spline track (~1,500 units), ice/water/fire/boost zones, obstacles, sci-fi scenery | `parts/world.js` |
| Vehicles builder | Sonnet | Drift physics, surface effects, 5 AI rivals, car-to-car bumps | `parts/vehicles.js` (new; replaces `car.js`) |
| HUD/Camera builder | Sonnet | Position/lap/timer HUD, minimap, status chips, toasts, speed-based FOV | `parts/hud_camera.js` |
| QA | Opus | Full-race test | (stopped: see below) |

## Shape of the swarm

```
Orchestrator archives v1 → swarm/v1/, writes CONTRACT v2
        │
        ├──► World builder ─────┐
        ├──► Vehicles builder ──┤  parallel (~45 s to ~3.5 min each)
        ├──► HUD/Camera ────────┤  orchestrator writes main.js meanwhile
        │                       ▼
        └──────────► MERGE → smoke test (headless Chrome, 20 s of racing)
                                │
                                ▼
                         QA started → cancelled (the user changed direction)
```

## What was new compared to Trial 01
- **The track became a shared service.** Instead of fixed constants, the world module now *provides functions* that the
  others call: `trackSample(t)`, `trackQuery(x,z)` and `surfaceAt(x,z)`. The contract fixed the 12 control points, so
  every builder could reason about the same track before it existed.
- **Field ownership.** The car object is shared, so the contract lists which module *owns* (writes) each field
  and which ones the others may only read. This avoided modules overwriting each other's state.
- **Builders tested in isolation.** The vehicles builder built a fake circular track in Node and ran its AI there for
  90 simulated seconds (each AI completed 4–5 laps). The world builder loaded three.js locally and checked its math.
- **A debug hook.** `main.js` exposes `window.__game`, so testers can read positions without changing the game.

## Timeline
1. The orchestrator archived the v1 files to `swarm/v1/` and wrote Contract v2.
2. The builders ran in parallel. The HUD builder finished first (~45 s) and the world builder last (~3.5 min, the biggest part).
3. The first merge worked: 1,600 lines, no syntax errors and no console errors. In 17 s of racing, all AIs moved, raced and took the lead.
4. Screenshots confirmed the portal arch, ringed planet, neon track, rival cars, minimap and HUD.
5. QA was started, then **stopped**, because the user changed direction (see Trial 03). Its work would have been thrown away.

## Lessons carried into Trial 03
- **Stop work that's no longer needed right away.** When requirements change, cancel the running agents before they waste time.
- **Edit, don't rewrite.** Each part was already solid, so Trial 03 builders were told to *edit* their own v2 file.
- The world builder's job is the slowest and riskiest. Give it the most specific instructions.
