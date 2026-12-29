# Agent Swarm Structure: Quantum Rush, Mountain Pass (current)

> Full history of every attempt: see [`log/`](log/README.md).

**Pattern:** *Contract-first fan-out / fan-in, with a cheap smoke test and an independent verifier.*

```
                        ┌───────────────────────────────────────────────┐
  0 · PLAN              │ ORCHESTRATOR (Opus)                           │
                        │ • stops outdated agents when requirements move│
                        │ • writes swarm/CONTRACT.md: shared functions, │
                        │   car-field ownership, coordinates, numbers   │
                        └──────────────────────┬────────────────────────┘
                                               │ same contract to all
             ┌─────────────────────────────────┼──────────────────────────────┐
  1 · BUILD  ▼            (parallel)           ▼                              ▼
     ┌──────────────────┐            ┌──────────────────┐            ┌──────────────────┐
     │ WORLD (Sonnet)   │            │ VEHICLES (Sonnet)│            │ HUD/CAMERA       │
     │ parts/world.js   │            │ parts/vehicles.js│            │ (Sonnet)         │
     │ 3D track, crests,│            │ drift + slope    │            │ parts/hud_camera │
     │ mountains, fog,  │            │ physics, jumps,  │            │ height-aware cam,│
     │ ice/water/fire,  │            │ nitro, 5 AI      │            │ HUD, minimap,    │
     │ nitro pads/cans  │            │ racers           │            │ chips, toasts    │
     └────────┬─────────┘            └────────┬─────────┘            └────────┬─────────┘
              │      meanwhile the orchestrator writes parts/main.js:         │
              │      race control, laps, ranking, nitro pickups, off-track    │
              └───────────────────────────────┬───────────────────────────────┘
  2 · MERGE                                   ▼
                        Orchestrator reads every builder report (they flag design gaps),
                        then runs assemble.sh → index.html → syntax check
                                              ▼
  3 · SMOKE TEST        Headless Chrome, ~50 s of racing, progress snapshots of all 6 cars
                                              ▼  problems small and well understood?
  4 · FIX LOOP          Orchestrator fixes directly → re-merge → smoke test again
                                              ▼
  5 · VERIFY            QA agent (fresh eyes, reviews cold): 20+ full races, forced off-tracks,
                        resets counted by position on the lap, screenshots; fixes go in parts/ only
                                              ▼
  6 · ACCEPT            Orchestrator: final rebuild + checks → ship
```

## Roles and ownership

| Agent | Writes | Public interface it provides |
|---|---|---|
| Orchestrator | `CONTRACT.md`, `parts/main.js`, `assemble.sh` | race state, `window.__game` (test hook) |
| World | `parts/world.js` | `TRACK`, `trackSample`, `trackQuery`, `groundHeight`, `surfaceAt`, `createWorld` |
| Vehicles | `parts/vehicles.js` | `createCar`, `placeCar`, `createInput`, `updateCar`, `resolveCarCollisions`, `updateAIInput` |
| HUD/Camera | `parts/hud_camera.js` | `updateCamera`, `createHUD`, `hudUpdate`, `hudShowMessage`, `hudToast`, `formatTime` |
| Landmarks (Trial 06) | `parts/landmarks.js` | `buildLandmarks` (scenery + colliders per scene) |
| Menu (Trial 05) | `parts/menu.js` | `createMenu`, `menuShow`, `menuHide`, `menuIsOpen`, `menuGetSettings` |
| Audio (Trial 05) | `parts/audio.js` | `createMusic`, `musicStart`, `musicSetMode`, `musicSetIntensity`, `musicSetVolume`, `musicToggleMute`, `musicCue` |
| RL core (Trial 08) | `parts/rl_core.js` | RL environment, trainer, benchmark, stats; Classic, Bandit, Q-learning, SARSA, Cross-entropy |
| Neural RL (Trial 08) | `parts/rl_nets.js` | tiny MLP; REINFORCE, PPO, Double DQN |
| Lab UI (Trial 08) | `parts/lab_ui.js`, `parts/menu.js` | AI LAB screen, RIVALS menu row |
| Music styles (Trial 08) | `parts/audio_arabic.js`, `parts/audio_russian.js` | desert and Moscow scores plugged into `audio.js` |
| Scene builders ×7 (Trial 09) | `parts/scene_<id>.js` + `parts/audio_<id>.js` each | one whole map (track, theme, scenery, creatures, hazards) via `worldRegisterScene`, and its music via `audRegisterStyle` |
| QA | fixes in any `parts/*.js` | test report + evidence |

