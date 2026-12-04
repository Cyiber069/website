# Weighted Drop Tables On The Server

> Roll every random outcome on the server from one weighted table that also feeds the odds display, and prove the odds with a simulation before shipping.

## When to use
- Writing any egg, crate, lucky block, fishing catch, enemy drop or spin.
- Reviewing a roll function written by someone else.
- Players report odds that "feel wrong".

## Rules
1. Store each table as a list of entries with an item ID and an integer or decimal weight, in a config ModuleScript. Why: weights are easy to edit and percentages fall out of them automatically.
2. Compute the percentage shown to players as `weight / totalWeight` from the same table the roll uses. Why: two separate tables drift apart, and misstated odds break policy and trust.
3. Roll only on the server; the client sends at most "I want to open egg X" and never a result, seed or weight. Why: anything decided on the client can be forged; see [[Server-Authoritative Remotes]].
4. Use one `Random.new()` object per server module rather than reseeding per roll. Why: reseeding with time-based values can repeat seeds and creates patterns.
5. Pick with a cumulative walk: roll a number in `[0, total)`, subtract each weight in order, and return the entry where the roll drops below zero. Why: it handles any number of entries and any weights in one loop.
6. Return the last entry as a fallback if floating-point rounding leaves the loop without a pick. Why: a roll that returns nil once in a million is a crash or a lost purchase.
7. Use decimal rolls (`NextNumber`) or very large integer totals for tiers rarer than 1 in 10,000. Why: `math.random(1, 100)` style rolls cannot express 0.001% odds.
8. Remember that `NextInteger(min, max)` and `math.random(m, n)` include both ends. Why: an off-by-one makes a "1 in 100" item 1 in 99, or makes a check always pass.
9. Validate each table at server start: weights are positive finite numbers, item IDs exist, and the total is greater than zero. Why: a typo in config should fail loudly in testing, not silently in a live roll.
10. Simulate one million rolls in Studio for every new or changed table and compare counts with the expected percentages. Why: simulation catches order bugs, missing entries and luck formulas that do not do what you think.
11. Make sure every outcome of a paid roll gives the player something of value. Why: Roblox's standards say paid random outcomes must all provide some benefit; empty results are not allowed.
12. Commit the result to the profile before telling the client, then play the animation. Why: if the player leaves mid-animation, the item is still theirs and cannot be re-rolled.
13. Keep nested tables simple: first roll the tier, then roll the item within the tier. Why: it is easier to balance and to display, and adding an item to a tier does not change other tiers' odds.
14. Log each rare roll (tier and above a threshold) with player, table and result for analytics. Why: real drop rates confirm the table and help detect exploits.
15. Version drop tables and record the version in each log line. Why: when odds change in an update, you can compare before and after cleanly.

## Checklist
- [ ] Rolls happen only on the server from config tables.
- [ ] The displayed odds come from the same table.
- [ ] One `Random` object is reused, never reseeded per roll.
- [ ] The roll function has a fallback entry.
- [ ] Tables are validated at server start.
- [ ] A one-million-roll simulation matches expected percentages.
- [ ] Paid rolls have no empty outcomes.
- [ ] The result is saved before the reveal animation.

## Examples
```lua
--!strict
export type Entry = { id: string, weight: number }

local rng = Random.new()

local function totalWeight(entries: { Entry }): number
	local total = 0
	for _, e in entries do
		assert(e.weight > 0 and e.weight == e.weight and e.weight ~= math.huge, "bad weight " .. e.id)
		total += e.weight
	end
	return total
end

local function roll(entries: { Entry }): string
	local r = rng:NextNumber(0, totalWeight(entries))
	for _, e in entries do
		r -= e.weight
		if r < 0 then
			return e.id
		end
	end
	return entries[#entries].id -- floating-point fallback
end

-- Studio self-check: compare counts with weight / total
local test: { Entry } = { { id = "a", weight = 90 }, { id = "b", weight = 9 }, { id = "c", weight = 1 } }
local counts: { [string]: number } = { a = 0, b = 0, c = 0 }
for _ = 1, 100000 do
	local id = roll(test)
	counts[id] += 1
end
assert(math.abs(counts.c / 100000 - 0.01) < 0.002)

return roll
```

## Related
- [[Rarity Tiers And Colours]]
- [[Luck Boosts Potions And Server Events]]
- [[Showing Odds To Players]]
- [[RNG Exploits To Prevent]]
- [[Paid Random Items Compliance]]
- [[Rate Limiting Client Requests]]

## Sources
- https://devforum.roblox.com/t/a-guide-on-rarities/3002622 — weight totals, cumulative subtraction, decimal rolls for very low chances.
- https://create.roblox.com/docs/reference/engine/datatypes/Random — Random.new, NextNumber and NextInteger signatures.
- https://about.roblox.com/community-standards — every paid random outcome must provide some benefit.
- https://create.roblox.com/docs/production/monetization/paid-random-items — odds shown must match the real odds and sum to 100%.
