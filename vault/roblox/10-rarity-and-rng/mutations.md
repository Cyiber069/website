# Mutations And Variants

> Add a second roll on top of rarity (Gold, Rainbow, weather mutations) that multiplies value, stays in item data rather than new item IDs, and keeps the economy readable.

## When to use
- Designing a garden, brainrot, pet or fishing game where the same item can come in special versions.
- Adding weather or event mutations to a live game.
- Deciding how mutation multipliers combine with traits, rarity and boosts.

## Rules
1. Store a mutation as fields on the item instance (for example `{ id = "Carrot", mutations = { "Gold" } }`), not as separate item IDs. Why: one base item with modifiers keeps configs, inventories and trade checks small.
2. Roll the mutation as a separate, small chance after the base item is chosen. Why: it turns every common drop into a lottery ticket and keeps base rarity tables simple.
3. Use a small ladder of permanent variants with clear jumps, such as a common shiny variant and a very rare top variant. Why: Grow a Garden's Gold (x20, about 1% natural chance) and Rainbow (x50, about 0.1%) show a two-step ladder players instantly understand.
4. Make the top variants mutually exclusive when they mean "better colour of the same thing". Why: in Grow a Garden a crop cannot be both Gold and Rainbow, which keeps the top end bounded.
5. Choose and document one combining rule: add multipliers (Steal a Brainrot adds trait and mutation values) or multiply them. Why: multiplying several environmental mutations explodes values fast, while adding keeps them in a readable range.
6. Tie environmental mutations to visible world events such as rain, night, frost or storms. Why: weather that changes what can mutate gives players a reason to be online and watching the sky.
7. Limit how many items a weather event can mutate per interval, for example a few plants every couple of minutes. Why: Grow a Garden caps some night mutations this way to stop events flooding supply.
8. Give each mutation a distinct, cheap visual: material or colour change, particle aura, or tag in the name. Why: players must spot a Rainbow item across the map and in trades; see [[11 Characters VFX and Assets]].
9. Show mutations in the item name and tooltip with their multiplier ("Rainbow Carrot x50"). Why: hidden multipliers make trade values confusing and invite scams.
10. Add mutation sources players can work toward, such as sprays, fertilisers, pets or machines with known chances. Why: a path to a mutation turns pure luck into a goal.
11. Treat paid mutation chances as paid random items and disclose their odds. Why: Roblox counts enhancement and probability-changing purchases as paid random items.
12. Recompute an item's value from base value and mutations when needed instead of saving the final value. Why: a rebalance of a mutation then updates every existing item correctly.
13. Budget mutation events in the faucet sheet. Why: mutations multiply value supply as well as item supply; see [[Faucets Sinks And Trading Inflation]].
14. Introduce event-only mutations with a clear end and keep them tradeable but no longer obtainable afterwards. Why: retired mutations become collectibles and give events lasting meaning.
15. Cap the number of mutations per item. Why: unbounded stacking creates values that break formatting, trading and leaderboards; see [[Big Numbers And Number Formatting]].

## Checklist
- [ ] Mutations are fields on item instances, not new item IDs.
- [ ] The combining rule (add or multiply) is written in config.
- [ ] Top variants are mutually exclusive where it makes sense.
- [ ] Weather mutations have per-interval limits.
- [ ] Each mutation has a distinct visual and shows its multiplier in the name.
- [ ] Item value is derived, not saved.
- [ ] Paid mutation chances show odds.
- [ ] A per-item mutation cap exists.

## Examples
| Game (as described by guides) | Variant | Multiplier | How players get it |
| --- | --- | --- | --- |
| Grow a Garden | Gold | x20 | about 1% natural chance, pets, items |
| Grow a Garden | Rainbow | x50 | about 0.1% natural chance, weather, items |
| Steal a Brainrot | Gold | 1.25x | from the conveyor |
| Steal a Brainrot | Diamond | 1.5x | from the conveyor |
| Steal a Brainrot | Rainbow | 10x | from the conveyor, rarest permanent |

Live values change with updates; treat these as examples of shape, not targets.

```lua
--!strict
local MUTATIONS: { [string]: number } = { Gold = 0.25, Diamond = 0.5, Rainbow = 9 } -- added bonus over base
local MAX_MUTATIONS = 3

local function valueOf(baseValue: number, mutations: { string }): number
	local bonus = 1
	for i, name in mutations do
		if i > MAX_MUTATIONS then
			break
		end
		bonus += MUTATIONS[name] or 0
	end
	return baseValue * bonus -- additive rule
end

assert(valueOf(100, { "Rainbow" }) == 1000)
return valueOf
```

## Related
- [[Rarity Tiers And Colours]]
- [[Multipliers And Stacking]]
- [[Luck Boosts Potions And Server Events]]
- [[Faucets Sinks And Trading Inflation]]
- [[Showing Odds To Players]]

## Sources
- https://www.pockettactics.com/grow-a-garden-mutations — Gold x20 at 1%, Rainbow x50 at 0.1%, Gold and Rainbow exclusive, weather-driven mutations, night mutation limit.
- https://beebom.com/steal-a-brainrot-mutations-and-traits-list — Gold 1.25x, Diamond 1.5x, Rainbow 10x, trait and mutation multipliers added together.
- https://create.roblox.com/docs/production/monetization/paid-random-items — enhancement items and probability modifiers count as paid random items.
