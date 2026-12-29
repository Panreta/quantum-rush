# Swarm Build Log

This folder records **every attempt ("trial") at organizing the agent swarm** that builds the
game: who did what, in what order, what went wrong, and what we learned. There is one file per trial.

| Trial | Date | Goal | Swarm shape | Agents | Result |
|---|---|---|---|---|---|
| [01](trial-01-box-car.md) | 2026-12-20 | Simple box car on a ring track | Contract → 3 parallel builders → integrate → QA | 5 | ✅ Shipped. QA found 2 bugs |
| [02](trial-02-quantum-rush.md) | 2026-12-20 | Long track, ice/water/fire, AI rivals, sci-fi theme | Contract v2 → 3 parallel builders → integrate → (QA cancelled) | 4 | ⏭️ Superseded |
| [03](trial-03-mountain-pass.md) | 2026-12-20 | Mountain pass: hills, jumps, hidden track, nitro | Contract v3 → 3 parallel *editors* → merge → smoke test → orchestrator fix loop → QA | 5 | ✅ Shipped. 0 off-track resets in 8 races |
| [04](trial-04-off-track-grace.md) | 2026-12-20 | 3 s grace before an off-track reset | Orchestrator alone → targeted test | 1 | ✅ Shipped. Both test cases pass |
| [05](trial-05-settings-and-music.md) | 2026-12-20 | Choose laps in a settings menu + original music | Contract v3.2 → 2 parallel builders (new modules) → integrate → end-to-end test | 3 | ✅ Shipped. All flow checks pass |
| [06](trial-06-scenes-and-score.md) | 2026-12-20 | 4 scenes, a track per scene, score system | Contract v4 → 4 builders → 2 mid-flight changes (resume builders, fence off QA) → published | 7 | ✅ Shipped and online |
| [07](trial-07-solid-walls-and-music.md) | 2026-12-20 | Solid walls + Chinese-style music on the Great Wall | Contract v4.3 → 4 resumed builders in parallel → test → deploy | 5 | ✅ Shipped and deployed. Walls hold at 216 km/h |
| [08](trial-08-ai-lab-and-world-music.md) | 2026-12-20 | AI Lab: 8 driving methods (bandit, Q-learning, SARSA, evolution, REINFORCE, PPO, DQN vs rules), Arabic + Russian music, lapping bonus | Contract v5 (agent interface as the seam) → 5 new builders on new files in parallel → music shipped early → merge → trained-race test → deploy | 6 | ✅ Shipped. PPO lapped fastest (29.4 s vs rules 44.8 s) |
| [09](trial-09-seven-new-worlds.md) | 2026-12-21 | 7 new maps (Japan, Seashore, Savanna, Mars, Deep Sea with Cthulhu + tentacle hazard, Heaven, Hell), each with its own music | Registry plumbing + probe → contract v6 + shared check tool → 7 parallel builders, each owning one map + its music → integrate → deploy | 8 | ✅ Shipped. 11 maps, 0 errors, no leaks. Follow-ups: off-road hotspot experiment, Deep Sea tunnels/Cthulhu/crabs, music fix; Deep Sea fog + Dagon + Deep Ones; monster howls + idol squash; Deep Sea temple escape + flesh wall, Hell demons/lava bridges (contract v6.4); catch-up nitro (v6.5); R'lyeh architecture, Alien Pass monsters (v6.6); breakable Deep Sea + humanoid Cthulhu, one lava / one holy bridge, night Tokyo on a 1.8× Japan track, crashables on every map (v6.7 breakables, v6.8 track version); an original kaiju wrecking night Tokyo with rubble on the road (v6.9 scene-owned obstacles); kaiju made visible after "I didn't see gojila", F1 engine sound, demons hunt the leader, star = leading rival, one Cthulhu a lap (v6.10); engine sound removed the next day at the user's request; portal gates on Alien Pass + fx.teleport (v6.11), star fixed onto the actual first car; Hell demon rebuilt as a visible pursuit of the leader with fury escalation; Japan night rain, real reflections, random kaiju destruction with a roadside collapse, random eruptions + earthquakes; no frozen seconds climbing out of the lava or the holy water (v6.12 respawn options) and the Deep Sea jump scare deleted; the nitro director stops starving the race leader (v6.13); five portal pairs on Alien Pass with much wider random ranges (v6.14); the Hell demon stops throwing cars and drags them instead, permanently hunting the leader, with three seconds off the throttle as an instant catch, four escalating tiers and a slaughterhouse of gore (v6.15 fx.throttle); Deep Sea obstacles re-rolled at random at every race start and drifting on while you race, after a measurement showed the same fourteen spots and the same four smashes every lap (v6.16 moving obstacles) |

## How to read a trial file

Each file has the same sections:

1. **The request**: what the user asked for, in plain words.
2. **The team**: every agent, its job, and the only files it was allowed to touch.
3. **Timeline**: what happened, step by step.
4. **What went wrong and how it was caught.**
5. **Lessons**: what changed in the next trial because of this one.

Words used throughout:
- **Orchestrator**: the lead agent. It plans, writes the shared contract, merges the parts and decides when the work is done.
- **Builder**: a worker agent that writes one part of the game.
- **QA**: a tester agent that didn't write any code. It reviews the merged game and drives it in a real browser.
- **Contract**: one document every builder reads first. It fixes names, shapes and numbers, so the builders never have to talk to each other.

## How the structure evolved

```
Trial 01   contract ─► 3 builders (new files) ─► merge ─► QA ─► ship
Trial 02   contract v2 (track as a shared service + field ownership) ─► 3 builders ─► merge ─► smoke test
Trial 03   stop outdated work ─► contract v3 ─► 3 builders EDIT their files ─► read reports, fix gaps ─►
           merge ─► smoke test ─► orchestrator fix loop (incl. new user rule) ─► QA with measurements ─► ship
Trial 04   orchestrator alone (small rule change) ─► targeted test ─► ship
Trial 05   contract additions ─► 2 builders on NEW modules (menu, music) + orchestrator wiring ─► test ─► ship
Trial 06   contract v4 ─► 4 builders ─► requirements changed twice mid-flight: contract v4.1/v4.2, RESUME the same builders,
           fence off the running QA, orchestrator pre-validates shared track geometry ─► test ─► publish online
Trial 07   contract v4.3 ─► 4 resumed builders (colliders · grid · collision physics · Chinese music) ─► test ─► push
Trial 08   contract v5 = an interface seam ─► 5 NEW-file builders in parallel (private test builds, mocks) ─►
           user-requested slice (music) deployed early ─► merge ─► trained-race test ─► deploy
Trial 09   registry plumbing + throwaway probe ─► contract v6 + shared check tool ─► 7 builders, each owning a whole
           vertical slice (map + music) in its own files ─► review screenshots ─► integrate all 11 maps ─► deploy
```

The core idea stayed the same: **one contract, one owner per file, builders in parallel, an independent tester.**
What each trial added was about *control*: stopping stale work, treating builder reports as findings, a cheap test
before the expensive one, and testing with numbers instead of impressions.
