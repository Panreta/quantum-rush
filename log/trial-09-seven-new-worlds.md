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

## Follow-up 4 (2026-12-24): Deep Sea temple escape with Cthulhu's flesh wall; Hell torture, demons and lava bridges

### 1. The requests
1. **Deep Sea:** "still not that scary". The user wants it to feel like a temple, escaping with a relic from monsters. They
   also want to borrow a plot from the novel, where the ship rams Cthulhu and tears a hole in its body: sometimes the body
   should cover the whole road. Accelerating into it bursts it into chunks of meat (肉块), nasty, and the music should show it.
2. **Hell** ("my favourite part so far"):
   - Dead bodies on chains, medieval torture devices (刑具), bloody and scary.
   - Winged demons that chase you. If you're not fast enough for 3–5 s, one lifts you into the air and drops you to crush you.
     Three crushes fail the race.
   - Some stretches become a lava sea with only a narrow single bridge (独木桥).

### 2. The team and the plumbing
- Two builders were **resumed** in parallel (Deep Sea and Hell). Each kept the context of its own two files.
- Two of the ideas needed things a scene couldn't do: a car carried through the air, and a race that can be *lost*. So the
  orchestrator first added **CONTRACT v6.4**: `fx.hold` / `fx.release` (carry a car; physics, off-track timers and collisions
  pause for a held car), `fx.respawn(car, label)`, `fx.status` (persistent HUD chips), `fx.fail` (RACE FAILED: DNF, grade
  F, no best score) and a generic `fail` music cue.
- The orchestrator tested the plumbing in a real race before briefing anyone: hold lifted the car 24 m without drift, it fell
  and landed 45 steps after release, respawn froze it for 1.5 s, and fail froze the car and showed the RACE FAILED screen.
  Restart cleared everything.
- Both briefs then pointed at the contract section instead of explaining the internals.

### 3. Deep Sea round 5
- **Relic escape:**
  - A glowing relic gem rides on the player's car, with a RELIC chip.
  - Along the road: an empty shrine near the start, 4 colossal carved portals, colonnades, temple stairs, and 12 idols whose
    eyes burn red as you pass.
- **Collapse:** pillars crack (dust, red cracks, a marked hatch on the road) and topple across half the road. A fourth site
  was dropped because it would have fallen on the starting grid.
- **Chase:** on two stretches per lap a shoggoth-like mass of eyes and toothed mouths pursues you, with an "IT'S BEHIND YOU"
  toast, a chip, a roar and a tense music layer.
- **Horror extras:** rare drowned faces lunge at the camera, and red eyes open in the dark.
- **The flesh wall** (the novel's ramming scene):
  - At two spots, each right after a nitro pad, Cthulhu's flank rises across the full road. It's warned about 3 s ahead
    (groan, toast, a red NITRO band).
  - With nitro you burst through: 46 meat chunks, ichor, a wet burst and a gore stinger, +100. Then the chunks slither back
    together.
  - Without nitro you bounce off, and the wall sinks after about 4 s. Rivals follow the same rules.
- **Review catch:** the first wall screenshot looked like a giant crab: reddish-brown, with hooked claws and shell bumps. The
  orchestrator sent it back to be recoloured and reshaped as Cthulhu's green hide, with suckered tentacles, slit-pupil eyes
  and slime.

### 4. Hell round 3
- **Scenery:**
  - Darker lighting and fog.
  - 12 bodies swaying on chains under 4 spiked arches across the road, more on the roadside gallows, and gibbet cages.
  - Beside the road: iron maidens, racks, breaking wheels, pillories, spiked chairs, chopping blocks, meat-hook frames and
    skull spikes.
  - Blood pools, smears and drips, and a low red mist.
- **Demon chase:**
  - Three stretches per lap, on fast sections only.
  - The DEMON meter fills in 3.75 s while you're below 0.75 × your own top speed (scaled by difficulty, so Hard stays
    possible), and drains when you're faster.
  - A full meter means a grab: the demon lifts the car 25 m over 1.9 s and drops it on the centre line. That's a crush, and a
    ☠ n/3 chip appears.
  - The third crush fails the race. A grab has a 6 s cooldown, there's at most one per stretch, and none in the first 8 s.
- **Lava bridges:**
  - Two straight sections where a 6 m bridge with white-hot edges crosses a lava sea.
  - The lava narrows in over 12 m at the entry. That lead-in fixed the one fall the full-speed test driver had.
  - If you fall off, the car sinks, then you get 'FELL INTO THE LAVA' (an off-track style respawn). Rivals are nudged toward
    the middle.

### 5. Tests

| Test | Result |
|---|---|
| All 11 maps (full build) | 0 errors |
| Memory, 5 round trips each into Deep Sea and Hell | flat (13 textures) |
| Off-road test, Standard, 90 s | Deep Sea: 2.6 laps, 0 off-road, 0 resets. Hell: 3.1 laps, 0 off-road, 0 resets, 0 lava falls |
| Deep Sea wall (builder test) | a nitro car bursts it (+100, cue); a car without nitro is held ~4.5 s until it sinks; rivals follow the same rules |
| Hell demon, full-speed driver, 3 laps | 0 grabs; the meter never passed 60% |
| Hell demon, slow driver, orchestrator's independent test | crushed at about 62 s, 65 s and 80 s → RACE FAILED, grade F |

**A test that lied, then told the truth.** The orchestrator's first "slow driver" only lifted off the throttle above 25 m/s
and was never grabbed. A per-step trace (speed, meter, state) showed why. Hell's downhill sections and nitro pads kept that
car at 40–76 m/s, so it was never actually slow. With braking added, the driver held 25 m/s and the rule worked as specified.
Lesson: a scripted driver's intent ("slow") must be checked against what it actually did (its logged speed) before trusting
a negative result.

### 6. Lessons
- **Plumbing first, briefs second.** Carrying a car and failing a race touched vehicles, main and HUD. Building and testing
  them once let two builders use them in parallel without touching shared files.
- **Look at the screenshots.** The test passed while the flesh wall looked like a giant crab. Only a look caught it.
- **Scale rules with difficulty.** The demon's speed limit is relative to the player's own top speed, so Hard (0.8×)
  is still winnable.

## Follow-up 5 (2026-12-24): catch-up nitro that depends on how far behind the player is

### 1. The request
"With the randomly appearing nitro, when I'm the leader, don't generate too much nitro. When I'm not, generate more based on
how far behind I am, so I can catch up." (Trial 08 follow-up 8 had made canisters respawn ahead of whoever chased the taker.
That treated all cars alike.)

The user also said the Cross-entropy and PPO rivals have felt "not beatable" lately, and asked to only *discuss* that, with
no changes. Nothing was changed for it.

### 2. Who did it
The orchestrator, alone. It's a small change in the canister code it already owns (world.js), plus one call in main.js.

### 3. The rule (CONTRACT v6.5)
A **nitro director** runs every race step and measures the player's gap to the leading rival.
- **Player leading:** a taken canister comes back after 10 s instead of 1.5 s, so fewer are out on the lap. It never
  reappears in the 400 m just ahead of the player.
- **Player behind:** k goes from 0 to 1 over 30 → 450 m behind the leader.
  - Canisters come back faster (1.5 → 0.6 s) and are placed ahead of the player more often (35 → 90%).
  - **Gold catch-up canisters** that only the player can take appear 70–150 m ahead every 14 → 5 s (at most 2 at a time).
  - They show a "+CATCH-UP NITRO" toast. One the player drives past or ignores for 25 s disappears.

### 4. A tuning mistake caught by measuring
The first "leading" version sent 90% of the returning canisters just ahead of a rival. It halved the leader's nitro, but it
also handed the rivals more, which would make them even harder to beat, the user's other complaint. That was reverted to the
original 65% chaser share. The 10 s delay and the 400 m clear zone do the work instead.

### 5. Results
Scripted lane-keeping drivers on the physics-only `sim` hook, 150 s each. Pickups are canister charges per minute.

