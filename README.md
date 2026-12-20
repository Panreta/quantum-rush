# Quantum Rush 🏎️

A 3D browser racing game built with three.js, by a coordinated **swarm of AI agents**.

## ▶️ Play now
**https://panreta.github.io/quantum-rush/**

No install. Runs in any modern desktop browser.

## Controls
| Key | Action |
|---|---|
| ↑ ↓ ← → (or WASD) | Drive |
| Shift / N | Nitro (collect canisters on hilltops) |
| R | Restart race |
| Esc | Settings menu (scene, laps, music) |
| M | Mute music |

## Features
- **4 scenes, each with its own track:** Alien Pass, Moscow (snow and ice), Arabian Desert, Great Wall
- Hills, jumps and hidden sections. Ice, snow, water, fire and nitro pads change how the car drives
- 5 AI rivals, choose 1–10 laps, original procedural music
- **Score:** overtakes (with combo multiplier), clean laps, nitro pickups and finishing place. Best score saved per scene

## How it was built
The game was built by a team of AI agents working in parallel against a shared interface contract:
- [`SWARM.md`](SWARM.md): the agent swarm structure
- [`log/`](log/README.md): a readable record of every build trial
- [`swarm/`](swarm/): the contract, the per-agent source modules, and the assembler that produces `index.html`
