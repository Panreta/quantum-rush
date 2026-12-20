# Trial 06: Selectable scenes, a different track per scene, and a score system

**Date:** 2026-12-20 · **Outcome:** ✅ shipped (and published online) · **Agents:** orchestrator + 5 builders + 1 QA (7)

## The request (it changed three times while the swarm was working)
1. "If I overtake cars I want to get points, and the score should matter. Let me choose the scene: Moscow in the snow,
   one in the summer, one on the Great Wall."
2. *Mid-flight:* "The summer one shouldn't be Moscow. Use a different place with cacti and summer things, like Saudi Arabia."
3. *Mid-flight:* "Each scene should have a different track with its own ups and downs, and Moscow needs snow and ice on the ground."

## The team

| Agent | Model | Job | Allowed to write |
|---|---|---|---|
| Orchestrator | Opus | Contract v4 → v4.1 → v4.2, **designed and validated the 4 track layouts**, scoring logic, scene switching, best scores | `CONTRACT.md`, `parts/main.js`, `assemble.sh` |
| World builder | Sonnet | Theme system (palettes, sky, fog, snow and sand particles, road textures), then **4 separate tracks** with their own hills, hazards and snow | `parts/world.js` |
| Landmarks builder *(new)* | Sonnet | Onion-dome cathedral, red brick fortress wall with star towers, high-rises (Moscow); cacti, palm oases, mud-brick fort, camels (desert); ridge walls and watchtowers (Great Wall) | `parts/landmarks.js` (new) |
| HUD builder | Sonnet | Score panel, combo badge, score popups, results panel with grade; minimap redraw per track | `parts/hud_camera.js` |
| Menu builder | Sonnet | SCENE selector, best score per scene and lap count | `parts/menu.js` |
| Vehicles builder | Sonnet | The new 'snow' surface; AI checked on all 4 tracks | `parts/vehicles.js` |
| QA | Opus | Scoring, results, best scores, scene-switch memory (scope narrowed twice) | `parts/main.js` fixes only |

## Shape of the swarm

```
Contract v4 (scenes + score)
   ├─► World (themes) ─┐
   ├─► Landmarks ──────┤ 4 builders in parallel
   ├─► HUD (score) ────┤ orchestrator writes scoring + scene switching meanwhile
   ├─► Menu (scene) ───┘
   ▼
merge → test all scenes → QA started
   │
   │  ✱ change 1: "summer is not Moscow → Arabian desert"
   ├─► contract v4.1 → RESUMED the same world / landmarks / menu builders (they kept their context)
   │   QA kept running but was FENCED OFF those three files ("report, don't fix")
   │
   │  ✱ change 2: "a different track per scene, snow and ice in Moscow"
   ├─► orchestrator designed 4 tracks and validated them with a script (crossings, corner radius, slope)
   ├─► contract v4.2 → world (tracks) · vehicles (snow + AI on 4 tracks) · HUD (minimap redraw)
   │   · landmarks (re-place everything relative to each track)
   │   QA narrowed again to what stayed valid (scoring, results, memory) and asked to wrap up
   ▼
merge → 4-scene test → publish to GitHub Pages
```

## Key decisions
- **Resume, don't respawn.** When requirements changed, the *same* builders were sent follow-up messages. They kept their
  knowledge of their own files and test harnesses, so the desert rework took the world builder 49 s.
- **Fence off, don't kill.** Instead of stopping QA (and losing 20+ minutes of scoring tests), the orchestrator told it
  which files were now off-limits and which results would be outdated. Its scoring findings stayed valid.
- **The orchestrator designed the tracks itself.** Four builders needed the same track geometry at the same time. So the
  orchestrator wrote the control points into the contract *after* checking them with a script:

  | Track | Length | Tightest corner | Steepest slope | Height range |
  |---|---|---|---|---|
  | Alien Pass | 1491 | 29 m | 23% | 0–52 m |
  | Moscow | 1388 | 29 m | 15% | 0–30 m |
  | Arabian Desert | 1397 | 97 m (fast, sweeping) | 16% | 0–26 m |
  | Great Wall | 1258 | 21 m (switchbacks) | 19% | 0–62 m |

  Two drafts failed the check (Moscow corner 20 m, Great Wall 14 m) and were reshaped before any builder saw them.
- **Placements relative to the track.** The landmarks builder had used fixed coordinates, which broke when the tracks
  changed. The rule now is that buildings are placed *relative to the current track* and then checked against the road corridor.

## What went wrong and how it was caught

| Problem | Caught by | Fix |
|---|---|---|
| Losing points in the first seconds because the AI accelerates faster off the grid | Orchestrator's 4-scene test | 3 s scoring grace after GO |
| Results table showed 0:00.000 for every finisher (time formatted twice) | QA | Pass raw seconds to the HUD |
| Score farming: swapping places with one car gained points every swap (+650 in 5 s) | QA | Retaking a place within 5 s only refunds the −50 |
| Gate pillars 12 m from the centerline (the rule says ≥ 13 m); gate base poking through sloped road | QA → **forwarded to the landmarks builder** (QA wasn't allowed to edit that file) | Fixed in Trial 07 |
| Minimap ghosting the old track after a scene switch | HUD builder's own test | Clear before redraw |
| Contract text broke the orchestrator's own script (a `{` inside a Python f-string) | Orchestrator | Rewrote it with a template; nothing half-written |

## Verification
- All 4 scenes load with no errors. Switching scenes 28 times shows no memory growth (one world group, stable geometry count).
- The AI finished laps on all 4 tracks with **0 off-track resets and 0 stalls** (AI lap times: desert ~37 s, others ~41–47 s).
- Every scoring rule was checked one by one. The results breakdown always adds up to the final score.

## Lessons
- **Requirements move. Design the swarm to absorb it:** resume agents with context, fence off running testers, and amend the contract
  with a new version instead of rewriting it.
- **Shared geometry belongs in the contract, and should be validated before handing it out.** Cheap script checks beat discovering
  a bad corner after three agents have built on it.
- **Testers report across ownership lines.** When QA finds a bug in a file it doesn't own, the orchestrator forwards it
  to that file's owner.
