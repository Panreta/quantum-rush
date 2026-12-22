# Trial 09: Seven new worlds, each with its own music

**Date:** 2026-12-21 → 2026-12-22
**Result:** ✅ Shipped. 11 maps in the game, zero page errors, no memory leak when switching maps.

## 1. The request
> "Add more maps like Japan style, some seashore style, African animal style, and Mars style. Also with one undersea, and I can
> see many bizarre giant sea animals, including Cthulhu, and the tentacles can also be involved in the game. Heaven and Hell.
> All of them should be in different map and different music."

Seven maps, seven music styles, and one new gameplay idea: tentacles that act on the cars.

## 2. The team
| Agent | Job | Only files it could touch |
|---|---|---|
| Orchestrator | Registry plumbing, contract v6, check tool, integration, test, deploy | `world.js`, `audio.js`, `menu.js`, `main.js`, `assemble.sh`, `CONTRACT.md` |
| Japan builder | Sakura Japan + Japanese festival music | `scene_japan.js`, `audio_japan.js` |
| Seashore builder | Island coast road + surf / steel-drum music | `scene_seashore.js`, `audio_seashore.js` |
| Savanna builder | African savanna + West-African drum music | `scene_savanna.js`, `audio_savanna.js` |
| Mars builder | Mars colony + cinematic synth score | `scene_mars.js`, `audio_mars.js` |
| Deep Sea builder | Sunken ruins, sea monsters, Cthulhu, tentacle hazard + deep-sea music | `scene_undersea.js`, `audio_undersea.js` |
| Heaven builder | Marble road above the clouds + choir/harp music | `scene_heaven.js`, `audio_heaven.js` |
| Hell builder | Lava underworld, fire geysers + heavy-metal music | `scene_hell.js`, `audio_hell.js` |

8 agents. This is the widest swarm so far: seven builders in parallel.

## 3. Timeline
1. **Read the code first.** Each existing map was spread over four shared tables: track points and layout in `world.js`, scenery
   in `landmarks.js`, the menu list in `menu.js`, and the music in `audio.js`. Seven builders editing those same tables at
   once would have collided constantly.
2. **The orchestrator built a registry instead** (contract v6):
   - `worldRegisterScene(def)` lets one file add a whole map: track, layout, theme and a `build()` function for scenery.
   - `build()` can return `update` (animation), `step` (race-time hazards acting on cars through `fx.hit`), `reset` and
     colliders.
   - `audRegisterStyle(prefix, def)` lets one file add a whole music style.
   - The menu and main loop pick up registered maps automatically.
   - New theme options: scene road texture, glowing road, custom edge colours, hidden terrain.
3. **Proved it with a throwaway probe** in a temp copy: a fake scene and music style. Registration, build, update, a race-time
   hit on the player, reset, dispose, music routing and cues all worked before any builder started.
4. **Gave every builder the same measuring tool:**
   - `ONLY=<id> assemble.sh` builds the game with just your map, so half-written files from the others can't break your test.
   - `check.js` measures track geometry (length, tightest bend, steepest grade, closest approach of two road sections), build
     time, draw calls and errors, and saves screenshots (start grid, 30 s of automatic driving, a tour of 8 points).
   - Reference numbers from the four existing maps became the pass rules.
5. **Seven builders in parallel**, one per map, each owning exactly two files. They ran for 60–80 minutes each.
6. **Two small user requests arrived mid-flight** (random nitro canisters before, and an Easy-mode change during). The
   orchestrator handled them alone and deployed them without the unfinished map files (`ONLY=none`, committing only its own
   files).
7. **Integration:** the orchestrator reviewed each report and its screenshots as it arrived. It fixed one old shared problem
   the screenshots revealed (see 4), assembled all 11 maps and tested them together.

## 4. What went wrong and how it was caught
- **A name tag filling the screen.** The Heaven screenshots showed a rival's "Classic" tag covering a quarter of the view when
  the car was right beside the camera. This affected every map; it had just never been photographed. Tags now fade out closer
  than 12 m.
