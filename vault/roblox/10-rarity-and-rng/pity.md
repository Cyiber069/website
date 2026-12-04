# Pity And Bad Luck Protection

> Put a ceiling on how unlucky a player can be, store the counter safely on the server, and disclose it like any other odds.

## When to use
- Any roll with a top tier rarer than about 1 in 100 that players repeat many times.
- Any paid or Robux-currency roll, where bad streaks cause regret and refund requests.
- Designing banners, limited eggs or event crates.

## Rules
1. Add a hard pity: after N rolls without the target tier, the next roll guarantees it. Why: it turns an unbounded bad streak into a known worst case that players can plan around.
2. Set N from the base odds: a common choice is a ceiling a little below what an unlucky player would otherwise face (rule of thumb: between 1x and 2x the expected rolls, 1 / p). Why: a ceiling far above expected rolls protects almost nobody; one at or below it changes the real odds a lot.
3. Consider soft pity, where odds rise each roll after a threshold before the hard ceiling. Why: it smooths the experience so most players hit before the ceiling, as in gacha banners where odds climb in the 70s before a 90-roll guarantee.
4. Count pity per player and per pool (egg, banner or block type), and reset the counter only when the target tier drops. Why: shared or cross-pool counters are confusing and exploitable.
5. Store pity counters in the saved profile and update them in the same server step as the roll. Why: a counter only in memory resets on rejoin, and a counter saved separately can desync from the inventory.
6. Show the counter in the UI next to the roll button ("Legendary guaranteed in 23"). Why: a visible counter is an extra goal and removes the feeling that the game is rigged.
7. Disclose pity rules and soft-pity odds numerically before purchase on paid rolls. Why: Roblox counts pity systems as probability modifiers in paid random items, which must be explained with numbers before purchase.
8. Recompute the displayed odds when soft pity raises them. Why: displayed odds must match the real current odds while a modifier is active.
9. Decide whether pity carries over when an event pool ends and state it on the pool. Why: losing progress toward a guarantee when an event ends feels like theft if nobody said so.
10. For featured-item pools, consider a "lose the coin flip, win next time" guarantee. Why: it bounds the worst case for the specific item players are chasing, not just the tier.
11. Use duplicate protection where collections matter: reroll or convert duplicates of a once-only item into currency. Why: a duplicate of an item you already own feels like an empty result.
12. For once-per-player outcomes, remove them from the player's table after they win and update the odds shown to that player. Why: Roblox requires remaining odds to update when an outcome can only be won once.
13. Apply pity to free rolls too in games built around rolling. Why: free players also quit after long dry streaks, and pity costs little.
14. Unit-test the pity path by forcing the counter to N minus 1 and checking the next roll. Why: off-by-one errors in pity are common and players will find them.
15. Never let a luck boost or pity reduce the chance of any outcome below zero or above one. Why: broken probabilities produce impossible or guaranteed results that misstate the odds shown.

## Checklist
- [ ] Every repeat roll with a rare top tier has a hard pity.
- [ ] Counters are per player, per pool, saved in the profile and updated with the roll.
- [ ] The UI shows rolls remaining until the guarantee.
- [ ] Pity and soft-pity numbers are disclosed before purchase.
- [ ] Displayed odds update while soft pity is active.
- [ ] Carry-over rules for event pools are stated.
- [ ] A forced-counter test passes.

## Examples
```lua
--!strict
local rng = Random.new()

local BASE_CHANCE = 0.005 -- 1 in 200
local SOFT_START = 150
local SOFT_STEP = 0.02 -- +2 percentage points per roll after SOFT_START
local HARD_PITY = 220

local function chanceAt(counter: number): number
	if counter + 1 >= HARD_PITY then
		return 1
	end
	if counter >= SOFT_START then
		return math.min(1, BASE_CHANCE + SOFT_STEP * (counter - SOFT_START + 1))
	end
	return BASE_CHANCE
end

-- Returns hit and the new counter; the caller saves both with the item in one step.
local function rollWithPity(counter: number): (boolean, number)
	local hit = rng:NextNumber() < chanceAt(counter)
	return hit, if hit then 0 else counter + 1
end

assert(chanceAt(HARD_PITY - 1) == 1)
return rollWithPity
```

## Related
- [[Weighted Drop Tables On The Server]]
- [[Showing Odds To Players]]
- [[Paid Random Items Compliance]]
- [[Fair Offer Design]]
- [[DataStore Save Patterns]]

## Sources
- https://plarium.com/en/glossary/pity-system/ — hard and soft pity, 90-roll ceilings with soft pity in the 70s, featured-item guarantees, why games use pity.
- https://create.roblox.com/docs/production/monetization/paid-random-items — pity systems count as probability modifiers; numeric explanation and live odds updates; once-only outcomes update odds.
