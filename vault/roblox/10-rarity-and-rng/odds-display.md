# Showing Odds To Players

> Show every outcome's real odds clearly before any roll, in a way that meets Roblox's paid random item rules and that players actually read.

## When to use
- Building the UI for an egg, crate, spin, lucky block, banner, luck potion or pity system.
- Reviewing any random reward that can be reached with Robux or Robux-bought currency.
- Preparing a game for review by someone checking policy compliance.

## Rules
1. Treat any random outcome bought directly or indirectly with Robux as a paid random item, including through keys, tickets, rerolls or a currency that Robux can buy. Why: the policy covers indirect paths, and most games sell their hard currency.
2. Show every possible outcome and its numerical odds as percentages before the purchase. Why: Roblox requires accurate, numeric disclosure of every outcome before buying.
3. Make the percentages sum to exactly 100%, or add a note that rounding means they may not total 100%. Why: that is the documented rule for rounding.
4. Generate the displayed odds from the same server table and luck values the roll uses. Why: hand-typed odds drift from real odds after the first rebalance.
5. Show odds for free rolls as well (rule of thumb). Why: Roblox only requires disclosure for paid paths, but showing odds everywhere builds trust and keeps one UI for all rolls.
6. When there are too many outcomes for the main view, add a button with a descriptive label such as "Odds" or "Details". Why: Roblox says a bare "(i)" icon is not enough.
7. If many items share the same odds, you may state that shared percentage once at the top of the list. Why: it is allowed and keeps long lists readable.
8. Explain luck boosts, pity and rate-ups with numbers before purchase, and update the shown odds while they are active. Why: probability modifiers have the same disclosure duty as the rolls they change.
9. Update remaining odds for a player when an outcome can be won only once and they have already won it. Why: Roblox requires per-player odds updates for once-only outcomes.
10. Call `PolicyService:GetPolicyInfoForPlayerAsync` on the server and, when `ArePaidRandomItemsRestricted` is true, hide or block the paid roll. Why: some regions prohibit paid random items, and the server check is the real control.
11. Fail closed: if the policy call errors, treat the player as restricted until a retry succeeds. Why: the safe default is not to sell.
12. Give restricted players a compliant path: a free earnable route, a disclosed fixed order, or the specific item sold at a fixed price. Why: Roblox lists these as acceptable options, and those players still deserve a complete game.
13. Show "1 in N" next to the percentage for rare outcomes, with enough decimals that rare items never read 0%. Why: a rare item shown as 0.00% looks impossible and misleads.
14. Never design spins, wheels or "double or nothing" mechanics that stake currency or items on chance, even with free currency. Why: Roblox prohibits simulated gambling, which goes beyond paid random items.
15. Keep any countdown, scarcity or "almost won" presentation honest: never show near-misses that the roll did not produce. Why: fake near-misses pressure young players and misrepresent the odds.

## Checklist
- [ ] Every paid or Robux-currency random item shows all outcomes with percentages before purchase.
- [ ] Displayed odds come from the server table and include active luck and pity.
- [ ] Percentages total 100% or show a rounding note.
- [ ] Long lists use a labelled "Odds" or "Details" button, not just an icon.
- [ ] Once-only outcomes update the odds for that player.
- [ ] PolicyService is checked on the server, fails closed, and restricted players get an alternative.
- [ ] No gambling-style wagering exists anywhere in the game.
- [ ] Rare items never display as 0%.

## Examples
```lua
--!strict
export type Entry = { id: string, weight: number }

-- Builds the odds list the client shows; send this from the server.
local function oddsList(entries: { Entry }): { { id: string, percent: string, oneIn: string } }
	local total = 0
	for _, e in entries do
		total += e.weight
	end
	local out = {}
	for _, e in entries do
		local p = e.weight / total
		local decimals = if p >= 0.01 then 2 elseif p >= 0.0001 then 4 else 6
		table.insert(out, {
			id = e.id,
			percent = string.format("%." .. decimals .. "f%%", p * 100),
			oneIn = "1 in " .. string.format("%d", math.floor(1 / p + 0.5)),
		})
	end
	return out
end

return oddsList
```

| Shown on egg card | Required? |
| --- | --- |
| Every outcome with % | Yes for paid paths |
| Rounding note if not 100% | Yes when rounded |
| "Odds" button for long lists | Yes when list does not fit |
| Luck and pity effects in numbers | Yes when sold or active on paid rolls |
| "1 in N" | Recommended |

## Related
- [[Paid Random Items Compliance]]
- [[Weighted Drop Tables On The Server]]
- [[Pity And Bad Luck Protection]]
- [[Luck Boosts Potions And Server Events]]
- [[Menus And Shop Screens]]
- [[Fair Offer Design]]

## Sources
- https://create.roblox.com/docs/production/monetization/paid-random-items — what counts, percentages totalling 100% or a rounding note, labelled details button, shared odds, once-only outcomes, probability modifiers, PolicyService options for restricted users.
- https://create.roblox.com/docs/reference/engine/classes/PolicyService — ArePaidRandomItemsRestricted and pcall around the policy call.
- https://about.roblox.com/community-standards — numeric disclosure before purchase, simulated gambling prohibited.
