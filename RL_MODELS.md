# How each AI driver works

This guide covers the 8 driving methods you can give the rival cars in the **AI Lab** (menu → RIVALS → AI LAB). Everything
below describes the code that actually runs in the game: `swarm/parts/rl_core.js` and `swarm/parts/rl_nets.js`. It all
runs in your browser, with no server and no downloaded models. Every brain is learned on your own computer.

---

## 1. What every learning driver has in common

All 8 methods drive the **same car with the same physics as you**. They don't get extra speed, grip or rubber-banding.
What differs is only *how they choose* the next move.

### What a driver sees: 14 numbers, refreshed 15 times a second
| # | Sensor | Meaning |
|---|---|---|
| 0 | Lane position | How far left/right of the road's centre line (−1…+1 = edge of the road) |
| 1 | Angle to the road | Is the car pointing along the road, or turned left/right of it? |
| 2 | Speed | 1.0 = 50 (normal road top speed) |
| 3 | Drift | How fast the car is sliding sideways |
| 4–6 | Upcoming bends | How much the road turns 15 m, 35 m and 70 m ahead (+ = left) |
| 7 | Slope | Is the road climbing or dropping in the next 30 m? |
| 8 | Grip under the car | Ice 1, snow/water 0.5, normal 0 |
| 9 | Hazard ahead | Ice/water/fire/grass 20 m ahead (+1), a nitro pad (−1), clean road (0) |
| 10 | Nitro charges | 0–3 canisters stored |
| 11 | Nitro burning | Yes/no |
| 12 | In the air | Yes/no (over a jump) |
| 13 | Off the road | How far beyond the road edge |

The drivers can't see other cars or obstacles. They only "feel" the road, which is why they sometimes bump into things in a race.

### What a driver can do: 12 moves
Steer **left / straight / right** × pedal **gas / coast / brake / gas + nitro** = 12 combinations (the same keys you press).

### How "good" is judged: the reward
After every move (every 1/15 s) the driver gets a score:
- **+0.1 per metre** of progress along the track (going backwards counts negative). This is the main thing it wants.
- **−0.05** for every move made off the road.
- **−0.3** for hitting a wall.
- **−0.4** for every move made while touching **fire**. This applies to learning rivals only; your score doesn't change.
- **−5** if it fails: off the road for more than 1 s, stuck for 3 s, or driving the wrong way for 1.5 s.

So "learning" here means **finding moves that collect the most progress without crashing**.

### How they practise
A practice run ("episode") puts the car at a **random point** on the track, slightly off the centre, at a random speed, for up to 20 s.
Each practice run is one sample of experience. When you press *Train 30 s* in the Lab, **every ticked method gets the same 30 s of your
computer's time**, which keeps the comparison fair. In races the drivers **never learn**. They only use what they already know, so a race
is a fair test. Each scene (Alien Pass, Moscow, Desert, Great Wall) has its **own brain** for every method.

---

## 2. The 8 methods

### 🟦 Classic: the hand-written rules (baseline, does not learn)
**Idea:** a programmer wrote the driving rules by hand.
**How it drives:** it picks a point on the road ahead (12 m + 0.6 × speed), steers towards it, and keeps to its own lane. It shifts lanes to
dodge obstacles, slows down when the road 40 m and 90 m ahead turns sharply, fires nitro on straights and climbs, and reverses if stuck.
In races it also speeds up slightly when it's behind you.
**Learning:** none. It's here so you can see whether learning beats careful hand-written rules.

---

### 🟧 Bandit: "which driving style works best on this stretch?" (multi-armed bandit, UCB1)
**Idea:** like a gambler with 5 slot machines who must find the best one, while still occasionally trying the others in case they're
better.
**What it has:** 5 ready-made driving styles, which are the "arms":

| Style | Character |
|---|---|
| Careful | Slow, big safety margin in corners |
| Steady | Close to the Classic driver |
| Flat-out | Fast, barely brakes, nitro early |
| Racing line | Cuts to the inside of corners |
| Late braker | Brakes hard and late before bends |

The track is cut into **16 sectors**, and each sector is its own bandit, so it can be "Flat-out" on a straight and "Careful" before
a hairpin.
**How it learns:** after driving a sector with one style, it records the **average reward per move** that style earned there. Next time
it picks the style with the highest score **plus a curiosity bonus** for styles it has tried rarely (that's the UCB1 formula:
*average + c·√(2·ln N / n)*).
**In a race:** it simply uses the best style for each sector.
**Learned numbers:** 16 sectors × 5 styles = 80 averages.
**Strengths/weaknesses:** learns in seconds and is very stable. But it can only *choose between* the 5 styles; it can't invent a new way to drive.