## Rules
1. **Contract first.** Every shared name, unit and number lives in one file, so builders never need to talk to each other.
2. **One owner per file, prefixed private names.** Merging is plain concatenation and can't conflict.
3. **Shared car object, explicit field ownership.** Each field has exactly one module that writes it.
4. **`index.html` is generated.** All fixes go into `swarm/parts/`.
5. **Reports are findings.** Builders must state deviations and doubts, and the orchestrator acts on them before merging.
6. **Cheap test before expensive test.** Smoke test first, full QA only once the obvious problems are gone.
7. **The orchestrator fixes small, well-understood problems itself.** New agents are for parallel or independent work.
8. **Stop stale work immediately** when the user changes direction.
9. **Right-size every round.** A one-file rule change → orchestrator alone (Trial 04). New isolated features →
   new builders on new files (Trial 05). Cross-cutting changes → the full pipeline (Trial 03).
10. **Contracts can change mid-flight.** Message the running builder rather than waiting or working around it.
11. **Resume builders instead of spawning new ones.** They keep the context of their own file and harness (Trials 06–07).
12. **Fence off, don't kill.** When requirements change under a running tester, restrict its scope instead of discarding its work.
13. **Deploy after every round** (the user's standing rule). Live at https://panreta.github.io/quantum-rush/
14. **Private builds for parallel builders.** `assemble.sh <path>` writes a private copy and skips missing parts (Trial 08).
15. **Ship independent slices early when asked.** Build the live version + only the finished files, test, deploy (Trial 08).
16. **For learning features, the contract is the experiment design**: sensors, actions, reward and compute budget are fixed once, so every method is compared fairly (Trial 08).
17. **"Bug or skill?" goes to an independent analyst.** A read-only agent measures before anyone changes code. When the answer is
    "skill", fix the game design (a visible difficulty setting), not the physics (Trial 08).
18. **Registries beat shared tables.** When many builders add the same kind of thing (maps, music styles), the orchestrator first
    builds a registry + hooks and proves it with a throwaway probe; then each builder owns a whole vertical slice in its own
    files, tests alone with `ONLY=<id>`, and nothing shared is edited in parallel (Trial 09).
19. **Give every builder the same measuring tool.** One check script (track geometry, build time, draw calls, errors,
    screenshots) with reference numbers from the existing maps turns "make a good map" into pass/fail rules (Trial 09).
20. **Test the way the player plays, and label stress tests.** Pass/fail at the difficulty the user actually uses (Standard);
    harder settings are reported as a stress test. Measure what the player perceives: speaker-band loudness, not just
    "music is running" (Trial 09 follow-ups).
21. **Measure before you fix, with one shared tool.** `swarm/tools/hotspots.js` gave every builder the same before/after
    numbers for "cars fall off here"; a physics-only test hook (`_test.sim`) made it fast and immune to rendering load.
22. **When a scene needs new powers, the orchestrator adds them once, tests them, then briefs.** Carrying a car and failing
    the race (contract v6.4: `fx.hold/release/respawn/status/fail`) touched vehicles, main and HUD. Built and tested first, they
    let the Deep Sea and Hell builders work in parallel without editing shared files. Check scripted test drivers against
    what they actually did (log their speed) before trusting a negative result.
23. **Re-cast experienced builders, and give old maps the same hooks as new ones.** The Savanna builder (animals, instancing)
    took on the Alien Pass monsters; `worldExtendScene` (contract v6.6) lets any built-in map get a scene builder.
24. **One shared rule for a game-wide feature, written once in the contract.** "Something to crash on every map" went to
    six builders at the same time. The rule (nitro = full speed and +50, no nitro = it still breaks but costs 40% speed,
    rivals alike, re-form out of sight) was fixed in CONTRACT v6.8 and repeated word for word in every brief, so the nine
    maps behave the same although six builders made them (Trial 09, follow-up 7).
25. **Shared tools need a fallback.** macOS empties /tmp files after a few days. The shared headless-browser install was
    half-deleted mid-round; every builder noticed and installed its own copy, which cost time seven times over. Repo tools
    now try several install paths and say how to fix it.
26. **"Looks right" is the orchestrator's test, and at night it means emissive.** Every automated check passed on a kaiju
    that read from the road as a dark blob: no limbs, no glowing eyes, nothing. Only looking at the screenshot caught it.
    The fix for both the monster and the road rubble was the same: unlit detail does not exist in a night scene, so the
    thing itself has to glow (Trial 09, follow-up 8).
27. **Write briefs as acceptance numbers, not as dimensions.** Two kaiju passes failed because the orchestrator specified
    distances and heights ("150-250 m away, 70-90 m tall") that could not produce the result; the builder met them exactly
    both times. The pass that worked set the GOAL as measurable thresholds (at least 25% of frame height at impact, 3 s on
    screen, 8 of 10 body points unobstructed) and let the builder move the city to hit them (Trial 09, follow-up 9).
28. **Reproduce a user's complaint with the user's own camera before briefing anyone.** The kaiju's trigger logs showed the
    feature firing 2-3 times a lap while it was invisible on screen. Only real-time frames from the chase camera at racing
    speed showed why.

## Files
```
index.html            the game (generated, open this)
SWARM.md              this document (current structure)
log/                  one human-readable file per trial + index
swarm/CONTRACT.md     interface contract v3 → v6 (each round appends a section)
swarm/assemble.sh     merge step (ONLY=<id> builds one scene)
swarm/tools/          hotspots.js (where do cars leave the road?)
swarm/parts/          world.js · landmarks.js · vehicles.js · hud_camera.js · audio.js · audio_arabic.js · audio_russian.js ·
                      scene_<id>.js + audio_<id>.js for japan, seashore, savanna, mars, undersea, heaven, hell, and the built-in
                      maps alien, moscow_winter, desert, greatwall (worldExtendScene) ·
                      rl_core.js · rl_nets.js · menu.js · lab_ui.js · main.js
swarm/v1/             the original Trial 01 contract and parts, kept for reference
```

29. **A check script must write its own result file — never rely on stdout.** `all.js` printed its results to stdout
    only. Redirected to a file, node block-buffers that stdout, and the recorded quirk from rule 25 (headless Chrome
    hangs on close *after* the work is done) means the process never exits and the buffer never flushes: the file stays
    empty while a stale copy from a previous day sits there looking like a pass. The orchestrator reported "all 11 maps
    clean" twice from that stale file before noticing its timestamp. Every check script now ends with
    `fs.writeFileSync(<result>)` **before** `browser.close()`, plus a hard `setTimeout(process.exit)`, and every reader
    checks the file is fresh. A green result you did not watch being written is not a result.

30. **Randomness is bounded by the room you give it.** The first Deep Sea field still put two obstacles in five within
    10 m of where one stood the race before. The roll was not at fault: the exclusion map left only 438 m of the 1537 m
    lap legal, and 31 of the ~44 ten-metre slots that fit were already in use. The fix was more ground, not a better
    dice: the builder checked the tunnel roofs (8 m and 21 m, against a 5.2 m obstacle), opened the tunnel interiors
    and trimmed two margins, which took the legal road to 841 m and the repeat rate to zero. When a generator looks
    repetitive, measure the space it is drawing from before touching the generator (Trial 09, follow-up 18).