| Map, situation | Before | After |
|---|---|---|
| Desert, player far behind (Standard, held at 32 m/s) | 12.8 | 16.4–18.0 (+30–40%) |
| Alien Pass, player far behind | 10.8 | 18.0 |
| Desert, player leading (Easy, flat out) | 12.0 | 6.4 (avg of 2) |
| Alien Pass, player leading | 7.5 (avg of 3) | 6.4 (avg of 2) |

- Single runs vary by ±30% (random placement, rival behaviour), so the leading cases were run 2–3 times and averaged.
- Alien Pass drops less because a leader mostly collects its 16 canisters already placed at the start of the race, which
  aren't affected.
- The full build loads all 11 maps with 0 errors.

## Follow-up 6 (2026-12-24): R'lyeh-style architecture for Deep Sea; morbid crushable monsters on Alien Pass

### 1. The requests
1. "For the buildings of the deep sea, make them look much more weird and don't make them just like cuboids (长方体). Make
   them look more like the cave of a monster (魔窟), high and tall just like R'lyeh (拉莱耶)."
2. "This crushing-animal part is super good. I also want you to add some to the alien map and make the monsters as morbid
   as possible."

### 2. The team and the plumbing
- **Deep Sea builder, resumed for round 6.**
- **Savanna builder, resumed for a new job.** It had built herds and animated animals, and it already knew the scene API
  and the check tools, so it was a better fit than a fresh agent.
- Alien Pass is one of the four original built-in maps, not a registered scene, so nothing could hook into it. The
  orchestrator added **CONTRACT v6.6**:
  - `worldExtendScene(id, { build })` gives a built-in map the same scene builder and `fx` helpers, while it keeps its track,
    theme, music and menu entry.
  - `audRegisterCues(id, fn)` adds sound cues to a map that keeps its music.
  - New files `scene_alien.js` / `audio_alien.js` in assemble.sh (`ONLY=alien`).

### 3. Deep Sea round 6
- **Geometry:**
  - Two new generators replace every architectural box. One builds irregular prisms vertex by vertex: no right angles,
    tapering, twisting, leaning, swelling. The other builds vertebra-like columns.
  - The city towers lean at wrong angles, with overhang shards, spiralling tentacle carvings and glowing eye sockets.
  - The gates are twisted towers spanned by warped beams.
- **The lair (魔窟):**
  - The tunnels became living caves: a fanged maw with a fleshy lip and eyes, cartilage ribs, stalactite teeth and dripping
    slime.
  - Nothing comes lower than 8 m over the road, and the colliders are unchanged.
- **Skyline:** 26 spires 60–150 m tall and two citadels in the fog. One is crowned by Cthulhu's tomb door, ajar, leaking
  green light.
- **Review catch:** the first lair screenshots still showed rows of identical rectangular blocks lining the road, exactly
  the 长方体 look the user had complained about. They were sent back and became an irregular bony, fleshy ridge with glowing
  veins and pustules. The bend parapets got the same treatment.
- **Numbers:** draw calls 190 → 197, build 111 → 147 ms.

### 4. Alien Pass monsters
- **14 crushable creatures of 4 instanced types:** many-eyed bloaters on spindly legs, skinless ribbed slugs with beating
  organs and a toothed mouth, pustule brood sacs with tentacles, and darting eyeball spiders. They have glowing veins and
  pulse, writhe and twitch.
- **With nitro:** each type has its own burst, plus a fading slime splat, a crunch, squelch and shriek, and +50:
  - bloaters spray eyeballs and ichor
  - slugs throw ribs and glowing organs
  - brood sacs burst into pus and wriggling larvae
  - the spider's giant eye rolls down the road
- **Without nitro:** a hard slow-down and a sideways glance; the creature rears back and screeches.
- **Placement:** never on jump take-offs or landings, behind crests, on ice, fire or nitro pads, and only one side of the
  road at a time. Alien Pass is crowded, so only about 360 m of its 1503 m lap qualified. To fit 14 creatures, some sit in
  the water pools, where cars are slow anyway.
- **Background horrors:** a rotting carcass whose ribs arch over the fire stretch, a glowing egg-hive wall by the start, and
  nine eye-stalks on the horizon.
- **Numbers:** 168 vs 153 draw calls for the plain map, build 37 ms. Off-road test: 0 events on both builds.

### 5. Integration tests

| Test | Result |
|---|---|
| All 11 maps (full build) | 0 errors |
| Memory, 5 round trips Deep Sea ↔ Alien Pass and Moscow ↔ Alien Pass | flat (94 geometries, 15 textures) |
| Off-road test, Standard, 90 s | Deep Sea: 2.6 laps, 0 off-road, 0 resets. Alien Pass: 3.5 laps, 0 off-road, 0 resets |

**Test infrastructure:** in this round, headless Chrome sometimes hung on closing *after* the results were written. The
machine wasn't loaded (load average about 2), so this is a browser-shutdown problem in the test harness, not the game. The
scripts now carry a hard timeout, and the orchestrator reads the written results instead of waiting for the process to exit.

### 6. Lessons
- **Re-cast an experienced builder for a new map.** The Savanna builder already knew animal rigs, instancing and the check
  tools. It delivered the Alien Pass monsters in one pass, with no shared-code requests.
- **Built-in maps need the same hooks as new ones.** One small `worldExtendScene` function turned "can't touch the original
  maps" into "any map can get a builder".
- **Review against the user's exact words.** "No 长方体" also covers the small pieces: the edge walls were still boxes after
  the towers were fixed.

## Follow-up 7 (2026-12-25): breakable Deep Sea, humanoid Cthulhu, one lava bridge, a holy bridge, night Tokyo, and something to crash on every map

### 1. What the user asked, in four messages
1. **Deep Sea:** a toppled pillar next to a road obstacle could block the whole road. Make every obstacle ("fence") and
   pillar crashable, as weird as possible in a Cthulhu way. The flesh wall had a "pancake face": make it a human-shaped
   animal, but bigger. Plus a question: what is the difference between the orange and the blue nitro? (Answered in chat:
   blue = normal canisters for everyone; orange/gold = catch-up canisters for the player only, when behind; plus the road
   pads.)
2. **Hell:** keep only one lava sea with a narrow bridge (独木桥). **Heaven:** build one too, with holy water instead of
   lava and a holy bridge, plus fountains.
3. **Japan:** a much longer track with a Tokyo part; an erupting Mt Fuji; samurai swinging swords to block you, like the
   Deep Sea tentacles. The voice transcript said "sunrise … waving the swatch"; the orchestrator read it as samurai with
   swords and said so to the user. The city goes to night, with clear reflections of the city lights on the road, as
   modern as possible.
4. **Every map:** something to crash, if it doesn't have it yet.

### 2. Orchestrator plumbing, done before the briefs (rule 22)
- **CONTRACT v6.7, breakables:**
  - World obstacles may carry `o.off` (no collision; the classic AI and RL rivals ignore it) and `o.smash(car, impact)`.
  - Scene colliders may carry the same `smash`. Returning true means it broke: no bounce or push-out that step.
  - Five lines in vehicles.js (veh_walls and the obstacle loop) and two in rl_core.js.
- **CONTRACT v6.8, track version:**
  - A scene that reshapes its track sets `ver` in its def.
  - On the first load of a new version, main.js forgets the rival brains, stats and lap records (`rlForgetTheme`) and the
    player's best scores for that map, once.
  - Tested in headless Chrome:
    - ver 0: nothing wiped
    - ver 2: only Japan wiped, Hell untouched
    - a reload after that: nothing wiped again
- **v6.8 also wrote down:**
  - scenes may change the fog, the sky and the lights at runtime (for a day-to-night district)
  - the shared crashables rule
- **Build list:** assemble.sh now builds `moscow_winter`, `desert` and `greatwall` as scene extensions (v6.6), like `alien`.

### 3. Seven builders in parallel, all re-cast (rule 23)

| Builder | Maps | Work |
|---|---|---|
| Deep Sea | Deep Sea | breakables + humanoid Cthulhu (and one polish pass) |
| Hell | Hell | one lava bridge + 13 crashables |
| Heaven | Heaven | holy-water bridge + fountains + 13 crashables |
| Japan | Japan | longer track, night Tokyo, Fuji, samurai, 16 crashables |
| Seashore | Seashore, Moscow Winter (new files) | 14 + 13 crashables |
| Mars | Mars, Desert (new files) | 14 + 13 crashables |
| Savanna | Savanna, Great Wall (new files) | 14 + 14 crashables |

