# Trial 05: Settings menu (choose your laps) + original music

**Date:** 2026-12-20 · **Outcome:** ✅ shipped · **Agents:** orchestrator + 2 builders (3)

## The request
"Make the round (number of laps) a setting I can choose myself, and also make some music."

## Why this shape
Both features were **brand-new, self-contained modules** with a small interface to the game. That is the ideal case for
parallel builders: neither needs the other, and neither touches existing files. The physics, track and HUD were
untouched, so the existing builders weren't needed again.

| Agent | Model | Job | Allowed to write |
|---|---|---|---|
| Orchestrator | Opus | Contract additions, wiring (menu state, laps setting, music cues), one-line HUD help text, tests | `CONTRACT.md`, `parts/main.js`, `assemble.sh` |
| Menu builder | Sonnet | Pre-race settings screen: laps 1–10, music volume, START, keyboard + mouse, saved settings | `parts/menu.js` (new) |
| Audio builder | Sonnet | Original procedural synthwave (Web Audio API, no files): menu / race / finish modes, intensity, sound cues | `parts/audio.js` (new) |

## Shape of the swarm

```
Orchestrator: contract additions (menu.js + audio.js APIs, new assembly order)
        │
        ├──► Menu builder (new file) ───┐   parallel: 53 s · 157 s
        ├──► Audio builder (new file) ──┤
        │                               │   meanwhile the orchestrator wires main.js:
        │    mid-flight message ───────►│   "please also expose menuGetSettings()"
        │                               ▼
        └──────────► MERGE → end-to-end browser test of the whole flow → ship
```

## Timeline
1. **Contract additions.** APIs for both new modules were written *before* any code: function names, settings object
   shape, music modes, cue names, keyboard rules (the menu must capture keys so the car doesn't also react).
2. **Parallel build.** Both builders tested their own module in a browser on their own: the menu builder simulated keys/clicks
   and checked saving; the audio builder measured actual sound levels in every mode through an analyser.
3. **Mid-flight contract change.** While wiring `main.js`, the orchestrator noticed it needed to *read* the saved
   settings at startup. It sent the running menu builder a message instead of waiting or working around it. The builder
   added `menuGetSettings()` before finishing.
4. **A small integration detail.** Browsers block sound until the player presses a key or clicks. The orchestrator
   registered its "start the music" listener *before* the menu's key listener, so the very first key press both
   unlocks audio and works in the menu.
5. **End-to-end test.** Boot → menu → change laps 3→1 with the keyboard → START → countdown → race → finish → mute →
   ESC back to the menu → reload (settings remembered).

## Verification
| Check | Result |
|---|---|
| Game boots into the menu, cars wait on the grid | ✅ |
| Laps changed to 1 via keyboard → HUD shows `LAP 1/1`, race ends after 1 lap | ✅ |
| Music starts on the first key press (AudioContext `running`), mode follows menu → race → finish → menu | ✅ |
| Every music mode produces sound (audio builder's analyser test: RMS 0.18–0.44; muted ≈ 0.002) | ✅ |
| M mutes, ESC returns to the menu and resets the grid, settings survive a reload | ✅ |
| Console errors | ✅ none |

**Not verifiable by agents:** whether the music *sounds good*. Only a human can judge that.

**Why no separate QA agent:** the changes were confined to two new modules plus wiring, each builder tested its own
module, and the orchestrator's end-to-end test covered every place the modules connect. Physics/track/AI code didn't
change, and the race itself was re-checked in the same test (AI cars raced normally).

## Lessons
- **New, isolated modules are the best fit for parallel builders.** Zero conflicts, and the existing code wasn't touched.
- **Contracts can be amended mid-flight.** A short message to a running builder beats waiting for it to finish.
- **Some quality can't be measured by agents.** Say so plainly instead of claiming it.
- **A test failure can be the test's fault.** The first finish check "failed" because the test left the car standing still,
  so the test was fixed and re-run, not the game.
