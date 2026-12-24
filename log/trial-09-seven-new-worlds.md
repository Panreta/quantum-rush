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

---

## Follow-up 1 (2026-12-22): Deep Sea round 2, "falling off the road", and vanishing music

### 1. The requests (in the order they arrived)
1. **Deep Sea:** "The track is too narrow, it's really easy to jump out of it. Make a tunnel for some parts and build the road
   wider. A Cthulhu head should appear in front of us randomly for 3 s as a warning, then drop something. Bring crabs and
   shrimps: with nitro I crush them (with a crack sound), without nitro they block me."
2. "Heaven and Hell also have this problem." Then: "Also this part on Mars" (a screenshot from the top of a hill), and: "for
   Mars it's because we have a really high hill, and when we jump from it there is also a turn. Mention in the log how you
   examine which part is easy to fall out."
3. "For Japan, even when I push the turning button to the end, it still drifts out."
4. "I found I actually used Easy mode, which makes the speed faster. When testing, use Standard." Then: "Don't change that
   much, the road doesn't need to be really wide."
5. "Sometimes when I change the map, the music just disappears."

### 2. The team (all builders RESUMED, so each kept the context of its own file)
| Agent | Job |
|---|---|
| Orchestrator | Shared changes (per-scene road width, scene score, physics test hook), the hotspot tool, the music investigation and fix, integration, deploy |
| Deep Sea builder | Width, 3 tunnels, edge walls, Cthulhu warning drop, crabs and prawns, new sound cues |
| Heaven, Hell, Mars, Japan builders | Find and fix where cars leave the road, measured with the shared tool |
| Seashore, Savanna | Measured by the orchestrator, and no change needed |

### 3. Experiment: how we find where cars fall off the road
The question "where is it easy to fall off?" was answered with one shared tool, `swarm/tools/hotspots.js`, used by every
builder before and after their fix. It looks at each map in two independent ways.

**A. Geometry (from the track itself).** For every point of the lap it checks whether the road climbs and then falls (a
crest), how sharp the crest is, and how much the road turns in the 80 m after it. Risk = sharpness × turn. This is exactly
the user's Mars diagnosis: a high hill launches the car into the air, and if the road bends while the car is airborne, it
lands outside the bend.

**B. Driving (what actually happens).** An aggressive automatic driver (full throttle, nitro whenever it has some) laps the
map for 90 s of game time. Every take-off, landing and moment off the road is logged by track position. Each off-road moment
is tagged "after a jump" if the car was in the air in the previous 1.5 s. Repeated off-road moments at the same place form a
**hotspot**.

**Why both views are needed:** geometry alone over-warns. The Desert has a crest with risk 172 and nobody ever leaves the
road there, because its bend is gentle enough. Driving alone can't explain *why*. A hotspot that sits right after a
high-risk crest and is tagged "after a jump" is the hill-jump-turn pattern. A hotspot at a hairpin exit with no jump is a
bend that is simply too tight for the car's grip (Japan).

**Two corrections to the experiment along the way:**
1. **It first drove in real time inside a rendered browser.** Under the load of 4–5 builders (load average 50–70), runs
   crashed or took longer than 30 minutes. The orchestrator added a test hook, `window.__game._test.sim(n, dt, cb)`, which
   steps the physics without drawing anything. A 90 s run now takes about a minute and can't be crashed by the renderer.
2. **It first drove on Easy** (1.3× speed, 1.6× nitro, the same grip). The user then pointed out they had been playing on
   Easy themselves, and asked us to test on Standard. Standard is now the pass/fail test and Easy is reported as a stress
   test. The road width was then brought back to a moderate 12.5 m half-width (from 11), instead of the 15–16 first tried.