The Hell and Heaven briefs grew mid-flight. Their crashables add-on was queued to the running builders instead of
starting new ones.

### 4. What was built
- **Deep Sea:**
  - The three stock obstacles became the Watcher (a leaning obelisk with one slit eye, strangled by a tentacle), the
    Reliquary (barnacled, pulsing cyst, blinking eyes) and the Bone Fence (bone posts tied with sinew, a glowing glyph
    membrane between them).
  - The pillars are now tentacle-strangled and break standing, falling or lying.
  - With nitro: full speed, +40, shards, ichor and crawling things. Without nitro: 60% speed and a short jolt; never
    blocked.
  - The flesh wall became a crouching Cthulhu about 42 m tall: knees beyond the road edges, its gut filling the road,
    clawed hands, folded wings, and a real head.
- **Hell:** kept the longer, straighter lava sea (t 0.632–0.680). All the round-3 falls happened on the other one, which
  began right after a hairpin. The removed stretch got its walls, nitro pad, canister and obstacle back.
- **Heaven:**
  - One holy-water sea on the straightest stretch (t 0.840–0.890), crossed by a 6 m marble deck with gold runes, three halo
    arches, light braziers and angel statues. Falling in triggers 'FELL INTO THE HOLY WATER' and a respawn.
  - A grand fountain past the gates, plus six more on plazas and islands, cost 4 draw calls in total.
- **Japan:**
  - The lap went from 1,580 m to 2,809 m (1.78×), with a flat Tokyo district covering 37% of it and `ver: 2` set.
  - Day turns to dusk and night over about 150 m.
  - The district has about 110 lit skyscrapers, LED screens, neon with made-up glyphs, an elevated expressway and train,
    a lattice tower, a scramble crossing and vending machines.
  - The wet-road reflections are a half-resolution mirror of the lit objects only, running only near the city.
  - Fuji erupts every 40–60 s.
  - Four pairs of samurai give a 1.45 s wind-up, then a glowing decal marks the half of the road the katana will sweep.
- **Crashables on nine maps, all on the v6.8 rule:**
  - Seashore: sandcastles, flamingos, beach balls, buoys, crates, surfboards
  - Moscow: snowmen, matryoshkas, ice sculptures, samovars, firewood, crates
  - Mars: crystals, supply pods, solar racks, frost boulders
  - Desert: cacti, amphoras, spice stalls, cat statues
  - Savanna: termite mounds, hay and gourds, safari crates, water jars
  - Great Wall: terracotta warriors, lantern racks, porcelain, firework crates
  - Hell: skull piles, corpse cages, imps, tar barrels, impaled bodies
  - Heaven: crystal urns, harps, holy clouds, offering chests, stained glass
  - Japan: sake barrels, lantern racks, straw bales, taiko drums, vending machines, barriers, ramen carts, signboards
  - Alien Pass keeps its v6.6 creatures, which still block without nitro.

### 5. Review catches
- **Cthulhu's head:** the first humanoid version passed every test, but from the player's approach the head read as a
  hooded man with sleepy, half-lidded eyes, and the face-tentacles vanished against the body. One polish pass gave it a
  domed mantle, a scowling brow, burning slit eyes plus four small ones, and 11 long tentacles hanging over the gut, with
  light undersides so they read.
- **Nothing else was sent back.** Each sheet was checked for the effect being readable at speed and for the rule being
  the same everywhere.

### 6. Integration tests (full build, Standard)

| Test | Result |
|---|---|
| All 11 maps, menu cycle and two load passes | 0 errors; memory falls (232 → 81 geometries, 32 → 13 textures) |
| 40 s race on every map, autopilot with nitro | 0 errors, 0 resets on all 11 |

- **Builders' own off-road tests:** 0 off-road and 0 resets everywhere except one off-road event on Great Wall at
  t ≈ 0.526 (305 km/h on nitro). The plain built-in track does the same, so it isn't new.
- **CEM and PPO rivals barely moved** in the race test (fresh browser, untrained brains, no warmup). The live version does
  exactly the same, so nothing regressed.
- **Japan frame cost:** about 40–50% slower than Great Wall or Alien Pass, in line with the other new maps. The night city
  is cheaper than the countryside: trees are the cost, not the reflections.

### 7. Lessons
- **Plumbing first paid off again.** Every builder used the same `smash`/`off` hooks and `ver`, and none asked for shared
  code.
- **One rule, repeated word for word, beats seven designs** (SWARM rule 24).
- **Shared tools in /tmp rot.** macOS cleaned the shared headless-browser install mid-round, and every builder installed
  its own (rule 25).


## Follow-up 8 (2026-12-25): a kaiju wrecking night Tokyo, with rubble on the road

### 1. What the user asked
"For the Tokyo part at night, I want some Godzilla to destroy the building and some part of building will fall on the
race trail. If I have the nitro, I can crash them."

**IP rule applied by the orchestrator:** Godzilla is a trademarked character, so the brief asked for an ORIGINAL giant
kaiju of that genre, never named Godzilla and not a copy of its design. The user was told this in the reply.

### 2. Plumbing first (rule 22): CONTRACT v6.9, scene-owned road obstacles
The rubble has to be solid without nitro, and rivals must steer around it rather than pile into it. The rivals' dodging
code only knows `api.obstacles`, so v6.9 lets a scene append its own entries there:
- same shape as the world's, plus the v6.7 `off` and `smash`
- FIXED positions only, because the rivals cache an obstacle's lateral position; toggle `off` to appear or disappear
- radius about 3.5 m per entry, so several entries cover a wide block

### 3. What was built (Japan builder, rounds 4 and 5 of its work)
- **BASALTOR**, an original kaiju about 46 m tall standing 55–60 m from the road: open hinged jaw, clawed arms, legs
  mid-stride, a long curving tail, basalt plates with pulsing magma seams, cyan crystals and four glowing eyes.
- **Three smash stations** (t 0.535, 0.605, 0.775), triggered about 170 m ahead so the player always sees the smash. Each
  is placed 20–35° off-centre, clear of the HUD, with the target buildings lowered to 28–32 m so the kaiju towers over them.
- **Rubble:** slabs, a girder, a broken neon sign and an LED panel fall after a 1.4 s warning decal. They land on ONE side,
  as 4 fixed `api.obstacles` entries of radius 3.2.
  - With nitro: crash through at full speed, +50 'SMASHED THROUGH THE RUBBLE'.
  - Without nitro: solid. The player steers around it; so do the rivals.
  - Clears after 8–16 s, or crumbles when smashed. Buildings rebuild out of sight; `reset()` restores everything.

### 4. Review catches (two passes)
- **The kaiju did not read as a monster.** The first version was 66 m tall at 190–270 m, and from the road it was a dark
  blob: no readable head, limbs or tail, and none of its eyes, magma cracks or crystals were visible at night. The
  orchestrator sent it back with specific instructions: come closer, shrink if needed, glow in its own right, and build a
  silhouette with separated limbs. The rework reads correctly.
- **The rubble was too dark** to see in time on night asphalt (the builder flagged this itself). It now has hot rebar,
  amber edge glow, flashing beacons and lit dust, and the warning decal is twice as bright.
- **A foot clipped the elevated train viaduct** during walk-in at one station: sent back as a small fix.
- **The builder also dropped its own compromise.** Its first version had only two kaiju smashes plus one "aftershock"
  collapse with no kaiju, because of the camera's narrow vertical angle. After the rework all three stations show the
  kaiju itself.

### 5. Tests (Standard)

| Test | Result |
|---|---|
| all.js | 0 errors |
| Leak, 5 Japan ↔ Alien round trips | flat (94/15 per round; 86/14 after a city race) |
| hotspots | 0 off-road, 0 resets, 2.15 laps in 90 s |
| 3-lap race | all 6 cars finish |
| Rubble with nitro | crashed through, +50 |
| Rubble without nitro | blocked and bounced, then steered round it |
| A rival meeting rubble | got past, closest approach 4.7 m, never stuck |

