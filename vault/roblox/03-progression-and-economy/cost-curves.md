# Cost Curves And Tuning

> Price repeated upgrades on an exponential curve, lay out upgrade tracks as a small readable tree, and tune everything by the seconds a player waits for the next reward.

## When to use
- Setting prices for upgrades, generators, zones, tools or pets bought with soft currency.
- Building or reviewing a pacing table for the first session and first week.
- Designing an upgrade tree or several parallel upgrade tracks.

## Rules
1. Price repeated purchases as `base * growth ^ owned`. Why: income usually grows linearly or polynomially with upgrades, and only an exponential price eventually outgrows it, which makes each purchase take a little longer than the last.
2. Start drafts for upgrades bought many times with a growth rate a little above 1; AdVenture Capitalist's first generator used 1.07 (example, not a target). Why: small rates compound hard over 50 to 100 levels, so drafts should start low and rise only if purchases come too fast.
3. Use larger jumps (rule of thumb: 2x to 10x) for tiers bought once, such as zones, tool tiers or worlds. Why: one-off unlocks are milestones, and a big price makes the arrival feel earned.
4. Set the first price so the first purchase lands inside the opening 30 seconds. Why: the first purchase teaches the whole loop; see [[First Reward Inside Thirty Seconds]].
5. Tune by time-to-next-reward, not by price: generate a table of level, cost, income per second and seconds to afford, and read the last column. Why: players never feel prices, they feel waiting.
6. Keep gaps in the first five minutes to seconds and never longer than about a minute without some unlock (rule of thumb). Why: early gaps decide whether a new player stays.
7. Make gaps rise smoothly; flag any step where the wait more than doubles from one purchase to the next (rule of thumb). Why: a sudden jump reads as a wall, a long flat stretch reads as a slog.
8. When the wait grows long, introduce a new way to shrink it: a new zone, a new track, a milestone multiplier or rebirth. Why: the answer to a growing wait is a new mechanic, not a cheaper price; see [[Rebirth And Prestige Systems]].
9. Build pacing tables for three player types: a casual player, an engaged player and a near-maximum player with every boost and pass. Why: a curve tuned only for the average either bores the whale or walls the casual.
10. Include paid boosts in the near-maximum table and check they speed progress without skipping whole tiers in minutes. Why: a pass that trivialises content ends the game for its buyer and feels unfair to others.
11. Offer Buy 1, Buy 10 and Buy Max, computing bulk cost with the geometric series `base * growth^owned * (growth^n - 1) / (growth - 1)`. Why: bulk buying saves taps on phones, and the closed form is exact and cheap on the server.
12. Lay out upgrades as two to four parallel tracks (for example damage, speed, capacity, luck), each with a reason to buy at some stage. Why: choice between tracks is what makes spending a decision instead of a chore.
13. Compare tracks by cost per unit of added income and keep them within a similar range. Why: a single obviously best track removes the decision.
14. Show locked tree nodes with their requirement and the reward they give. Why: a visible next goal pulls players forward; a hidden tree gives them nothing to aim at.
15. Keep any upgrade tree shallow enough to fit on one phone screen without scrolling in both directions (rule of thumb: about 3 tiers deep per screen). Why: players skip trees they cannot read at a glance; see [[Menus And Shop Screens]].
16. Keep every price and rate in one config ModuleScript shared by server and client. Why: the shop shows the same price the server charges; layout is in [[Code Layout In Roblox Services]].
17. Recompute the price on the server at purchase time and never accept a price, level or quantity the client did not request through validated integers. Why: a client-sent price is an exploit.
18. Change live prices in small steps, note each change in the update log, and never raise prices players already paid without compensation. Why: big swings feel unfair, and small changes compound heavily over many levels.

## Checklist
- [ ] Every repeated price uses one formula from shared config.
- [ ] A time-to-next table exists for the first session and for the first week.
- [ ] No gap in the first five minutes exceeds about a minute without an unlock.
- [ ] No step more than doubles the previous wait unless a new mechanic arrives with it.
- [ ] Tables exist for casual, engaged and near-maximum (all boosts) players.
- [ ] Buy Max uses the closed-form bulk cost on the server.
- [ ] Each upgrade track has a stage where it is the best buy.
- [ ] The server computes and charges its own price.

## Examples
```lua
--!strict
local Curve = {}

function Curve.cost(base: number, growth: number, owned: number): number
	return base * growth ^ owned
end

-- Cost of the next n levels when `owned` are already bought.
function Curve.bulkCost(base: number, growth: number, owned: number, n: number): number
	return base * growth ^ owned * (growth ^ n - 1) / (growth - 1)
end

-- Most levels affordable with `cash`.
function Curve.maxAffordable(base: number, growth: number, owned: number, cash: number): number
	local n = math.floor(math.log(cash * (growth - 1) / (base * growth ^ owned) + 1) / math.log(growth))
	return math.max(n, 0)
end

assert(math.abs(Curve.bulkCost(4, 1.07, 0, 1) - 4) < 1e-9)
return Curve
```

Pacing table shape (generate it with a script from config; read the last column):

| Level | Cost | Income per second | Seconds to afford | Note |
| --- | --- | --- | --- | --- |
| 1 | 10 | 2 | 5 | First buy |
| 10 | ... | ... | ... | Second track unlocks |
| 25 | ... | ... | ... | Milestone x2 |

## Related
- [[Multipliers And Stacking]]
- [[Rebirth And Prestige Systems]]
- [[Session Pacing And Stopping Points]]
- [[First Session Goal Ladder]]
- [[Big Numbers And Number Formatting]]

## Sources
- https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i — exponential cost formula, 1.07 example, bulk-buy and max-affordable formulas, milestone multipliers.
- https://unity.com/resources/game-economy-design-guide — modelling several player types over 30, 60 and 90 days.
