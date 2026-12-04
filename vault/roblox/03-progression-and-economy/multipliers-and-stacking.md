# Multipliers And Stacking

> Combine rebirths, pets, passes, potions and events into one predictable multiplier that players can read and the economy can survive.

## When to use
- Adding any new boost: a game pass, a potion, a pet stat, a rebirth bonus, a friend bonus or an event.
- Debugging income that is far higher or lower than the pacing table predicts.
- Designing the boost breakdown panel in the UI.

## Rules
1. Compute every multiplier in one server function, `getMultiplier(player, stat)`, that all income and luck code calls. Why: boosts scattered across scripts drift apart and double-count.
2. Group boosts into a few named categories (for example Rebirth, Pets, Passes, Potions, Events) and add boosts within a category, then multiply the categories together. Why: adding inside a group keeps each new item modest, while multiplying across groups keeps every group meaningful.
3. Write the category formula in a comment at the top of the module and on the config page. Why: every later boost designer needs to know whether a new +50% adds or multiplies.
4. Before shipping a new boost, recompute the near-maximum player's total multiplier with every boost active. Why: multiplicative stacking explodes quietly; four separate x2 boosts are already x16.
5. Cap categories that players can farm without limit, such as equipped pet bonus or stacked potions. Why: an uncapped stack lets one player skip the whole curve and breaks trading values.
6. Make a doubled-income game pass a flat x2 in its own category, applied once. Why: it is easy to understand and easy to price; see [[Game Passes Versus Developer Products]].
7. Give timed potions a fixed duration that counts down in real time on the server, and stack extra potions of the same kind by adding duration, not strength. Why: duration stacking stops potion hoarders from reaching absurd multipliers.
8. Use milestone multipliers (for example x2 at 25 and 50 owned of one generator) to create purchase spikes in the middle of a curve. Why: AdVenture Capitalist-style milestones make players push toward a visible target and shift which track is best.
9. Recalculate the cached multiplier only when an input changes (equip, potion start or end, rebirth), not every tick. Why: income ticks run often, and recomputing every source each time wastes server time.
10. Store base stats in saved data and derive multipliers at load; never save the computed multiplier. Why: a saved total keeps stale or buggy values forever after a rebalance.
11. Show a breakdown panel listing each category and its value, plus the total. Why: players buy boosts they can see working, and a breakdown answers "why is my friend earning more".
12. Apply the same multiplier function to the displayed income and to the real income. Why: a HUD that promises more than the server pays is a trust bug.
13. Keep social boosts (friend in server, group member, Premium) small, such as +10% to +25% (rule of thumb). Why: they should encourage playing together without making solo play feel punished.
14. Reset only the categories that rebirth is meant to reset and keep passes, cosmetics and collections. Why: wiping paid boosts feels like theft; see [[Rebirth And Prestige Systems]].
15. Unit-test the function with no boosts, every boost, and boosts expiring mid-session. Why: expiry bugs that leave a potion active forever are a common inflation source.

## Checklist
- [ ] One server function computes every multiplier.
- [ ] Each boost belongs to a named category with a documented add-or-multiply rule.
- [ ] The near-maximum player's total multiplier is written down and the pacing table still works with it.
- [ ] Farmable categories have caps.
- [ ] Potions stack by duration and expire on the server.
- [ ] The UI shows a per-category breakdown.
- [ ] Saved data stores inputs, not the computed total.

## Examples
```lua
--!strict
export type Boosts = { [string]: { number } } -- category -> list of bonuses, 0.5 means +50%

local CAPS: { [string]: number } = { Pets = 10, Potions = 3 } -- shortcut: caps per category, tune with pacing table

local function total(boosts: Boosts): number
	local result = 1
	for category, list in boosts do
		local sum = 1
		for _, bonus in list do
			sum += bonus
		end
		local cap = CAPS[category]
		if cap then
			sum = math.min(sum, cap)
		end
		result *= sum
	end
	return result
end

assert(total({}) == 1)
assert(total({ Passes = { 1 }, Rebirth = { 0.5, 0.5 } }) == 4) -- (1+1) * (1+0.5+0.5)
return total
```

| Category | Inside the category | Example total |
| --- | --- | --- |
| Rebirth | +50% per rebirth, added | 6 rebirths: x4 |
| Pets | equipped pet bonuses, added, capped | x10 cap |
| Passes | x2 cash pass | x2 |
| Potions | one active per kind, duration stacks | x2 |
| Total | categories multiplied | x160 |

## Related
- [[Cost Curves And Tuning]]
- [[Luck Boosts Potions And Server Events]]
- [[Rebirth And Prestige Systems]]
- [[Fair Offer Design]]
- [[Big Numbers And Number Formatting]]

## Sources
- https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i — production times multipliers, stacking x2 milestones at 25 and 50 owned.
- https://beebom.com/steal-a-brainrot-mutations-and-traits-list — a live game that adds trait and mutation multipliers before applying them to base income.