City frame cost is unchanged (132/107 ms before and after the rework); city draw calls 162/100 → 185/103.

### 6. Lessons
- **"Looks right" is a test the builder cannot run alone.** Every automated check passed on a kaiju that was visually
  unreadable. Only looking at the screenshot caught it (SWARM rule 11, again).
- **For a night scene, readability means self-illumination.** Detail that isn't emissive doesn't exist after dark: the
  fix for both the kaiju and the rubble was the same, make the thing glow.
- **Interrupted work resumes cleanly.** A usage limit killed the builder mid-round; because builders own whole files and
  never commit, resuming it lost nothing.

## Follow-up 9 (2026-12-26): "I didn't see gojila" — plus an F1 engine, demons on the leader, and one Cthulhu a lap

### 1. What the user asked, in five messages
1. "I didn't see gojila for now" (after follow-up 8 shipped).
2. "for Deep Sea, I only want one crash for Cthulhu for each round."
3. "Try not to implement the demon chasing in hell always on me, implement on the first car."
4. "choosing the first car to be star means the first car in each game, not keeping the last one."
5. "every time I accelerate, give me the sound of engine like a F1 fornula."

### 2. The kaiju: three passes, and the orchestrator's own spec was wrong twice
This is the round's real lesson, so it is worth the detail.

- **The bug report was reproduced before anything was changed.** A real-time race with the actual chase camera, screenshots
  every 0.35 s across the whole city stretch. Evidence: at 110 m out the monster was not on screen at all; the only frame
  containing it had a sliver of body jammed in the top-right corner behind the SCORE panel; at impact the flash whited out
  the frame. Meanwhile the trigger log showed the stations firing 2–3 times a lap. **The feature "worked" and was invisible.**