- **The machine was overloaded.** Seven builders each running headless Chrome pushed the load average to 50–70. FPS readings
  became meaningless (1–7 fps everywhere), and two of the orchestrator's own tests crashed or timed out. Builders were told up
  front to judge performance by draw calls and object counts instead; every map is within the 330 draw-call budget (101–165).
- **Builder workarounds worth knowing:**
  - Heaven recolours the shared zone materials at runtime by finding them by their properties. If those materials change in
    `world.js`, Heaven's zones silently fall back to the default look.
  - Savanna sets a fake `bpm` so the shared echo lands on its dotted 12/8 beat.
  - Seashore hides the shared terrain and draws its own, matching the physics heights within 15 m of the road.
- **Not a bug, but visible:** learning rivals (PPO, DQN…) start with no experience on a new map. With the short warm-up options
  they barely move in the first races until they have practised there (Classic and Bandit drive fine at once).

## 5. Results
| Map | Length | Tightest bend | Steepest 30 m | Draw calls | Special |
|---|---|---|---|---|---|
| Sakura Japan | 1541 m | 26.6 m | 19.5 % | 101 | torii tunnel of 33 gates, pagoda, Mt Fuji, castle, petals |
| Seashore | 1399 m | 34.8 m | 25.3 % | 158 | animated ocean shader, lighthouse, pier; crashing-wave hazard |
| African Savanna | 1451 m | 26.6 m | 15.3 % | 138 | elephants, giraffes, zebras, lions, 300 wildebeest; stampede crossings |
| Mars | 1526 m | 34.6 m | 21.4 % | 134 | colony, rocket, rover, canyon walls, two moons; dust-devil hazard |
| Deep Sea | 1537 m | 33 m | 22.2 % | 164 | whale, kraken, jellyfish, anglerfish, serpent, isopods, 100 m Cthulhu; **tentacle slams** |
| Heaven | 1383 m | 27.8 m | 23.3 % | 165 | cloud sea, pearly gates, floating temples, angels, rainbows |
| Hell | 1581 m | 34.6 m | 21.9 % | 125 | lava, bone bridge, volcano; fire-geyser hazard |

| Music | Tempo | Instruments |
|---|---|---|
| Japanese festival | 138 | koto, shamisen, shakuhachi, festival flute, taiko |
| Surf / calypso | 152 | tremolo surf guitar, steel pan, ukulele, bongos |
| West African | 124 (12/8) | iron bell, djembe, dunun, talking drum, kalimba, balafon, voices |
| Mars | 104 | drones, brass pads, gated arpeggio, industrial drums, telemetry blips |
| Deep sea | 104 | toms, sub-bass, whale song, sonar, low brass and organ |
| Heaven | 126 | formant choir, harp, organ, bells, timpani, strings |
| Hell | 164 | distorted power chords, double-bass drums, dark choir |

Every music style was loudness-matched to the Arabic style by offline rendering (within about 1.6 dB) with no clipping.

**Integration test (all 11 maps in one build):**
- The menu cycles through all 11 maps.
- Each map loads its own track and its own music.
- Zero page errors.
- Switching through all maps twice left fewer geometries in memory than at the start (231 → 69), so there is no leak.
- 40 s races with learning rivals on Deep Sea, Hell, Savanna and Seashore: their hazards stunned rival cars, and there were no errors.

## 6. Lessons
- **When many builders add the same kind of thing, build a registry first** and prove it with a throwaway probe. Then each
  builder owns a whole vertical slice (track + scenery + creatures + hazards + music) in its own files, and nothing shared is
  edited in parallel. Seven builders finished with zero merge conflicts and no shared-code requests.
- **Give everyone the same measuring tool**, with reference numbers from the existing maps. "Make a good map" turned into
  pass/fail rules, and every report came back with the same comparable numbers.
- **Screenshots find bugs nobody measured** (the giant name tag). The orchestrator should look at the pictures, not just the numbers.
- **Parallel width has a hardware cost.** Seven browsers at once made timing measurements useless. Use counts (draw calls,
  objects, voices) as the budget when the machine is shared.
