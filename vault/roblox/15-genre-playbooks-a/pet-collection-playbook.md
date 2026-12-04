# Pet Collection Genre Playbook

> Makes you build a pet collection game where hatching, upgrading, showing off and trading pets stay valuable for months without breaking the economy.

## When to use
- Building a game whose main goal is collecting pets (Pet Simulator, Adopt Me, egg-hatching simulators).
- Adding pets as the meta layer to a simulator, garden or plus-one game.
- Designing pet variants, huge pets, fusion or pet trading.

## Rules
1. Decide what pets do before designing any pet: earn currency, multiply a stat, give a passive ability, or are pure companions to raise. Why: Pet Simulator 99 pets break coins for income, Grow a Garden pets give garden passives, and Adopt Me pets are raised and shown off, and each purpose needs a different economy.
2. Sell eggs per zone, each with a fixed pool whose best pet is better than anything in the previous zone. Why: in Pet Simulator 99 the egg decides the pet's type, rarity and size, so the next zone's egg is the next goal.
3. Show the full pool and odds on every egg before hatching, including free eggs, and show how luck boosts change them. Why: Robux-bought random items must show odds, and consistent odds screens build trust across free and paid eggs; see [[Showing Odds To Players]].
4. Add variants of each pet (for example a gold and a rainbow version) that are made by combining copies of the base pet. Why: each variant step turns one pet into several goals, so a modest pet list carries a long collection.
5. Make variant crafting consume copies at a fixed ratio with a success chance shown before confirming, or with no chance at all. Why: a variant recipe turns duplicates into progress instead of clutter.
6. Add a raise-to-upgrade path for companion games: pets age through named stages through care tasks, and four fully grown pets of the same kind fuse into a glowing version. Why: Adopt Me's neon pets need four full-grown pets, and mega neons need four neons, sixteen pets in total, a long goal earned through play time.
7. Put a "huge" or mythical tier at the top with very low odds and several free routes to it (minigames, codes, events), not only Robux eggs. Why: Pet Simulator 99 Huge pets come from exclusive eggs but also from minigames, toy codes, the marketplace and trading, so free players can still dream.
8. Sell exclusive Robux eggs in single and bundle sizes, and print the odds of the top tier on the egg itself. Why: Pet Simulator 99's exclusive Robux eggs are known for low Huge odds, so honest odds on the egg set expectations, and disclosure is mandatory anyway.
9. Cap equipped pets (start around 3 and raise the cap through progress or a pass) and make equipping the best team one button. Why: Grow a Garden allows only 3 active pets in a garden at the start, which makes choosing the team part of the game.
10. Give pets visible size, glow and trails by rarity, and let other players inspect a pet in one tap. Why: pets are status, and status needs to be readable from across the map; see [[Pets And Followers]].
11. Render following pets on the client, simplify them at distance, and cap how many other players' pets each client draws. Why: a full server of players each followed by 8 animated pets is a frame-rate problem on phones.
12. Add hatch animations that skip for common results and slow down for rare ones, and offer multi-hatch and auto-hatch passes. Why: a fixed long animation turns hatching 100 eggs into a chore, while a rare reveal should feel big.
13. Sell luck boosts, multi-hatch (3 or 8 at a time), auto-hatch, extra equip slots and extra storage as passes; sell exclusive eggs and potions as developer products. Why: these speed up the loop without selling pets that free players can never get.
14. Add trading only with server-side validated two-step confirmation, value display and trade logs, and respect PolicyService's paid-item trading flag. Why: trading makes rare pets valuable but attracts scams; see [[Trading Systems]].
15. Release limited pets in events and never re-release them under the same name. Why: limited pets hold trade value only if the supply is truly fixed; re-releases anger collectors.
16. Add an index that shows every pet as a silhouette until owned and rewards completing sections. Why: a visible gap list is the strongest collecting motivator and gives meaning to duplicates and variants.
17. Store pets as compact records (id, variant, level, a unique id for tradables) and never as instances in the save. Why: collectors own thousands of pets, and DataStore entries are limited in size; see [[DataStore Save Patterns]].
18. Avoid releasing stronger pets so fast that last month's best pet becomes worthless. Why: power creep resets every collector's progress at once and crashes trade values.

## Checklist
- [ ] Every pet's purpose is defined (income, stat, passive or companion).
- [ ] Each egg shows its full pool and odds, with luck effects.
- [ ] Variants turn duplicates into progress.
- [ ] Top-tier pets have free routes as well as paid ones.
- [ ] Equipped pets are capped and render cheaply on the client.
- [ ] Trading is server-validated, logged and respects PolicyService.
- [ ] Pets are saved as compact records with unique ids for tradables.
- [ ] Limited pets are never re-released.

## Examples
Compact pet records and a variant craft:

```lua
--!strict
type Pet = { Uid: string, Id: string, Variant: "Normal" | "Gold" | "Rainbow", Locked: boolean }

local NEXT_VARIANT = { Normal = "Gold", Gold = "Rainbow" }
local COPIES_NEEDED = 5 -- shortcut: one ratio for all pets, split per rarity if top tiers flood

local function craftVariant(inventory: { [string]: Pet }, uids: { string }, newUid: string): Pet?
	if #uids ~= COPIES_NEEDED then
		return nil
	end
	local first = inventory[uids[1]]
	if not first then
		return nil
	end
	local nextVariant = NEXT_VARIANT[first.Variant]
	if not nextVariant then
		return nil
	end
	local seen = {}
	for _, uid in uids do
		local pet = inventory[uid]
		if not pet or seen[uid] or pet.Locked or pet.Id ~= first.Id or pet.Variant ~= first.Variant then
			return nil
		end
		seen[uid] = true
	end
	for _, uid in uids do
		inventory[uid] = nil
	end
	local result: Pet = { Uid = newUid, Id = first.Id, Variant = nextVariant, Locked = false }
	inventory[newUid] = result
	return result
end
```

| Pet purpose | Reference | Economy driver |
| --- | --- | --- |
| Income | Pet Simulator 99 | Zones, eggs, huge pets |
| Passive ability | Grow a Garden | Which passives stack well |
| Companion to raise | Adopt Me | Age stages, neon fusion, trading |

## Related
- [[Pets And Followers]]
- [[Eggs Hatching And Lucky Blocks]]
- [[Mutations And Variants]]
- [[Trading Systems]]
- [[Inventory Index And UI Performance]]
- [[Simulator Genre Playbook]]

## Sources
- https://pocketgamer.com/roblox/pet-simulator-99-huge-pets/ — Huge pet routes: codes, minigames, trading, exclusive Robux eggs, regular eggs, fusion machine
- https://thenerdstash.com/how-to-get-huge-pets-in-pet-simulator-99 — Huge pets from eggs after Rebirth 2, marketplace for gems, minigames, toy codes
- https://bloxodes.com/articles/adopt-me-how-to-make-neon-pets — four full-grown pets to a neon, four neons to a mega neon, 16 pets in total
- https://www.gamezebo.com/walkthroughs/grow-a-garden-pets/ — 3 active pets per garden, fixed pet abilities, hatch-speed pets, ageing improving abilities
- https://create.roblox.com/docs/production/monetization/paid-random-items — odds before purchase and the paid-item trading flag
