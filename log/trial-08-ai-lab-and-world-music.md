# Trial 08: AI Lab (learning rivals) + Arabic and Russian music + lapping bonus

**Date:** 2026-12-20 · **Outcome:** ✅ shipped and deployed (music shipped early, on its own) · **Agents:** orchestrator + 5 new builders (6)

## The request
- "For the desert, some exotic music like the Arabic style. Also Russian-style music for the Moscow map."
- "What's the algorithm for the car now? I want to change to some RL method, just as a trial, to see if each method is good
  or not: one car tries multi-armed bandit, one Q-learning, one PPO, you name it, everything I can run on my computer
  (skip DQN if it's too heavy). And a setting to choose which car uses which algorithm, and to compare them."
- Arriving mid-round: "When I pass a car again after whole laps, add k·x + b: b is the normal overtake score and x is how many
  full laps ahead I am. And use the score to give a grade from B to S++."
- Also mid-round: "Did you deploy? The music is separate, so just deploy the music."

## The answer to "what algorithm drives the cars now?"
Before this trial every rival used the same hand-written rules ("Classic"). It aims at a point 12 m + 0.6 × speed ahead on its own
lane, shifts lanes to dodge obstacles, and slows before corners by measuring how much the road turns 40 m and 90 m ahead.
It also adds a little speed when it's behind you (rubber-banding), reverses when stuck, and fires nitro on straights and climbs.
It never learns. It stays in the game as the **baseline** every learning method is compared against.

## Why this shape
Three pieces of work with nothing in common: **two music styles**, **a reinforcement-learning system**, and **a scoring rule**.
The RL system splits cleanly along one seam, the *agent interface*: an environment and trainer on one side, the algorithms
on the other. So the contract defines that seam precisely (observation, actions, reward, `act`/`learn`/`save`). That made it
possible to run **five new builders at once**, each on a **new file**, while the orchestrator wired `main.js` and did the
scoring rule itself.

| Agent | Job this round | File |
|---|---|---|
| Orchestrator | Contract v5 (RL definitions + agent interface + music hooks + score rule), audio routing, assembler change, `main.js` wiring (rival → algorithm, warm-up, tags, race records), lapping bonus and grades, tests, both deploys | `CONTRACT.md`, `audio.js` (routing only), `assemble.sh`, `main.js`, `hud_camera.js` (grade colours) |
| RL core builder | Environment (14 sensor readings, 12 actions, reward), trainer with equal compute per method, benchmark lap, saving, stats; algorithms **Classic, Bandit (UCB1 per track sector), Q-learning, SARSA, Cross-entropy (evolution)** | `rl_core.js` (new) |
| Neural builder | A tiny neural-network library written from scratch (no downloads); **REINFORCE, PPO, Double DQN** | `rl_nets.js` (new) |
| Lab UI builder | The AI LAB screen (rival pickers, train / benchmark buttons, live learning curves, comparison table, plain-language explanations) and a RIVALS row in the menu | `lab_ui.js` (new), `menu.js` |
| Arabic music builder | Original desert score: Hijaz and Bayati scales (incl. the quarter-tone), oud, qanun, ney, darbuka, riq | `audio_arabic.js` (new) |
| Russian music builder | Original Moscow score: A minor folk dance, balalaika, domra, bayan, sleigh bells, church bell, choir pad; race sections speed up | `audio_russian.js` (new) |

```
                    Contract v5 (the agent interface is the seam)
                                     │
   ┌──────────────┬──────────────────┼────────────────┬───────────────┐   all parallel, all NEW files
   ▼              ▼                  ▼                ▼               ▼
 RL core       Neural RL          Lab UI          Arabic music    Russian music
 (env, trainer, (MLP, PPO,        (screen,        (desert)        (Moscow)
  5 methods)    REINFORCE, DQN)    menu row)
   │              │ tested on a toy    │ tested on a
   │              │ task first, then   │ mock first, then          ← meanwhile the orchestrator writes main.js
   │              │ on the real core   │ on the real core            wiring + the lapping bonus
   └──────────────┴────────┬───────────┘
                           ▼                      music ──► shipped EARLY on its own (user asked)
              merge ─► smoke test ─► trained race test ─► score unit test ─► deploy
```

## Coordination details worth noting
- **A private build per builder.** `assemble.sh` now takes an output path and skips parts that don't exist yet, so five builders
  could each build and test their own copy of the game without overwriting each other's `index.html`.
- **Stubs and mocks again.** The neural builder proved its maths on a toy problem (with a gradient check) before the real
  environment existed. The Lab UI builder drew its screen from a fake data source. Both switched to the real core when it appeared.
- **Shipping a slice early.** Halfway through, the user asked for the music alone. Because the music lived in separate files, the
  orchestrator built a copy of the *already-live* game plus only the three audio files, tested it, and deployed it. The
  unfinished RL work never touched the live site.
- **A mid-round request went to the agent that owned the file.** The lapping bonus only touched `main.js`, which the orchestrator
  owns, so it was added to the contract and done without disturbing any builder.

## The methods you can now compare
| Method | Family | How it learns, in one line |
|---|---|---|
| Classic | rules (baseline) | Doesn't learn: hand-written steering and braking rules |
| Bandit | multi-armed bandit | Tries 5 driving styles on each of 16 track sectors and keeps the style that scores best there (UCB1) |
| Q-learning | tabular RL | A 1,000-situation × 12-action table of "how good is this move here", updated after every decision |
| SARSA | tabular RL | Same table, but learns from the moves it actually takes (more cautious) |
| Cross-entropy | evolution | Tries 16 random variations of a simple driver, keeps the best 4, repeats |
| REINFORCE | policy gradient | A small neural net; moves that led to good laps become more likely |
| PPO | policy gradient | Like REINFORCE but takes small, safe steps, so it learns steadily |
| Double DQN | value network | A neural net version of Q-learning with a replay memory (slowest to learn here) |

Every method gets the same sensors (14 numbers: lane position, angle to the road, speed, upcoming curves, slope, grip,
hazards, nitro) and the same 12 actions (left/straight/right × gas/coast/brake/gas+nitro). Races never learn, so a race is a
fair test. Learning happens in the Lab or in a short warm-up before a car's first race on a scene.

## Verification
| Check | Result |
|---|---|
| Race on Alien Pass after a 5 s warm-up per method (best lap) | PPO 29.4 s · Bandit 34.9 s · Classic 44.8 s · Q-learning 70.6 s · DQN no lap yet (7 resets) |
| Neural builder's benchmark laps (Alien, 20 s training) | PPO 30.9 s · REINFORCE 33.0 s · Classic 41.5 s · DQN 50.6 s |
| Core builder's benchmark laps (Alien, 12 s each) | Cross-entropy 30.4 · Q-learning 34.1 · Bandit 35.0 · SARSA 36.0 · Classic 42.0 s |
| Lapping bonus unit test (pass at 0/1/2/3 laps ahead) | +100 / +250 / +400 / +550, passed back −50 ✅ |
| Grades for 3-lap scores 1500/1700/2200/2800/3600 | B / A / S / S+ / S++ ✅ |
| Training speed | core methods ≈ 200k decisions/s; neural ≈ 3k–20k/s; a training tick stays within its time budget |
| Music: desert and Moscow in menu, race, finish, scene switching | sound in every mode, no clipping, no errors ✅ |
| Console errors (full game) | none ✅ |

## What went wrong and how it was caught
- **The first race test looked broken** (the PPO and DQN cars barely moved). The orchestrator had skipped the warm-up in the
  test, so those cars were untrained. Re-running with the warm-up gave the table above. **Lesson:** test learning systems in
  the state a player will actually see.
- **Warm-up was slow** because training shared each frame with 3D rendering. Fix: during the warm-up the still scene is redrawn
  only every 4th frame, and training gets a bigger slice of each frame.
- **The Lab drew on top of a still-visible menu.** The menu is now hidden while the Lab is open.
- **Honest weak spots (reported by builders, not hidden):** Q-learning and SARSA are weak on the Great Wall and Moscow with short
  training (the 1,000-box table is coarse at high speed). DQN needs much more training than the others. The learned drivers
  have no obstacle sensor, so obstacles cost them time in races.

## Lessons
- **For an ML feature, the contract is the experiment design.** Fixing the sensors, actions, reward and time budget in one
  place is what makes the comparison fair, and it is also what let six methods be built by two agents in parallel.
- **Ship slices when the user asks.** Independent files made it possible to deploy the music on its own in minutes.

## Follow-up (same day): shorter warm-up choices
**Request:** "Remove the 10 and 20 second options, that's too long for me. Change them to 2.5 s and 5 s."
**Shape:** orchestrator alone (a one-line change in one file, like Trial 04) → targeted test → deploy. No builder was needed.
**Change:** the Lab's pre-race warm-up options are now Off / 2.5 s / 5 s (default 5 s). A saved 10 s or 20 s falls back to 5 s.
**Check:** the Lab shows exactly those three buttons, 2.5 s can be selected and is used by the next race's warm-up, no errors.

## Follow-up 2 (same day): best-model marker + fire penalty for learning rivals
**Requests:** "Always mark the best one on the map so I can see where this model is." · "For the RL models, give them a penalty
when passing the fire, but not for me."
**Shape:** orchestrator alone again: three small edits in three files (`main.js` picks the best model, `hud_camera.js` draws it,
`rl_core.js` gets one reward line), recorded in the contract as v5.1 → test → deploy.
- **Best model** = the rival method with the fastest measured lap on this scene (benchmark lap, best race lap, or the lap time
  its training pace implies). Its car gets a pulsing gold ring and ★ on the minimap, a "★ BEST MODEL: …" label, and a
  "★ NAME · BEST" tag above the car. It is re-checked every second, so it follows new training and benchmark results.
- **Fire penalty:** the learning reward loses 0.4 per decision while a learning car touches fire. Your score and the fire's
  physics are unchanged. Already-trained brains adapt the next time they train.
**What went wrong:** the first build failed to start: the new minimap code reused a variable name (`pulse`) that already
existed in the same function. Caught at once by the load test (the game object never appeared), renamed, rebuilt.
**Lesson:** when the orchestrator edits a builder's file, run the page-load check before anything else. A whole-file syntax
check of each part does not catch a clash with names further up in the same function body.
**Check:** after a desert warm-up, PPO was picked as best (≈28 s lap), only its car was marked, and the marker and label render on
the minimap. No errors.

## Follow-up 3 (same day): ESC pauses instead of leaving the race
**Request:** "When I press ESC, it should only mean pause, not escape from the game."
**Shape:** orchestrator alone (a `main.js` change + two help-text edits) → targeted test → deploy, while the QA analyst
investigating the strong DQN kept running in the background (it only reads files, so nothing collided).
**Change:** ESC opens a PAUSED panel (Resume · Restart · Main menu, keys ESC / R / Q). Everything freezes while paused. The
race also auto-pauses if you switch windows.
**Check:** paused → race clock frozen for 3 s; ESC → resumes; R from pause → new countdown; Main menu button → menu. No errors.

## Follow-up 4 (same day): "start from scratch" before every race
**Request:** "Do we have a setting that always cleans the parameters of each model before every game start?" (We didn't.
Brains were kept per scene, and only the per-method Reset button wiped one.)
**Shape:** orchestrator alone: one new setting in `lab_ui.js` and one start-of-race hook in `main.js` → test → deploy.
**Change:** AI Lab → "BEFORE EACH RACE: Keep what they learned / Start from scratch" (default: keep). With "start from
scratch", every race start, including R and pause → Restart, wipes each learning rival and then lets them relearn during the
warm-up. That turns every race into a "who learns fastest in N seconds" contest.
**Check:** with 2.5 s warm-up, Q-learning went from ≈36k to ≈658k practice moves, PPO from ≈1k to ≈15k and DQN from ≈1k to
≈6k after an R restart. In keep mode, practice carried over between races. No errors.

## Follow-up 5 (same day): "Double DQN is unbeatable" + a guide to every model
**Requests:** "Write out how each RL model works." · "The Double DQN is super strong. I can't beat it in even a single lap."
**Shape:** two tracks in parallel:
```
user report ──► QA ANALYST (new, read-only, own /tmp build): trains DQN + PPO up to 15 min of compute, records every step
            │   of their laps, switches physics effects off one at a time ("ablation"), reports with numbers
            └─► ORCHESTRATOR meanwhile: reads the algorithm code and writes RL_MODELS.md (how each model works)
                          ▼
   verdict "skill, not a bug" ──► orchestrator: difficulty setting + guide section 4 ──► test ──► deploy
```
**Why a separate analyst:** "is it cheating or just good?" needs someone who measures before anyone touches code. A read-only
agent can't break anything while the orchestrator ships other requests (pause, fresh-start) at the same time.
**Findings:** no exploit (0 wall hits, 0 respawns, 0 airtime, no nitro stacking). DQN laps ≈32–34 s and PPO ≈30 s against Classic's 41.8 s on
Alien Pass. The gain comes from holding top speed through corners (8–12 s), nitro pads and the post-nitro fade (~4 s), inside
lines (~1 s) and downhills (0.5–1.5 s), all of which the player's car can do too. DQN is also unstable between training sessions.
**Change:** AI Lab → "Rival top speed 100% / 90% / 80%" scales every rival's speed caps. Your car and the learning are unchanged.
The first version (lift off the gas above the limit) barely worked, because pads and downhills still pushed rivals to ~70, so it
was replaced by scaling the caps. The guide `RL_MODELS.md` explains all 8 models and these findings.
**Check:** at 80%, rival top speeds fell from ≈69–74 to ≈56–61 and every rival covered less track in 25 s (DQN 0.60 → 0.47 laps). No errors.

## Follow-up 6 (same day): Easy / Standard / Hard
**Request:** "Easy: my speed 1.5 times faster than any car. Standard: no change. Hard: my car 0.8 speed."
**Shape:** orchestrator alone: a menu row (`menu.js`), one factor in `main.js`, and the physics hook in `vehicles.js` → test → deploy.
**Change:** a DIFFICULTY row in the main menu. It scales only YOUR car: top speeds, acceleration, downhill pull and the speed ceiling.
Easy ×1.5, Hard ×0.8. Best scores are kept separately per difficulty.
**What went wrong:** the first version scaled only the speed caps and acceleration. Testing showed Easy stuck at 88, because there
was a separate absolute speed ceiling, and downhill gravity was not scaled. Both now scale. A test that held the gas without
steering also gave misleading numbers (the faster car left the road sooner). It was re-run with automatic lane-keeping.
**Check (20 s of driving with simple automatic steering):** Hard average speed 32.7 vs Standard 41.6 (0.79×). Easy top speed
90 vs 69 and average 49.3 (≈1.2×, limited by how fast the simple steering can take corners). No errors. The menu fits at 1280×720.

## Follow-up 7 (same day): more nitro on Alien Pass + nitro takedowns
**Request:** "More nitro on the Alien map. If I have nitro acceleration I can crash other cars. Other cars have a probability to
crash me."
**Shape:** orchestrator alone: layout numbers in `world.js` and a ram check in `main.js` → targeted test → deploy.
**Change:** Alien Pass now has 8 nitro pads (was 4) and 16 canisters (was 8). A car on nitro that rams another (closing speed ≥ 6)
spins it out for 1.4 s and knocks most of its speed away. Your rams always work (+150 TAKEDOWN). A rival's ram crashes you with a
50% chance, and you get a "DODGED" message otherwise.
**What went wrong:** the first test showed the PLAYER crashing when rear-ending a rival that happened to be on a nitro pad. The
check only looked at closing speed, which is the same from both sides. Fix: the rammer must itself be driving into the victim.
**Check:** pads 8 / canisters 16 ✅. Player rams rival → rival spins, +150 ✅. 30 rival rams on the player → 12 crashes (≈ the 50% roll) ✅.
No errors.

## Follow-up 8 (same day): random nitro canisters on every map
**Request:** "On the desert map, if I'm first I get all the nitro, and the car right behind never gets a chance to pass. Add
random nitro. If it's good, use it on every map."
**Shape:** orchestrator alone: `world.js` canister logic (shared by all four scenes), a reset call and the field passed in from
`main.js`, the minimap showing only live canisters (`hud_camera.js`) → test old vs new → deploy.
**Change:** canisters still start each race at the layout spots. A canister that is picked up now comes back after 1.5 s (was 8 s,
same spot) at a random clean spot. 65% of the time it lands 50–160 m ahead of a car that was behind the taker (usually the car
right behind), otherwise anywhere on the lap. The taker can't grab that canister again for 8 s. Spots avoid fire, water, obstacles
and other canisters and stay within 3 m of the centre line, because rivals don't steer for canisters.
**What went wrong:** the first version put the new canister 40–220 m *behind the pickup point*. The test showed almost no gain. By
the time it appeared (1.5 s later), a close follower had already driven past that stretch. A second fix placed it ahead of a random
chaser, but the leader often drove through that spot too, so the taker is now excluded for 8 s and the car right behind is preferred.
**Check:**
- Controlled test (desert, leader takes a canister, you 20 m behind, 200 trials): the new canister appeared just ahead of the close
  follower in 91/200 (old rule: never, since it came back at the spot you had just passed). The leader re-grabbed it 0/200 within
  8 s, and 200/200 after.
- 70 s races (Classic rivals): desert pickups 18 → 24 (non-leaders 13 → 20); Alien 24 → 24. Rival gains are small because rivals
  don't aim for canisters; the player, who can, gains most.
- All four maps race with no errors.

## Follow-up 9 (same day): Easy = 1.3× speed, faster nitro
**Request:** "Change Easy mode to a 1.3 speed change, but nitro speed can be faster."
**Shape:** orchestrator alone (while the Trial 09 scene builders were running): `main.js`, `vehicles.js`, `menu.js` → test → deploy
(the half-written scene files were left out of the build with `ONLY=none` and out of the commit).
**Change:** Easy is now 1.3× your normal speed, and during a nitro burst your car boosts to 1.6×.
**What went wrong:** the first test showed Easy stuck at exactly 90 with and without nitro. A hard velocity clamp (90 m/s) after all
the scaled caps had been limiting Easy all along, including the old 1.5× version. The clamp now scales too.
**Check (desert, automatic driver using nitro):** Standard top speed 85 road / 88 nitro → Easy 101 road / 130 nitro. No errors.
The machine was heavily loaded by seven builders (load ≈ 50), so one run crashed and one launch timed out before this run.