---

### 🟦 Q-learning: a lookup table of "how good is each move here?" (tabular, off-policy)
**Idea:** a giant cheat sheet. For every situation, write down how good each of the 12 moves turned out to be.
**What it has:** the 14 sensors are rounded into **1,000 "boxes"** (5 lane positions × 5 angles × 4 speeds × 5 bend
sizes × 2 grip levels), and each box stores a score for each of the 12 moves. That's 12,000 numbers.
**How it learns:** after each move it updates that box's score towards
*reward now + 0.95 × the best score available in the next box*.
That second part is the key trick: good outcomes **flow backwards** from later moves to earlier ones, so it learns to brake *before*
the corner, not only in it. While practising it picks a random move some of the time (exploration, from 30% down to 2%).
**In a race:** it always takes the highest-scoring move for the current box.
**Strengths/weaknesses:** simple and fast. But 1,000 boxes are coarse at high speed, so very different situations share one box. It's
weaker on twisty tracks (Great Wall, Moscow) unless trained longer.

---

### 🟩 SARSA: the same table, but learns from what it really does (tabular, on-policy)
**Idea:** identical table to Q-learning, but more cautious.
**How it learns:** instead of "the best score in the next box", it uses **the score of the move it actually took next**, including its
own random exploration moves. The name comes from the data it uses: **S**tate, **A**ction, **R**eward, next **S**tate, next **A**ction.
**Effect:** it learns how risky its own wobbly driving is, so it tends to keep more distance from danger. It's often a bit slower than
Q-learning but crashes less while learning.

---

### 🩷 Cross-entropy: evolution of a tiny steering formula (gradient-free)
**Idea:** natural selection. Make 16 slightly different drivers, keep the best 4, and breed the next generation around them.
**What it has:** a tiny formula: 7 weighted sums of the 14 sensors (3 for steering left/straight/right, 4 for gas/coast/brake/nitro).
The highest steering sum and the highest pedal sum win. That's 105 numbers in total.
**How it learns:** each generation it draws 16 random variations of the current formula, lets each drive one practice run (all from the
**same start**, for a fair contest), keeps the **4 best**, and moves the formula and its "spread" towards them. It never computes
gradients, so it just keeps what works.
**In a race:** it drives with the average formula (no randomness).
**Strengths/weaknesses:** robust and often very fast on smooth tracks. But it learns per *whole run*, so progress comes in steps, and
it can wobble on slippery snow.

---

### 🟠 REINFORCE: a neural network that repeats what worked (policy gradient)
**Idea:** a neural network outputs a **probability** for each of the 12 moves. After driving, moves that were followed by
better-than-expected results become more likely, and worse ones less likely.
**What it has:** two small networks (14 → 48 → 48 neurons):
- **Actor:** outputs the 12 move probabilities.
- **Critic:** guesses how much reward to expect from here. It's the "baseline" that turns "good" into "better than expected".

That's about 6,800 learned numbers.
**How it learns:** it drives whole runs (at least 768 moves), then for every move computes the **total reward that followed** (future
reward discounted by 0.99 per step), subtracts the critic's guess, and nudges the actor's probabilities in that direction. It also
gives a small bonus for keeping options open (entropy), so it doesn't lock in too early.
**In a race:** it takes the most probable move.
**Strengths/weaknesses:** the classic textbook method, cheap per step. But it's noisy, because one lucky run can push it the wrong way.

---

### 🟢 PPO: REINFORCE with safety rails (Proximal Policy Optimization)
**Idea:** the same actor + critic pair, but every update is **limited in size**, so one lucky or unlucky run can't wreck what it already
knows. Many modern game-playing AIs use this method.
**What it has:** actor and critic, each 14 → 64 → 64 neurons, about 11,000 learned numbers.
**How it learns:**
1. Drive 1,024 moves with the current actor.
2. Work out how much better or worse than expected each move was, using **GAE**, which blends short- and long-term estimates (γ 0.99, λ 0.95).
3. Update the actor 4 times over that data, but **clip** each move's probability change to ±20%. It stops early if the policy has
   changed too much (KL limit).
