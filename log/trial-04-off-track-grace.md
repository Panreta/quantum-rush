# Trial 04: 3-second grace before an off-track reset

**Date:** 2026-12-20 · **Outcome:** ✅ shipped · **Agents:** orchestrator only (no new agents spawned)

## The request
"It shouldn't leave the trail and immediately get a penalty. Count about three seconds, and only if I don't get back."

## Why no swarm this time
This was a rule change inside a single file the orchestrator owns (`main.js`), and it was fully specified by the user
in one sentence. Briefing an agent would take longer than the change itself, and no parallel work existed. Following
the rule from Trial 03 ("the orchestrator fixes small, well-understood problems itself"), the orchestrator did it directly
and verified it with a **targeted test** instead of a full QA run.

```
User request ─► Orchestrator edits main.js (+ contract) ─► merge ─► targeted browser test (2 cases) ─► ship
```

## What changed
| Before | After |
|---|---|
| Touch the ground off the road → instant reset + penalty | Off the road starts a **3 s timer** (flying counts too) |
| No warning | Big centered countdown: "OFF TRACK · Back to the road: 2.4" |
| n/a | Back on the road within 3 s → **no penalty at all** |
| Lap progress could drift slightly after a reset | The reset adjusts lap progress by exactly the jump back |

The reset itself is unchanged: back on the centerline, 1.5 s frozen (penalty), 2.5 s ghost. It applies to AI cars too.

## Verification (targeted test)
| Case | Expected | Result |
|---|---|---|
| A: pushed off the road, returned after 1.5 s | No penalty, timer cleared | ✅ PASS (penalty 0, ghost 0, timer 0) |
| B: pushed off the road, stayed | Reset at ~3 s | ✅ PASS (reset after 3.05 s of game time) |
| Countdown visible to the player | Centered message | ✅ screenshot confirmed |
| Console errors | None | ✅ none |

## Lessons
- **Right-size the structure.** Not every request needs a swarm. One owner + one precise test was enough here.
- A smoke test that hung was **stopped rather than waited on**, since the next change made it outdated anyway.
