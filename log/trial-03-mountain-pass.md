# Trial 03: Quantum Rush, Mountain Pass

**Date:** 2026-12-20 · **Outcome:** ✅ shipped · **Agents:** orchestrator + 3 builders + 1 QA (5)

## The request
"Make it a mountain race: the track goes up and down, and you can't always see the whole course. Put nitro on the
ground, so you have to go over a hill to get it."
After the first merge the user added: "It jumps off the track too easily and it's hard to get back. When a car
leaves the track and touches the ground, put it back, give it some invisible time, and give it a punishment."

## The team

| Agent | Model | Job | Allowed to write |
|---|---|---|---|
| Orchestrator | Opus | Contract v3, race loop, nitro pickup wiring, off-track rule, physics tuning, merge, accept | `CONTRACT.md`, `parts/main.js`, `assemble.sh` (+ small tagged tuning edits) |
| World builder | Sonnet | 3D track heights, jump crests, mountain terrain, fog, nitro pads + canisters | `parts/world.js` (edit v2 → v3) |
| Vehicles builder | Sonnet | Slope gravity, jumps/landing, body pitch, nitro charges, AI nitro use | `parts/vehicles.js` (edit v2 → v3) |
| HUD/Camera builder | Sonnet | Camera that follows height and never clips into hills; nitro pips, altitude, new chips | `parts/hud_camera.js` (edit v2 → v3) |
| QA | Opus | Cold review + browser tests: 20+ full races, forced off-tracks, hazards, restart | any `parts/*.js` (fixes only) |

## Shape of the swarm

```
Orchestrator: stop outdated work → write CONTRACT v3
        │
        ├──► World builder (edit) ──────┐
        ├──► Vehicles builder (edit) ───┤  parallel: 18 s · 76 s · 236 s
        ├──► HUD/Camera builder (edit) ─┤  orchestrator updates main.js meanwhile
        │                               ▼
        │        Orchestrator reads builder reports → fixes a design gap
        │        (vehicles: "climbs don't slow cars") before merging
        │                               ▼
        └──────────► MERGE → smoke test (6 snapshots over 50 s)
                                        │  ✗ 3 AIs flew off at the summit descent and got stuck
                                        │  ✗ user: "jumps out too easily, hard to get back"
                                        ▼
                     Orchestrator fix loop (no new agents, small and well understood):
                     heavier air gravity, air steering, stickier ground,
                     off-track rule (put back + 1.5 s penalty + 2.5 s ghost)
                                        ▼
                     Re-merge → smoke test ✓ (all AIs lapping, ~45 s/lap)
                                        ▼
                     QA: cold review + 20+ full races + 100 forced off-tracks
                     → 4 fixes in parts/ → re-merge
                                        ▼
                     Orchestrator: final check → ship
```

## Timeline
1. **Stop outdated work.** The QA agent from Trial 02 was still running against requirements that no longer applied.
   The orchestrator stopped it right away.
2. **Contract v3.** It added a third dimension to everything: `trackSample`/`trackQuery` now return `y`, there's a new
   `groundHeight(x,z)` service, and new car fields (`y, vy, airborne, pitch, nitro, nitroT`).
3. **Parallel edits.** The three builders each edited *their own* v2 file. HUD took 18 s, vehicles 76 s, world 236 s.
4. **Reading reports closely paid off.** The vehicles builder reported honestly that with the contract's numbers,
   "climbs don't slow cars": engine power beat gravity right up to the speed cap. That would have made nitro pointless.
   The orchestrator fixed it before merging: top speed now drops on climbs (50 → ~34) and much less with nitro (~61).
5. **First merge → the smoke test found a trap.** 3 of 5 AIs launched off the summit descent and got stuck in a valley.
   The user, testing at the same time, reported the same thing.
6. **Orchestrator fix loop.** The fix was small and well understood, so the orchestrator did it directly instead of
   briefing another agent:
   - Jumps: heavier gravity in the air (55 vs 28 on the ground), a little steering while airborne, small bumps no longer launch the car,
     and less extra top speed on descents.
   - The user's new **off-track rule** in `main.js`: land off the road → back to the centerline slightly behind the last
     good spot → **frozen 1.5 s** (penalty) → **ghost 2.5 s** (see-through, no collisions, blinks before it ends).
   - Re-merge: all 5 AIs lapped (~45 s/lap) and resets worked.
7. **QA (fresh eyes).** It ran more than 20 full 3-lap races at 60/30/20 fps, forced 100 off-tracks around the lap, and tested
   every hazard, nitro, the camera's distance from the ground, and restart.

## What went wrong and how it was caught

| Problem | Where | Caught by | Fix |
|---|---|---|---|
| Climbs didn't slow cars, so nitro was pointless | contract numbers × vehicles | Vehicles builder's own report | Orchestrator: top speed depends on slope |
| Cars flew off the summit descent and got stuck | world crests × vehicles physics | Smoke test **and** the user | Tamer jumps + off-track reset rule |
| Ice patch right after a nitro pad, before a sharp bend: a crash trap | world layout × vehicles speed | QA (respawn counts by position on the lap) | Ice moved to a straight downhill |
| AIs only dodged obstacles 26 units ahead but aimed ~40 ahead, so ~16 stalls/race | vehicles AI | QA | Look further ahead and keep a wider gap: ~1.5 stalls/race |
| Braking during nitro still accelerated | vehicles | QA | Brake wins |
| Ghost car wasn't actually see-through; glow effects broke after the first reset | main.js × three.js materials | QA screenshots | Rebuild materials when transparency changes; restore each one's original settings |

**Final numbers (QA):** 8 full races after the fixes → **0 off-track resets** for the player autopilot and all AIs, and 0 console errors.

**Known and left as is:** the crest hops depend on frame rate (no hop at 60 fps, a small hop at 20–30 fps, never causing an off-track).
On the results screen the columns don't line up because the text is centered.

## Lessons
- **Builders' reports are data.** One honest sentence ("climbs don't slow cars") saved a whole QA cycle.
- **A cheap smoke test right after merging** catches the big problems early. Save the expensive QA for after those are fixed.
- **The orchestrator fixes small, well-understood problems directly.** Briefing a new agent costs more than the fix.
- **QA needs measurements, not impressions.** Counting resets by position on the lap pointed straight at the ice-after-nitro trap.
- **Visual features need a screenshot check.** The ghost effect "worked" in code but was invisible on screen.