**Results (off-road moments in 90 s of aggressive driving; hotspots = places where it repeats):**
| Map | Before: Standard | Before: Easy (stress) | Cause found | Fix | After: Standard | After: Easy |
|---|---|---|---|---|---|---|
| Mars | (not measured) | 7, all right after the jump (crest risk 278) | crest → bend 48° within 80 m | 90 m straight after the crest, lower crest, frost patch moved, berms on fast bends | 0 | 0 |
| Japan | 3 (hairpin 1 exit) | 3 + 1 reset (both hairpins) | 26.6 m hairpins too tight for the grip | radius ≥ 37 m, longer braking straights, stone walls outside every bend < 130 m | 0 | 0 |
| Heaven | 0 | 10 + 2 resets | floating road, no edges; chicane and S-bend | balustrade along both edges, eased bends, softer crest | 0 | 0 |
| Hell | 0 | 6 + 1 reset (4 at hairpin A) | hairpins over lava | edge walls t 0.19–0.95, 8 m bone railing on the jump bridge | 0 | 0 |
| Deep Sea | 0 | 3, at the user's screenshot spot | crests just before bends (risk 215, 187), dark edges | crests removed, 3 tunnels with walls, glowing edges and markers | 0 | 0 |
| Seashore | 0 | 5, after the cliff jump | jump into the beach bend | none (the user didn't report it; fine on Standard) | 0 | 5 |
| Savanna / Desert | 0 | (not run) | none | none | 0 | (not run) |

Extra checks the builders wrote using the same hook:
- **Heaven:** 160 cars steered hard into the railings at about 216 km/h with nitro. 0 left the road; on the old layout, 154 did.
- **Hell:** cars steered at 45 m/s into the edge at 10 spots all bounced back.

**Final check (all 11 maps in one build, Standard):** no repeat hotspot anywhere. Moscow and Great Wall had one isolated
slip each.

### 4. Deep Sea round 2: what was built
- **Road and tunnels:** half-width 12.5. Three tunnels with solid walls: a stone arcade over the downhill bend from the user's
  screenshot, a leviathan ribcage, and a second arcade. Glowing glyph bands light the inside. The edges outside the tunnels
  are brighter, with glowing bands, bulbs every 12 m and low glowing walls on tight bends.
- **Cthulhu's warning drop:** every 15–25 s of race time a head with glowing eyes rises beside the road, about 3.5 s ahead of
  you. You get a "CTHULHU!" warning, a groan, and a rune circle on half the road. Then a stone idol drops there
  ("CRUSHED BY CTHULHU!") and sinks away.
- **Crabs and prawns:** 12 crabs and 8 prawns, and only 3 crabs cross the whole road. With nitro you crush them (shell burst,
  a "crunch" sound and +50, shown in the results as "Scene bonus"). Without nitro you are blocked and glance off, with a hint.
  Rivals get the same treatment.
- **Shared changes for it:**
  - `layout.halfWidth`: each scene can now set its own road width.
  - `fx.score`: scene hazards can award points.
  - A scene's music style can define its own sound cues ('crunch', 'cthulhu', 'impact').

### 5. Investigation: "sometimes when I change the map, the music just disappears"
A first test played every map in menu and race, with an instrumented copy that records errors the music scheduler normally
swallows. Every map played and there were zero errors, so the problem wasn't a crash. Three real causes were then measured:
1. **The scheduler only queued 0.12 s of music ahead.** It runs on the main thread, and after a map switch the browser
   freezes while it prepares the new map's graphics (several seconds in the headless test, less on a real GPU). During AI
   warm-up the music timer stalled for up to 133 ms. Each stall longer than 0.12 s left nothing queued, so the music went
   silent. **Fix:** a 0.5 s look-ahead.
2. **Every switch briefly played two full styles at once.** The old style kept writing new notes for 1.6 s while it faded,
   reaching 234 simultaneous sounds after quick switching, which can overload a laptop's audio engine. **Fix:** a fading
   style stops writing new notes after 0.6 s, and new notes are skipped above 280 live sounds.
3. **Some new styles were nearly inaudible on laptop speakers.** Rendering every style offline and measuring only what laptop
   speakers can reproduce (above 150 Hz) showed the Hell and Deep Sea menu music at about 0.04 RMS against 0.10–0.15 for the
   others. They are built on deep drones (Hell's sits at 41 Hz). Mars and the Deep Sea and Heaven race music were also low.
   **Fix:** per-style mixer trims. Results (RMS, above 150 Hz):

   | Style | Before | After |
   |---|---|---|
   | Hell menu | 0.039 | 0.090 |
   | Deep Sea menu | 0.040 | 0.081 |
   | Mars menu | 0.053 | 0.090 |
   | Mars race | 0.069 | 0.107 |
   | Deep Sea race | 0.085 | 0.112 |
   | Heaven race | 0.084 | 0.122 |

   Peaks stay ≤ 0.86, so nothing clips.

**A trap in the measurement itself:** the first offline render showed five styles going completely silent after 4–6 s.
Offline, no sound "ends" until the render finishes, so the live-sound counter only rose until it hit the new 280 cap. The
renderer now emulates sounds ending. Before trusting the cap, the orchestrator checked that every place a sound is counted
also stops it, so the live game can't leak into permanent silence.

### 6. Lessons
- **Ask how the player plays before measuring.** Half of the "falls off" reports came from Easy, which the user found
  themselves. Tests now pass/fail on Standard, and Easy is a labelled stress test.
- **Two views beat one.** Geometry gives candidates and causes; driving gives the truth. A crest risk score alone flagged the
  Desert, which is fine.
- **A physics-only test hook pays for itself** on a loaded machine: runs went from over 30 minutes (or crashing) to about a minute.
- **Measure what the user perceives.** "The music is running" was true. "The music is audible on a laptop" was false for two
  styles.
- **Resume the builders.** Each of the five fixed its own map in one round, with the context of its own file intact.

## Follow-up 2 (2026-12-24): Deep Sea round 3, "more evil, where are Dagon and the Deep Ones?"

### 1. The requests
1. "The vision for Deep Sea is not right anymore, because it's 仰角 (looking upward)."
2. "For Cthulhu, it can be more evil, and it doesn't feel like the real Cthulhu, because I don't see Dagon or the Deep Ones.
   Maybe we can add some fog to make a more mysterious, scary scene."

### 2. Investigation: is the camera tilted up?
Nothing in the Deep Sea scene touches the camera, so the orchestrator measured instead of guessing:
- **Pitch log:** a lane-keeping test driver did a lap on Standard while a wrapper around `renderer.render` logged the camera
  pitch every frame. Deep Sea ranged from −18° to −8° (always looking down), the same as the Desert (−18° to −7°), including
  inside all three tunnels.
- **Before/after screenshots:** the old build (69b43fa) and the new one, from the same 7 track positions, have identical
  camera height and angle.

There was no tilt to fix. Two things could have looked wrong: a giant crab parked in front of the camera fills the screen, and
on tunnel bends the trailing camera can sit outside the wall. The user was asked for a screenshot and then moved on to
request 2, which ties in: with a clear 300 m view the map looked open and bright rather than deep.

### 3. The team
The Deep Sea builder was **resumed** (it kept the context of its own two files) with a brief covering four parts. The main
constraint: the fog may hide scenery but never hazards.

### 4. What was built
- **Fog and mood:**
  - Fog [0x0b3d48, 8, 300] → [0x0a2a25, 4, 165], greener and darker; caustics and light shafts dimmed by about half.
  - 28 slow murk banks drift at road level, and the water darkens and thickens while Cthulhu's warning is up.
  - Additive glows fade with the new fog distance.
- **Hazards stay readable:** crab and prawn eyes glow, a glowing column marks the idol's rune circle, and the tentacle
  runes, road edges and obstacle accents cut through the fog.
- **Deep Ones** (original fish-frog design: bulging glowing eyes, gills, fins, webbed claws):
  - 52 kneel and bow toward Dagon and the colossus, 26 lurk beside the road, and 27 swim overhead.
  - Six lunge partway onto the road. Nitro bowls them over (+75); without nitro one grabs you for a one-off slow-down, with
    no stun.
- **Dagon:** a scaled fish-god (fin crest, needle teeth, huge eyes, webbed hands) in a pit outside the city, watching the
  player. Leaving the first tunnel, it rears up beside the road with a groan and a "DAGON RISES" warning.
- **A more evil Cthulhu:** near-black skin, horns, burning orange eyes, writhing face tentacles, bat wings that spread as it
  rises, and a pulsing aura.
- **Audio:** an original murmur-choir chant (kept above 150 Hz so laptop speakers carry it), new `dagon` and `croak` cues,
  and a low choir layer in the race music.

### 5. Results and what integration caught
- **Builder numbers:** draw calls 172 → 186, build 106 → 88 ms, check.js 0 errors.
- **Full build:** the all-maps check passed on all 11 maps with 0 errors.
- **A leak:** after two passes the geometry/texture counts were slightly higher than last round, so a focused test (Deep Sea ↔
  Alien Pass, 5 round trips) was run. Textures grew by 1 per visit. The murk banks' texture lives in a ShaderMaterial
  *uniform*, and the world's cleanup only disposes textures held directly on material properties. The scene now keeps a list
  of such textures and disposes them in its own `dispose()`. After the fix the count stays flat (13).
- **Off-road test (Standard, 90 s, final build):** 2.7 laps, 0 off-road events, 0 resets, 0 errors. The Deep Ones' grabs
  and the fog didn't push the test driver off the road.
- **Integration slip:** `sh swarm/assemble.sh index.html` resolves a relative path inside `swarm/`, so the first integration
  run tested the old build. Always pass an absolute output path.

### 6. Lessons
- **Measure before fixing perception reports.** A per-frame pitch log settled "the camera looks up" in one run.
- **Fog is a gameplay change.** It went in together with explicit readability cues for every hazard.
- **Cleanup checks need repeated visits.** A one-pass memory check can't tell a leak from caching; five round trips can.

## Follow-up 3 (2026-12-24): monster howls in the music; the idol squashes creatures

### 1. The requests
1. "Can you sometimes put the big monster howling into the music?"
2. "When Cthulhu drops down on some Deep One, crab and shrimp, they are not squashed. Make them squash."

### 2. The team
The Deep Sea builder was resumed again (round 4) with both items. It owns both files involved (scene + music), so no
contract change was needed.

### 3. What was built
- **Howls** (`audio_undersea.js`):
  - Three variants: a long moan sliding down, a guttural roar (fast vibrato as a throat rattle plus roaring band noise), and
    a distant call answered by another further off.
  - Each is a few gliding saws through band-pass formants at 200–1150 Hz, mostly into the echo send so it sounds huge and far
    away.
  - In the race they rise every 20–45 s on a 4-bar boundary, never the same variant twice in a row. In the menu they're
    rarer and quieter.
  - The music thins out under a howl (arpeggio and choir drop out). No howl plays within 8 s of the Cthulhu or Dagon cues.
- **Squash** (`scene_undersea.js`):
  - When the idol lands, every crab, prawn and Deep One inside the circle is flattened, with a shell burst and the crunch cue
    if the player is within 60 m.
  - Creatures that walk in during the 0.4 s after impact, or under the sinking idol, are squashed too.
  - Squashed creatures stop blocking cars and respawn later. The player gets no score, because the idol did it.

### 4. Measurements
**Howls** (offline render, RMS above 150 Hz, which is what laptop speakers reproduce):

| Variant | Music alone | Howl alone | Music + howl | Peak | Max voices |
|---|---|---|---|---|---|
| Moan | 0.063 | 0.067 | 0.090 | 0.73 | 32 |
| Roar | 0.063 | 0.054 | 0.082 | 0.68 | 33 |
| Call | 0.063 | 0.061 | 0.083 | 0.71 | 32 |

Each howl is as loud as the music itself and stands out clearly, with no clipping and only about 5 extra sound nodes.

**Squash test** (physics-only `sim` hook): a forced drop onto a crab, a prawn and a Deep One, plus a crab 8 m outside the
circle that walked in during the impact window.
- All four were squashed, and the only cues were the impact and the crunch, with no score.
- A car then drove through the spot unblocked, and all four respawned.

**Integration:**
- All 11 maps loaded with 0 errors.
- Memory stayed flat over 5 Deep Sea round trips (13 textures).
- Off-road test on Standard, 90 s: 2.9 laps, 0 off-road events, 0 resets, 0 errors.