- **Pass 1 (follow-up 8's build):** 46 m tall, 51–55 m from the road, trigger at a fixed 170 m. At 80 m/s that is 2.1 s, and
  by then the giant is nearly overhead, in the one place the chase camera (about 18° above the horizon) cannot show.
- **Pass 2, on the orchestrator's spec "150–250 m away, 70–90 m tall":** the builder hit those numbers exactly and the result
  was a grey speck down the avenue, about 10–13% of frame height, with one of the two giants stranded in the daytime
  countryside. **The spec was the bug.**
- **Pass 3, corrected spec:** 150–180 m tall, back in to 110–160 m, both inside the night city, each at the end of a 400 m
  straight aimed at it, and the city layout free to be reshaped to get that sightline. Crucially the brief stopped
  describing the look and started setting **pass/fail numbers**: at least 25% of frame height at impact, at least 15% at the
  trigger, at least 3 s on screen before impact, at least 8 of 10 body points unobstructed, night at both stations.
- **What shipped:** one station, not two, and further from the road than asked (291 m), because closer put the head behind
  the timer panel at the moment of impact. Every acceptance number passed: 26.7% at impact, 24.0% at the trigger, 3.70 s
  before impact, 10 of 10 points visible, night = 1.00. The builder reported the two deviations instead of hiding them.
- **Layout moved to make the shot:** the lattice tower and the elevated expressway were relocated, the avenue's east side
  became a low-rise strip, and the ground under the giant was flattened. The track itself never changed (`ver: 2` kept).

### 3. The other four
- **Deep Sea:** one Cthulhu wall a lap. The builder chose which to keep on the same grounds the Hell builder used for the
  lava bridges: the removed one sat 110 m past the start line, where the pack arrives bunched and without nitro; the kept
  one (t 0.238) has a temple portal to read it through and a nitro pad on the straight before it. It also took a fairness
  fix it had spotted itself: the shoggoth no longer catches a player while Cthulhu is holding them, which was two
  punishments for one mistake.
- **Hell:** the demon now hunts whoever leads, by `car.place`. Only the player can lose the race to it. The builder tried
  switching target mid-chase first and found it never caught anyone, because a car that slows down is overtaken at once, so
  it locks on at the start of a stretch instead. Honest caveat in its report: in a normal race rivals are rarely slow
  enough to be grabbed.
- **The star (orchestrator, main.js):** it used to mark the algorithm with the best SAVED lap, so it carried over between
  games and could star several cars at once. It now marks the single rival leading the current race, live, and nothing in
  the menu. Labels became "LEADING RIVAL" and "· LEADER".
- **The F1 engine (new file `audio_engine.js`, contract v6.10):** the orchestrator added the seam (`audRegisterEngine`,
  `musicEngine` called every rendered frame with speed, throttle, nitro, airborne, surface, paused); the builder wrote the
  synth. 29 nodes built once, 6 sources, 7 gears from a 4,200 rpm idle to a 15,000 rpm redline, upshift cuts of 45 ms,
  downshift blips, lumpy idle, overrun crackle, turbo layer on nitro.

### 4. Tests

| Test | Result |
|---|---|
| All 11 maps, menu cycle and two load passes | 0 errors; memory falls (236 → 83 geometries, 32 → 13 textures) |
| 40 s race on every map | 0 errors, 0 resets on all 11 |
| Star follows the leader | 12 snapshots, 0 mismatches; handover forced across 5 rivals, all correct; no star in the menu |
| Engine loudness | about 10 dB under the music (music 0.184, music + full throttle 0.189) |
| Engine spectrum at full throttle | 0% below 150 Hz, centroid 2.3 kHz |
| Engine clicks at 12 gear changes | none |
| Hell, player slow but NOT leading | 8 hunts, all on the leader, player targeted 0 times |
| Hell, player slow AND leading | 3 crushes, RACE FAILED |
| Deep Sea | exactly one Cthulhu encounter per lap over 3 laps |

### 5. Lessons
- **An orchestrator spec can be the bug.** Two kaiju passes failed because the brief prescribed distances and heights that
  were geometrically doomed, and the builder faithfully met them both times. What finally worked was giving the builder the
  GOAL as measurable acceptance numbers and the freedom to move the city to hit them.
- **Reproduce the user's complaint with the user's camera before briefing.** The trigger logs said the feature worked;
  only real-time frames from the chase camera showed it was invisible.
- **A builder that reports its own deviations is worth more than one that hits the spec.** This one shipped one station
  instead of two and said exactly which numbers it missed and why.
- **Silent seams need loud tests.** `musicEngine` swallows exceptions so a bad engine can never break a race, which also
  means a broken engine is inaudible rather than obvious; the builder was told to measure RMS, spectrum and clicks instead
  of trusting it.


## Follow-up 10 (2026-12-26): the engine sound is removed

"The engine sound is so weird. Cancel them all in this game. I still want to enjoy the music."

The F1 engine note shipped in follow-up 9 and was deleted the next day, in full:
- `swarm/parts/audio_engine.js` deleted, and dropped from the assemble.sh file list.
- The seam went too: `audRegisterEngine` and `musicEngine` removed from audio.js, and the per-frame call removed from
  main.js. No dead hook was left behind, so nobody re-adds an engine note by accident.
- CONTRACT v6.10 now records the removal and says not to add one again without asking.
- Verified: all 11 maps load with 0 errors, and the music still starts and plays (43 voices in a Japan race, context
  running, correct theme). The game's sound is the music alone again.

**Lesson.** A whole feature can be measured, tested and still be wrong, because the measurements answered "is it correct?"
and the user was answering "do I like it?". The build was verified honestly (loudness 10 dB under the music, no clicks at
any gear change, flat node count) and none of that was the point. When the only real test is taste, ship it small, ask
early, and delete it whole rather than keep tuning it.


## Follow-up 11 (2026-12-26): portal gates on Alien Pass, and the star finally on the right car

### 1. "When I'm the first car, I didn't have any star on my hat"
The follow-up 9 change was still wrong, and the user caught it. The star had been moved from "best saved model" to
"leading RIVAL", which excluded the player entirely: lead the race and the star sat on whoever was second.
- It now marks whoever is 1st **overall**, the player included.
- The player's car gets its own gold star sprite above the roof. A name tag would not work there: tags fade out closer
  than 12 m and the player's car sits about 10 m from the chase camera, so it would always be invisible.
- The HUD label became "★ 1st: <name>", showing "YOU" when it is the player. `resetRace` clears it.
- Verified by forcing the lead onto each of the six cars in turn: the star landed on the right one every time, the
  player's sprite appeared only when the player led, and nothing was starred in the menu.

**Lesson:** two rounds in a row, a marker was "fixed" into something the user had not asked for. "Mark the first car"
meant the first car, not the first rival. When a request names a thing the user can see, re-read it literally.

### 2. Portal gates (Alien Pass trial)
The user asked to try portals on one map first: random gates, matching colours linked, carrying you forward "but not
too far".
- Three colour pairs (cyan, magenta, amber), each jump gaining 100–140 m, about 2.5 s. Gates rise from the road, stay
  open 20–30 s, sink, and reopen elsewhere; the layout is reseeded every race so the spots cannot be learned.
- A gate never opens within 110 m in front of the player and will not close while the player is near it. Each arch has
  a 40 m light beam so both ends are visible from a distance.
- Exits are validated against zones, jumps, obstacles and creatures; creatures burrow away to clear a spot when nobody
  can see them; if every spot is taken the car simply drives through. A 35 m clear run-up is required at the entry,
  a rule the tests forced after one random layout put a creature 14 m before an arch.

### 3. Plumbing: contract v6.11 `fx.teleport`
The builder asked for the teleport bookkeeping to move into main.js rather than have every map copy it. It was right:
the hand-rolled version needed a manual `prog` credit and a workaround for the engine's own "ignore jumps over 75 m"
rule.
- `fx.teleport(car, x, z, angle)` advances `prog` by exactly the distance jumped, updates `lastT`/`lastGoodT`, clears
  the off-track and stuck timers, moves the mesh, and returns the metres gained.
- It snaps the chase camera for the player (`cameraSnap()`), which fixed a half-second swoop after every jump.
- It sets `car.portalT = 2`: passes made by the jump earn no overtake points, the same rule as an off-track reset.
  The orchestrator decided this when the builder asked, rather than leaving it to the scene.

### 4. Balance, decided from the builder's own numbers
Left alone, an aiming player took 3.75 jumps a race against the rivals' 2.15. Classic rivals now aim for a gate 60% of
the time when one is near their line, steering through their normal lane choice so the AI still dodges obstacles first.
The ratio fell from 1.7 to 1.3 (player 2.33, rivals 1.80), which keeps a reward for lining gates up without handing the
player free seconds.

### 5. Tests
- Lap integrity was the one bug that could ruin a race, so it was hammered: ~30 three-lap races with portals and 4
  without, progress, position and laps checked every 6 steps, 0 problems, all 6 cars finishing every time, laps credited
  only on a real line crossing. Gates stay between 6% and 95% of the lap so a jump can never cross the line.
- 35 of 35 scripted jumps passed across 5 random layouts: high speed, low speed, airborne, stunned, a rival, and two
  cars through one gate at once (they emerged 5.6–7.6 m apart).
- All 11 maps: 0 errors, memory flat, hotspots 0 off-road and 0 resets, draw calls +8 for the portals.

### 6. Shipping around a builder mid-flight
Japan was 496 lines into its rain-and-reflections round when these were ready. Rather than wait or risk shipping a
half-built feature, the orchestrator assembled the deliverable from the working tree with the LIVE (HEAD) Japan files
substituted in, then committed everything except the two Japan files. The build stays consistent with what is committed,
the user gets the fix immediately, and the builder keeps working undisturbed.

**Known, not ours:** rivals occasionally take an off-track reset at t≈0.204 on Alien Pass. It happens with portals off
too, so it is the built-in corner after the nitro pad at 0.188–0.202, in world.js.


## Follow-up 12 (2026-12-27): the Hell demon becomes a real pursuit

### 1. What the user said
"For the hell part, I think the judge for demon has almost no use. Make it much more extreme for the first car."

"The judge" = the condition deciding whether to grab. The round-5 rule only hunted a car that had spent about 3.75 s
below 75% of road top speed. A leader is almost never that slow, so the demon was decoration. The builder had predicted
exactly this in its own round-5 report ("real rival grabs will be rare"); the user then played it and reached the same
conclusion.

### 2. What replaced it
A visible pursuit instead of a hidden timer.
- The demon locks onto whoever is 1st at the start of a stretch, sweeps in from ahead, then chases along the road at
  50 m/s, just under a car's 50 road top speed and far under nitro's 80. It cuts the inside of bends, so it gains in
  corners. It grabs after holding within 6 m for 1.0 s.
- **The stretches were moved so each ends where the leader must brake:** the caldera plunge into hairpin A, leg 2 into
  hairpin B (replacing the start straight, where nothing ever happened), and the bone bridge into the last bend. The
  demon now follows up to 30 m past a stretch end if it is already within 14 m, instead of giving up right at the line.
- **Fury:** every escape makes it 1.5 m/s faster and lets it follow 5 m further, up to 5 levels; a grab drops it to 3
  levels below zero. So a clean leader gets a few free escapes before the pressure builds. Even at maximum fury it tops
  out at 57.5 m/s, so a saved nitro charge always gets you away.
- Unchanged: only the player can lose the race (3 crushes), rivals recover and keep racing, and no car is grabbed while
  ghosted, stunned, airborne, just landed or under 8 m/s.

### 3. The orchestrator's call, and the trap it avoided
The builder's first attempt was honest and short of the goal: a full-pace leader was grabbed **0** times, which is the
user's original complaint. It stopped and asked rather than guessing. The orchestrator said push, but set the limit
that matters: three crushes fails the race, so if leading well meant 2-3 grabs a race, good players would fail
constantly. The acceptance bar became a DISTRIBUTION, not an average: a full-pace leader must fail no more than about
1 race in 5.

| Scenario (Standard, 3 laps, 5 races each) | Player grabs 0 / 1 / 2 / 3+ | RACE FAILED |
|---|---|---|
| Player leads at full pace (87-97% of the race) | 0 / 4 / 1 / 0 | 0 of 5 |
| Player leads but sloppy (42 m/s cap) | 0 / 1 / 3 / 1 | 1 of 5 |

All three hunting grounds are live: a full-pace leader is caught at hairpin B; sloppy leaders at hairpin A (4),
hairpin B (5) and the last bend (1). 22 of 22 grabs came within 3 s of a corner tighter than 80 m, none on a straight.

### 4. Tests
- all.js 0 errors; hotspots Standard 3 laps, 0 off-road, 0 resets; all 6 cars finish every race except the one the
  player failed by design; 6 grabbed rivals recovered to 49-77 m/s within 12 s and all finished.
- Regressions held: a slow leading player still reaches 3 crushes and RACE FAILED; a slow player who is NOT leading is
  never targeted (the demon grabbed rivals 4 times in that test instead).
- Known, unreproduced: 2 off-track resets across 12 races, both rivals, after stalls of up to 5 s; two diagnostic races
  could not reproduce it.
- Known limit, reported by the builder rather than hidden: from the player's own chase camera the demon is only visible
  for roughly the last 6-9 m. The gap chip, the quickening wingbeats and the 14 m shriek carry the threat before that.

### 5. Lessons
- **"Almost no use" is a tuning bug, not a feature bug.** The mechanic worked exactly as specified and was worthless in
  play. What fixed it was changing WHERE it happens (stretches that end in braking zones) as much as how hard it hits.
- **Set the acceptance bar as a distribution when a mechanic can end a race.** An average of "1-2 grabs" would have
  hidden the case that actually matters: the good player who leads all race and fails anyway.
- **A builder that reports 0 and asks is worth more than one that quietly hits a number.** This one measured its own
  failure, named the two levers, and waited for a decision.


## Follow-up 13 (2026-12-27): rain, real reflections, random destruction, and earthquakes in Japan

### 1. What the user asked, across four messages
1. "The Godzilla in Japanese map should be random, can't always produce the ruin of the building in the same place.
   Also make the city raining and make the reflection much more real."
2. "I think I also said the night of Japan should have some rain."
3. "The volcano in Japan didn't erupt anymore, always erupt."
4. "And Godzilla destroyed the building. They should be random. I think there was one version that did it really good.
   Also figure out some earthquake mechanism. It can be combined with the volcano erupt, so don't have to always erupt,
   just have some random probability."

Message 4 supersedes message 3: random eruptions tied to earthquakes, not a permanently erupting volcano.

### 2. A builder was lost mid-round, and it cost nothing
The Japan builder was stopped by the harness with 496 lines of unfinished rain work in its files. Because builders own
whole files and never commit, the work survived on disk and parsed. A new builder was briefed with the file state, the
three-pass kaiju history and the git commits to diff against, and picked it up. Meanwhile the orchestrator shipped three
unrelated releases by assembling from the working tree with the LIVE Japan files substituted in, so a half-built feature
never reached the user and the builder was never blocked.

### 3. "One version did it really good" — a diagnosis, not a restoration
The user remembered an earlier kaiju whose destruction looked better. The builder diffed commit 73c76f1 against today
and found THREE reasons the current smash was invisible at racing speed, none of which was the obvious one:
- the chosen tower stood BEHIND the giant as seen from the road;
- the collapse dust was fogged out at 400 m and mid-grey against the night;
- nothing fell anywhere near the player.
The third was the real answer. What made pass 1 read was a building collapsing about 50 m from the road. So each
landing spot now has its OWN roadside tower, toppled away from the road by the shock wave 0.15 s after the blow and
left burning, with the road rubble thrown out of that building. From pass 1 it also restored the impact flash (at
0.9 opacity and 62 m, about 8% of frame height, not the old full-frame white-out), the dust volume ratio, the base dust
ring, the building shake and the burning wreckage. The far tower now shears its top off and topples it separately while
the stump leans and sinks.

### 4. What else shipped
- **Rain**: night-only, fading with the existing dusk/dawn ramp, instanced streaks and splashes, neon-tinted per drop and
  heavier inside the nearest street-lamp halos, 2 draw calls. The builder found and fixed a real bug: rain was culled at
  the fixed city height, so it vanished during part of the ramp; it now follows the road height.
- **Reflections**: Fresnel, depth-driven blur, puddles with dry patches, raindrop rings and chop, the two nearest cars
  mirrored, and the kaiju, towers, rubble, beacons, fires and lanterns all on the mirror layer.
- **Random destruction**: 4 towers, 3 attacks, 7 landing spots; 14 passes produced 11 distinct combinations and never
  repeated a tower or spot twice running, with the rubble always down before the player arrived (minimum margin 1.03 s).
- **Eruptions and earthquakes**: Fuji always smokes, glows and shows cooled lava rivers, so it never looks dormant.
  Eruptions fire on a random chance per 7-12 s window rather than a fixed timer. A big eruption is followed 3.4-5.8 s
  later by a quake: foreshock rumble and a flashing hazard decal, then a 0.6 m camera shake decaying over 5.5 s, swinging
  lanterns, rooftop dust, a 1.7 s grip wobble that cannot push the car off the road, and a rockfall on ONE side always
  placed at least 4.3x the player's speed ahead. Kaiju blows shake the city too, with a 24 s cooldown so the two never
  stack.

### 5. Tests

| Check | Result |
|---|---|
| Acceptance on all 4 towers (real race, chase camera) | impact 30.7-41.6% of frame height (bar: 25), trigger 24.5-33.9% (bar: 15), 3.48-6.38 s on screen (bar: 3), 8-10 of 10 body points visible, night = 1 |
| hotspots japan Standard | 0 off-road, 0 resets |
| All 11 maps | 0 errors; memory flat over 5 Japan to Alien round trips |
| 3-lap race | all 6 cars finish, 0 resets |
| Rubble, 7 spots | nitro through at 80 m/s +50; without nitro blocked then steered round; rivals past, 0 stuck |
| Rockfall, 7 spots | nitro through +50; without nitro breaks at 60% speed; rivals past, 0 stuck |
| Eruptions/quakes, 5 laps | 12 eruptions (3 big), 3 quakes at 3 different spots, 0 resets |
| Camera shake | 0.000 m parked and calm, up to 0.79 m during a quake |
| City frame cost | +0 to +5% against an unchanged control map, inside the 15% budget; draw calls unchanged or lower |

### 6. Lessons
- **"Make it random" was the smaller half of the request.** The user also said an older version looked better, and that
  sentence contained the real bug. Chasing the remembered version led to a diagnosis (nothing collapsing near the player)
  that no amount of tuning the current one would have found.
- **Losing a builder mid-round is survivable if builders own whole files and never commit.** The substitution trick
  (build with the live version of the in-flight file) let three releases ship past a half-finished feature.

## Follow-up 14 (2026-12-28): climb straight out of the lava, and no jump scares

**User:** "Every time I come out from the lava or water from heaven, my car will directly be able to run, not stuck
there. ... By the way, delete the jump scare in Deep Sea. That's not what I want."

### 1. Shape of the round
Both items are small and well understood, so the orchestrator did them alone (SWARM rule 7) and shipped them as their
own release while a builder started on the larger Hell request from the same message. Rule 15 again: ship the finished
slice, do not make the user wait for the slow half.

### 2. The frozen second and a half
Falling into Hell's lava or Heaven's holy water called `fx.respawn`, which applied the **off-track** rules: `penaltyT =
1.5` (the frame loop `continue`s past the car entirely while it counts down), then 2.5 s of ghosting, −150 and a reset.
That freeze is right for cutting a corner — it is the price of a shortcut. It is wrong after a fall, because the fall
has already been paid for twice: the 1.2 s sink animation plays first, and `placeCar` zeroes all speed. The player was
being punished three times for one mistake, and the third one took away the controls.

**Contract v6.12.** `fx.respawn(car, label, opts)` gained two options rather than changing the rule for everybody:

| option | default | meaning |
|---|---|---|
| `freeze` | `1.5` | seconds frozen on the road; `0` = driveable on the frame it reappears |
| `roll` | `0` | the speed in m/s it rolls away with, so a respawn is never a standing start |

The ghost window is always added on top of `freeze`, so a 0-freeze car still cannot be rammed while it blinks back in,
and the player still pays −150. Hell and Heaven each pass `{ freeze: 0, roll: 18 }`; every other respawn in the game,
including the ordinary off-track reset, is untouched.

### 3. The jump scare
Deep Sea had a drowned face that lunged out of the murk at the camera every 45–80 s, with a shriek cue. Deleted: the
`face` group, the `scare` state and its step, the animation push, the reset line, and the `scare` cue in
`audio_undersea.js`. The *red eyes that open at the roadside* in the same block are not a jump scare
and stayed. Written into the contract as a standing rule: dread comes from what is always there — silhouettes, scale,
eyes in the dark — never from something thrown at the camera.

### 4. Tests

| Check | Result |
|---|---|
| Hell + Heaven, 160 s each, autopilot steered off the bridge on purpose | 72 falls: every one `penaltyT 0`, `ghostT 2.5`, back on the road at exactly 18 m/s |
| Ordinary off-track reset, same races | still `penaltyT 1.5`, speed 0 — unchanged |
| Both races | FINISHED, 0 page errors |
| All 11 maps | load clean, 0 errors, memory still falls 229→86 geometries / 32→15 textures over two passes |
| `scare` references anywhere in the repo | 0 |

### 5. Lessons
- **An option beats a new rule.** The freeze is correct for the case it was written for. Adding `freeze`/`roll` to the
  one shared function let two scenes opt out without nine other scenes silently changing behaviour.
- **Count how many times one mistake is charged.** Sink animation, lost speed, frozen seconds, score, ghost: five
  penalties for one fall. The user felt the one that took the controls away.

## Follow-up 15 (2026-12-28): the game was starving whoever was winning

**User:** "When I'm the first one in every map, the nitrogen is not enough to always do acceleration. That's not right."

### 1. Measure first (SWARM rule 21)
Before touching anything, three races a map with the player leading 80–92% of the time:

| map | boosting while 1st | longest dry spell | canisters/min |
|---|---|---|---|
| Hell | 45% | 8.6 s | 6.8 |
| Deep Sea | 59% | 9.0 s | 12.2 |
| Mars | 68% | 3.0 s | 14.6 |
| Alien Pass | 78% | 4.1 s | 17.3 |

Hell, the map whose entire design is "the leader is hunted and nitro is the only escape", had the worst nitro supply in
the game — a leading player could go **8.6 seconds with nothing at all**.

### 2. Three rules, and the third was the real one
The v6.5 nitro director paid for its catch-up help by starving the leader. Two rules were obvious in the code
(`NIT_LEAD_RESPAWN = 10 s`, `NIT_LEAD_CLEAR = 400 m`). The third was not: on every canister respawn the director picks a
car to place it in FRONT of, and while the player led, that car was always a *chaser* — by definition behind the player.
Every respawned canister was being posted backwards down the road. Loosening the two visible constants alone moved Hell
from 6.4 to 7.3 canisters a minute; adding a leader's share of placements took it to 12.6.

### 3. Tests

| Check | Result |
|---|---|
| Canisters/min while leading, 3 races a map | Hell 6.8→12.6, Japan 13.5→14.6, Alien 17.3→20.2, Deep Sea 12.2→15.0, Mars 14.6→16.8 |
| Boosting while leading | 45→59%, 56→61%, 78→83%, 59→66%, 68→74% |
| Longest dry spell while leading | Hell 8.6→5.0 s, Deep Sea 9.0→6.6 s, Mars 3.0→1.9 s |
| All 11 maps / 40 s race on each | 0 errors, memory still falls 229→86 geometries |
| Catch-up help when behind | unchanged; gold canisters still never given to a leader |

### 4. Lessons
- **A difficulty rule in one file can cancel a feature in another.** Hell's demon and the nitro director were written
  months apart by different builders, and together they made a punishment with no escape. Added to the contract: never
  design a punishment that needs nitro without checking what the director does to that car's supply.
- **The visible constants were the decoys.** Two named constants said "the leader waits longer"; the rule that actually
  starved the leader had no constant at all, just a `tgt` chosen inside a loop.

## Follow-up 16 (2026-12-28): more portal gates, and more random

**User:** "Set the portal in alien map more random and set more."

### 1. How thin the trial actually was
Measured on the shipped build across 8 races: of three pairs, only **1.88 were open at any moment**, a race averaged
**3.0 jumps**, and **one race in eight had no jump at all**. Every jump was 100–140 m — 13 distinct lengths across the
whole sample, so the gates were interchangeable.

### 2. The change (orchestrator alone, one config block)
Five pairs instead of three (lime and violet join cyan, magenta and amber), and every narrow range widened: jump
70–210 m (was 100–140), life 10–34 s (was 20–30), gap 1–7 s (was 2–5), and each pair now starts on its own random
0–9 s clock instead of a fixed 3-second ladder.

### 3. Tests

| Check | 3 pairs | 5 pairs |
|---|---|---|
| gates opened over 8 races | 32 | 72 |
| open at once (avg / max) | 1.88 / 2 | 4.07 / 5 |
| distinct jump lengths | 13 | 39 |
| jumps per race | 3.0 (one race: 0) | 10.5 (lowest: 7) |
| overlapping arches | 0 | 0 |
| player's laps over 6 full races | 3.00 every time | 3.00 every time |
| off-track resets / page errors | 0 / 0 | 0 / 0 |
| draw calls on the map | 199 | 221 |

### 4. Lessons
- **"More random" is a measurable claim.** Counting distinct jump lengths (13 → 39) says more than any amount of looking
  at it, and it caught that the old range was too narrow to produce variety at all.
- **Check the safety rules still bite after you loosen the fun ones.** The 45 m separation between gates was written for
  six gates; with ten it had to be re-verified, and 8 races with 0 overlaps is what made the change shippable.

## Follow-up 17 (2026-12-28): the demon stops throwing cars and starts dragging them

**User, over three messages:** "The leading punishment in hell is totally a bug. I didn't accelerate for almost five
seconds but got no punishment. Make it so that once you are the first one, you are always caught by the demon, and if
you don't accelerate in three seconds, you are immediately thrown." … then "Make the demon just drag the first car, make
it slower. Don't even throw it, delete all the throw the car into the air."

### 1. The complaint was a real bug, and reproducing it first found two causes (SWARM rule 28)
Ten scripted lift-offs on the shipped build, throttle released for 5 s while leading, at ten places round the lap:
**grabbed in 0 of 10.** The demon sat **1 metre** behind a car that had stopped dead, for five seconds, and could not
touch it.

1. **An inverted fairness guard.** `fair = ... && T.speed > 8` meant a car below 8 m/s could not be grabbed. Written to
   protect a car that is genuinely stuck, it made *slowing down the perfect defence against the thing that punishes
   you*. Deleted; only the guards that protect a car which cannot react survive (held, stunned, ghosting, airborne).
2. **The demon only existed in a third of the lap.** The three hunting grounds covered 34.5% of the track; in the other
   65% nothing hunted anybody. Three of the ten lift-offs had no demon on the map at all.

### 2. Two direction changes mid-round (SWARM rules 8 and 10)
The round was briefed, re-briefed and re-briefed again without ever restarting the builder — messaged in flight each
time, which kept 600+ lines of gore work that was never in question:
- brief 1: a four-tier ladder on top of the existing three-stretch hunt;
- brief 2 (after the bug report): permanent chase on the leader, three seconds off the throttle = taken;
- brief 3 (the next message): **delete the throw entirely**, replace it with a drag.

Everything about lifting a car is gone from the code rather than flagged off: `carry`, `drop`, `SCHEL_D_LIFT`,
`SCHEL_D_CARRY`, `crush()`, the squash, and both `fx.hold`/`fx.release` calls in the demon. The lava sink is now the
only user of the carry API in Hell.

### 3. What it does now
Permanent pursuit of whoever is 1st, anywhere on the track. Three seconds off the throttle while leading and it takes
you on the spot. It latches to the back of the car and hauls: **38–52% of road top speed depending on tier, 3.0–5.5 s**,
with full steering, braking and throttle kept the whole time — never a freeze, never a hold, never airborne. Nitro tears
it off in the same physics step, and the latch rips out a charge as it bites. A DAMNATION meter fills while leading and
drives four tiers: HUNTED, MARKED (geysers time themselves to your arrival), ENRAGED (closer, faster, a fourth killing
ground), DAMNED (a second demon, and the car left burning afterwards).

### 4. Two findings from the builder worth keeping
- **Nitro *pads* were granting free immunity.** The "nitro holds it off" clamp keyed on `car.nitroT`, which a roadside
  pad sets exactly like a spent charge — so a leader got ~18 free escapes a race from pads alone. Keying it to a charge
  actually being spent roughly doubled the demon's bite on its own: 1.09 → 1.86–2.25 latches a race.
- **Why the lead still never changes, with the number that proves it.** A competent leader runs **696 m** ahead of the
  classic-AI field on a **1,580 m** lap, and is **1,210–1,538 m** ahead at the moment the demon bites. The drag costs
  the leader about **280 m of track per race**; it will flip a lead whenever 2nd is within ~280 m, and here 2nd is 700 m
  back. Forcing it would mean ~37 s of dragging per race — a quarter of the race at half speed. The builder refused to
  crank Hell to fake it and said so, which was the right call: the lever is rival pace, which lives outside Hell.

### 5. Tests

| Check | Result |
|---|---|
| Lift-offs while leading (orchestrator's own run) | **14/14 latched**; builder's across three builds **34/34** |
| Cars airborne from the demon / held by it | **0 frames / 0 frames** |
| Nitro breaks the latch | 24/24, every one in the same physics step (latency 0) |
| Dragged speed | median 28.4–30.3 m/s against a 50 m/s road top speed |
| Lap with no demon on the leader | 0% by geography (was 65.9%), ~5% by time from the re-target hysteresis |
| Highest tier reached, 22 + 12 + 12 races | tier 4 in every race (after `crushDrop` 0.55 → 0.18) |
| All 11 maps / 40 s race on each | 0 errors, 0 off-track resets, 6/6 cars finish |
| Frame cost | +5 instanced meshes, +5 draw calls, frame time inside the noise floor |

### 6. Gore
46 severed arms, 34 legs, 24 ribcages, 16 roadside dead, ~240 blood pools and rock rivulets, 10 road smears, 6 gibbets
over the verge, and a 10-slot splat pool with talon drag marks fading over 20 s — **3× density inside the killing
floors**, so those stretches read as slaughter before anything happens there. Nothing carries a collider, nothing is on
the racing line, and the road blood is a decal: grip is untouched.

### 7. Lessons
- **A guard that protects the weak can protect the cheat.** `speed > 8` was written for a stuck car and ended up making
  "stop driving" the safest thing a leader could do. Any immunity rule needs the question: who ELSE does this protect?
- **Reproduce before re-briefing, every time.** Ten scripted lift-offs took twenty minutes and turned "it feels wrong"
  into two named lines of code — and the second cause (65% of the lap had no demon) would never have come from reading.
- **A builder that refuses a target and shows the arithmetic is doing its job.** "0 lead changes" was not a tuning
  failure; it was a 700 m pace gap that no amount of demon could close. The useful output was the break-even distance.

---

## Follow-up 18 (2026-12-29): the Deep Sea obstacles stop standing still

> *"For the deep sea, I actually want the obstacles to exist quite randomly. Make the PPO hard to learn."*

**Swarm shape:** orchestrator (contract v6.16, the two shared caches, the measurement, two fixes in the builder's file)
→ 1 builder on `scene_undersea.js` → re-brief on a measured weakness → verify → ship. **2 agents.**

### 1. Measure first, and the measurement made the case (SWARM rule 21)

Six races on the shipped build, three laps each, autopilot player, every rival PPO:

| | shipped |
|---|---|
| Obstacle field vs the previous race (same spot = within 10 m) | **1.00, 1.00, 1.00, 1.00, 1.00** |
| Distinct spots used across six races | **14** |
| Obstacles that moved during a race | **0** |
| Obstacles the player smashed | the same four, every lap: **t 0.32, 0.482, 0.64, 0.93** |

Fourteen obstacles from a fixed table, four of them parked in the racing line, in the same places forever. Nothing
about the map could be learned *around*, because nothing about it ever changed.

### 2. What the request means for a learned driver

Worth stating plainly, because it is easy to assume the opposite: **PPO has no obstacle sensor and trains on an empty
track** (`rl_newEnv` gives the training environment `obstacles: []`), and its race-time obstacle reflex is off by
default. So random obstacles do not change what PPO *learns*. What they remove is the thing it could ride for free: a
field that never moved. The learned line is fixed; the road under it no longer is.

### 3. The new power, added once by the orchestrator (SWARM rule 22)

**Contract v6.16 — obstacles may move.** A scene may set `o.x/o.y/o.z` and `o.radius` on any world obstacle at any
time; `o.off` takes it out of play. One game-wide fairness rule comes with it: **nothing may become solid within 120 m
ahead of any car.**

The reason this needed the orchestrator rather than the scene builder: two caches in files the Deep Sea builder does
not own computed an obstacle's lane **once per page load** — `veh_obsLat` for the classic AI and `rl_obsLat` for the
bandit's pure-pursuit. A moved obstacle would have been dodged where it used to be and hit where it now is. Both are
keyed to the obstacle's current position now.

### 4. What Deep Sea does with it

- **Every race start rolls a whole new field:** how many (9–14 of the 14-obstacle pool), where, which of the three
  designs, and which lane. The unused ones are parked out of play.
- **The field keeps moving while you race.** Every 4–9 s one obstacle that *nobody can see* sinks into the seabed over
  0.7 s and heaves up somewhere else over 1 s, with silt and bubbles at both ends. "Nobody can see" means 120 m to
  L−60 m from every car along the lap, and it only turns solid if every car is still at least 128 m behind it —
  otherwise it stays hidden and tries again. At most three are in transit at once.
- **A smashed obstacle comes back somewhere new** after 5–11 s, instead of rebuilding itself in the same spot.
- Same three designs, same names, same smash-with-nitro rules, same instanced meshes: **no new draw calls.**

### 5. The second pass: randomness is bounded by the room you give it (new SWARM rule 30)

The first build measured **0.40** overlap with the previous race — two obstacles in five within 10 m of where one
stood last time. The roll was not the problem. The exclusion map (start grid, nitro pads, flesh wall, pillars,
tentacle strike sites, portals, tunnels, Deep One lurkers) left only **438 m of the 1537 m lap** legal, and 31 of the
~44 ten-metre slots that fit were already in use: the generator had nearly saturated its own space.

So the re-brief asked for ground, not for a better dice, and named where to look. The builder measured the tunnel
roofs — **8 m (arcade) and 21 m (bones)** against a 5.2 m watcher, walls at lateral 13.5 outside a 12.5 m half-road —
and opened the tunnel interiors, keeping only the mouths clear where the maw teeth and bone tusks stand. Nitro pad
margins went 8 m → 3 m, portal margins 10 m → 5 m. It left the strike sites, flesh wall, pillars and grid alone, and
correctly refused the six "fixtures": they are the Deep One lurkers, which lunge onto the road.

**Legal road 438 m → 841 m.** It also added a thing nobody asked for and should have: the roll remembers last race's
spots and avoids landing within 13 m of them, giving up after 90 tries. Uniform randomness repeats often enough to
look broken; this does not.

### 6. Two fixes the orchestrator made in the builder's file (SWARM rule 7)

- `obSpot` tested `obForb[Math.floor(s)]` with `s` up to L = 1537.x m, while the exclusion map is written modulo 1537.
  **Bin 1537 was therefore in no exclusion zone at all** — including the start-grid ban, so a rare roll could stand an
  obstacle on the start line, in front of the grid. Now `Math.floor(s) % Math.floor(L)`.
- The world keeps nitro canisters `radius + 5` away from obstacles (`nitClean`). The roll happens *after* the world has
  laid the canisters out, so the same rule now applies in reverse: an obstacle will not take a spot within `radius + 5`
  of an active canister.

### 7. Tests

| Check | shipped | first pass | final |
|---|---|---|---|
| Field overlap with the previous race | 1.00 every race | 0.40 avg | **0.00 every race** |
| Distinct spots over six races | 14 | 31 | **51** |
| Obstacles live per race | 14 always | 9–14 | **10–12** |
| Obstacles that moved mid-race | 0 | 18–24 | **19–23** |
| Lap-1 spots gone by the end of the race | 0 | 3–5 | **4–7** |
| Legal road for a placement | 438 m | 438 m | **841 m of 1537 m** |
| Solid within 120 m ahead of a car | — | 0 | **0** (closest 208 m, over 28–42 rises a race) |
| Clear road, 200 rolls + 6 races | — | ≥10.1 m | **≥10.1 m** (rule: 7 m) |
| Player laps / off-track resets | 3.00 / 0 | 3.00 / 0 | **3.00 / 0**, 6/6 cars finish |
| Draw calls | 212–214 | — | **207** |
| All 11 maps load + memory recycle | — | — | **0 errors**, 242→88 geometries, 32→15 textures |
| 40 s race on each of 11 maps | 0 errors | — | **0 errors** |

Great Wall showed one off-track reset in the 11-map run. Sampled properly it is pre-existing autopilot noise on that
map: **3 resets in 8 races on the new build, 4 in 8 on the shipped build.**

### 8. Lessons
- **Measure the space before you blame the generator.** "Still looks repetitive" was a room problem, not a dice
  problem, and the number that proved it (31 of ~44 slots used) took one script.
- **A cache is a promise that something will not move.** Two WeakMaps written for a static world were the only reason
  this change could not live entirely inside one scene file. Finding them before the builder started is why nothing
  had to be fixed twice.
- **A builder that refuses part of a relaxation is doing its job.** The six "fixtures" looked like scenery in the
  exclusion list; they are creatures that come onto the road.