4. Update the critic to predict rewards better. Repeat.

**In a race:** it takes the most probable move.
**Strengths/weaknesses:** steady, reliable improvement. In our tests it was the fastest learner (≈29 s laps on Alien Pass after only a
5 s warm-up). It costs more computing per step than the table methods.

---

### 🔵 Double DQN: a neural network that scores every move (value network with replay memory)
**Idea:** Q-learning's cheat sheet, but replaced by a **neural network**, so it doesn't need boxes. It can tell the difference between
"slightly left at 48" and "slightly left at 50" and generalise between them.
**What it has:**
- One network, 14 → 48 → 48 → 12 (about 3,700 numbers), that outputs a score for each move.
- A **replay memory** of the last 30,000 moves.
- A **target network:** a frozen copy refreshed every 400 updates.

**How it learns:**
1. Every move goes into the replay memory.
2. Every 2 moves, it trains on **64 random memories**. Shuffling breaks up the "everything I just saw looks the same" problem.
3. It learns to predict *reward + 0.99 × future value*. "**Double**" means one network **chooses** the best next move and the frozen copy
   **rates** it. This avoids the over-optimism of plain DQN, where scores creep upwards because it always trusts its own best guess.
4. Exploration starts at 100% random (biased towards keeping the gas on) and falls to 5% over its first 20,000 moves.

**In a race:** it takes the move with the highest score.
**Strengths/weaknesses:** it starts slowly. It needs thousands of moves before the memory is useful, which is why it was the weakest after a
short warm-up. But with more training it can become the strongest driver: its scores are precise, it learns from every past move many
times over, and it plans ahead through the future-value term. See section 4 for why it may get *too* good.

---

## 3. Reading the Lab

- **Pace** = metres of track per second during practice. Higher is better. The Classic driver's pace is the dashed line.
- **Env steps** = how many moves of practice a method has had. The table methods do ~200,000 moves per second of compute and
  the neural methods 3,000–20,000, so for the *same time* they get very different amounts of practice.
- **Benchmark lap** = one clean lap from the start line with no randomness, using the same off-track rules as a race.
- **★ BEST** on the minimap = the method with the fastest measured lap on this scene right now.

## 4. Why is the trained Double DQN so hard to beat?

We had a separate analyst agent investigate this. It trained DQN and PPO for up to 15 minutes of compute, recorded every
step of their laps, and switched individual physics effects off one at a time to see what each one was worth.

**Verdict: it isn't cheating. It's a genuinely good driver.** No wall-riding, no flying, no respawn tricks, no nitro stacking.
Every one of its tricks works with your car too, because all cars use the same physics:

| Where the time comes from | Effect |
|---|---|
| **Full speed through corners.** It holds ~50 (top road speed) through bends the Classic driver brakes for (20–35) | the biggest gain: 8–12 s per lap vs Classic |
| **Inside lines.** Its path is 3–4% shorter than the centre line, always on the road | ~1 s |
| **Nitro pads + the slow fade after nitro.** It hits all 4 pads, and speed above 50 fades gradually instead of snapping back | ~4 s |
| **Downhills.** The speed cap rises 15% going down, and gravity pushes it to 66–72 | 0.5–1.5 s |

Measured laps on Alien Pass (track 1,502 m) with no other cars:

| Driver | Lap |
|---|---|
| Classic (rules) | 41.8 s |
| Double DQN (trained) | 32–34 s |
| PPO (trained) | 30–30.5 s |
| Physics limit at road top speed on a perfect line | ≈ 28–30 s |
| A good human (estimate) | ≈ 34–38 s |

So a trained DQN is roughly 5–15% faster than a good human lap, and PPO is close to the physical limit. Two more findings:
- **DQN is unstable.** Its lap time jumps around between training sessions (32 s, 35 s, 43 s, sometimes it fails a lap). If yours
  feels unbeatable, your saved brain may be a lucky peak. "Start from scratch" in the Lab, or a Reset, gives you a new one.
- **The learned drivers can't see obstacles.** They lose 4–25 s in races on tracks with obstacles, while the Lab benchmark
  (no obstacles) looks better.

**What we changed:** nothing in the physics, because that would change your car too. Instead the AI Lab has a **Rival top speed**
setting (100% / 90% / 80%). It's an honest, visible handicap: every rival's top speeds (road, nitro, downhill) are scaled by
that amount. Your car is never scaled, and their brains and learning stay exactly the same.
