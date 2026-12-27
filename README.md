# Quantum Rush 🏎️

A 3D browser racing game built with three.js, by a coordinated **swarm of AI agents**.

## ▶️ Play now
**https://panreta.github.io/quantum-rush/**

No install. Runs in any modern desktop browser.

## Controls
| Key | Action |
|---|---|
| ↑ ↓ ← → (or WASD) | Drive |
| Shift / N | Nitro (collect canisters; a taken one re-appears at a random spot, usually just ahead of a car chasing whoever took it) |
| R | Restart race |
| Esc | Pause (resume / restart / main menu) |
| M | Mute music |

## Features
- **11 scenes, each with its own track and its own music:** Alien Pass (morbid alien creatures to crush with nitro, plus coloured portal gates that open at random and throw you forward), Moscow (snow and ice), Arabian Desert, Great Wall,
  Sakura Japan (torii tunnel, pagoda, a smoking Mt Fuji that erupts and shakes the ground, giant samurai sweeping katana across the road, then a rainy night-time
  Tokyo district with neon, LED screens, wet-road reflections, and a 165 m kaiju smashing a tower so the rubble lands
  on the road: nitro through it, or steer around), Seashore (island coast road, crashing waves), African Savanna (elephants,
  giraffes, lions, stampede crossings), Mars (colony, canyon run, dust devils), Deep Sea (a temple escape with a stolen relic through R'lyeh's leaning
  spires and a living monster's lair: Dagon, the Deep Ones, a shoggoth on your tail, breakable Cthulhu-weird ruins, and a giant
  crouching Cthulhu blocking the road until you burst through its gut with nitro), Heaven (marble road above the
  clouds, fountains, and a narrow holy bridge over a sea of holy water) and Hell (torture devices, a narrow bridge over a lava sea, and a winged demon that chases down whoever is leading and carries them off, getting angrier with every escape: three crushes and you fail the race)
- **Something to crash on every map:** theme props and creatures by the road. Hit them on nitro for +50 at full speed; without
  nitro they still break, but you lose speed (Alien Pass's creatures are tougher: without nitro they block you)
- **Nitro:** blue canisters for everyone, gold catch-up canisters that only appear for you when you're behind, and nitro pads
  on the road for an instant boost
- Hills, jumps and hidden sections. Ice, snow, water, fire and nitro pads change how the car drives
- **Nitro takedowns:** ram a rival while your nitro burns and it spins out (+150). Rivals on nitro can crash you too (50% chance)
- Difficulty: Easy (your car 1.3× faster, nitro bursts 1.6×) / Standard / Hard (your car 0.8× speed)
- 5 AI rivals, choose 1–10 laps, original procedural music in eleven styles (synthwave, Chinese, Arabic, Russian folk, Japanese festival, surf/steel drum,
  West-African drums, Mars synth score, deep-sea dread, heavenly choir, heavy metal)
- **AI Lab:** pick a driving method for each rival (rules, multi-armed bandit, Q-learning, SARSA, cross-entropy evolution,
  REINFORCE, PPO, Double DQN), train them in your browser, and compare learning curves, benchmark laps and race results
  → **[How each AI driver works](RL_MODELS.md)**
- **Score:** overtakes (with combo multiplier), a lapping bonus (100 + 150 × laps ahead), clean laps, nitro pickups and
  finishing place, graded B → A → S → S+ → S++. Best score saved per scene

## How it was built
The game was built by a team of AI agents working in parallel against a shared interface contract:
- [`SWARM.md`](SWARM.md): the agent swarm structure
- [`log/`](log/README.md): a readable record of every build trial
- [`swarm/`](swarm/): the contract, the per-agent source modules, and the assembler that produces `index.html`
