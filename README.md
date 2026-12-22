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
| Esc | Settings menu (scene, laps, music) |
| M | Mute music |

## Features
- **4 scenes, each with its own track:** Alien Pass, Moscow (snow and ice), Arabian Desert, Great Wall
- Hills, jumps and hidden sections. Ice, snow, water, fire and nitro pads change how the car drives
- **Nitro takedowns:** ram a rival while your nitro burns and it spins out (+150). Rivals on nitro can crash you too (50% chance)
- Difficulty: Easy (your car 1.3× faster, nitro bursts 1.6×) / Standard / Hard (your car 0.8× speed)
- 5 AI rivals, choose 1–10 laps, original procedural music in four styles (synthwave, Chinese, Arabic, Russian folk)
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
