# Merge Genre Playbook

> Makes you build a merge game where combining two identical units into the next tier is the best moment in the game, and the board never jams.

## When to use
- Building a merge game (merge units, weapons, brainrots, tanks, blocks) on Roblox.
- Adding merging as the upgrade path of a tower defense, army or idle game.
- Tuning spawn tiers, board size and tier income in a merge game.

## Rules
1. Make the merge rule one sentence: two identical units of the same tier become one unit of the next tier. Why: Roblox merge games such as Merge a Mini Army and Tank Merge use exactly this rule, so players learn it from one drag.
2. Make the merge itself the reward: a snap, flash, sound and a short reveal of the new tier, bigger the first time a tier is reached. Why: the merge is the action players repeat most, so it has to feel better than any other action; see [[Core Loop Archetypes On Roblox]].
3. Give every tier a clear value jump (income per second, damage or health) and show it on the unit. Why: in Merge a Mini Army each tier earns more cash per second and fights better, which is what makes the next merge worth doing.
4. Double the value per tier or slightly more (rule of thumb), since a tier costs two of the previous tier. Why: if a merged unit is worth less than the two it consumed, merging becomes a loss and players stop.
5. Spawn new units for free on a timer or for a rising soft-currency price, and sell a "spawn tier" upgrade that makes new units arrive at a higher tier. Why: Tank Merge and Merge a Mini Army both raise the spawn tier, which removes the dullest low-tier merges as the game goes on.
6. Limit the board (slots or a grid) and make board expansion an upgrade, but never let a full board block all progress. Why: a full board that refuses new units with no legal merge left is a dead end that new players cannot read; always leave a merge, sell or storage move available.
7. Show every tier in an index, with reached tiers in full colour and the next ones as silhouettes. Why: Tank Merge shows locked tiers as silhouettes, which turns the tier ladder into a visible goal list.
8. Give units a job besides sitting on the board: earning on the base, fighting waves, capturing territory. Why: Merge a Mini Army sends merged troops to capture territory that earns offline, which gives merging a reason beyond the number.
9. Gate rebirth on reaching a tier in the index, reset units and cash, and grant a cash multiplier and new unit lines. Why: Merge a Mini Army unlocks its first rebirth at the 22nd troop in its index, tying the reset to the core action rather than a currency total.
10. Sell auto-merge, faster spawning, extra board slots and a spawn-tier boost as passes, and keep the game finishable without them. Why: merge players pay to remove repetitive dragging, and selling the convenience rather than the tiers keeps free players progressing.
11. Validate merges on the server: both units exist, belong to the player, share id and tier, and the result tier exists. Why: a client-trusted merge lets exploiters create top-tier units from nothing.
12. Make drag and drop work with one thumb on a phone, with large slots and snap targets. Why: dragging small units between tight slots fails on touch screens, and merge games are played mostly on phones.
13. Offer a "merge all" button for low tiers once players have unlocked it. Why: late in a session, merging dozens of tier-1 units by hand is busywork that the player has already mastered.
14. Mix in a random element carefully, such as crates or eggs that give a random starting tier, and show odds if they are bought with Robux or premium currency. Why: Tank Merge sells crate pulls for gems, and any random item bought directly or indirectly with Robux needs odds; see [[Paid Random Items Compliance]].
15. Combine merging with one other archetype at most (tower defense, steal, idle base). Why: merge is the upgrade path, so the other archetype supplies the reason to upgrade; three systems overload new players.
16. Avoid tier ladders that run out in a week; plan new unit lines and higher tiers for updates. Why: once the top tier is reached, a merge game has nothing left to merge.

## Checklist
- [ ] Two identical units always make the next tier, and the rule is shown in the first minute.
- [ ] Each tier is worth at least double the previous one.
- [ ] The merge has its own animation, sound and first-time reveal.
- [ ] A full board never blocks all progress.
- [ ] Merges are validated on the server.
- [ ] Drag and drop works with one thumb on a small phone.
- [ ] Spawn tier upgrade and index exist.
- [ ] Paid random crates show odds.

## Examples
Server-side merge check:

```lua
--!strict
type Unit = { Uid: string, Line: string, Tier: number }

local MAX_TIER: { [string]: number } = { Soldier = 30 }

local function tryMerge(board: { [string]: Unit }, uidA: string, uidB: string, newUid: string): Unit?
	if uidA == uidB then
		return nil
	end
	local a, b = board[uidA], board[uidB]
	if not a or not b then
		return nil
	end
	if a.Line ~= b.Line or a.Tier ~= b.Tier then
		return nil
	end
	local maxTier = MAX_TIER[a.Line]
	if not maxTier or a.Tier >= maxTier then
		return nil
	end
	board[uidA] = nil
	board[uidB] = nil
	local merged: Unit = { Uid = newUid, Line = a.Line, Tier = a.Tier + 1 }
	board[newUid] = merged
	return merged
end
```

Tier value sketch (rule of thumb, income per second):

| Tier | Income / s | Cost in tier-1 units |
| --- | --- | --- |
| 1 | 1 | 1 |
| 2 | 2.2 | 2 |
| 3 | 5 | 4 |
| 4 | 11 | 8 |
| 5 | 24 | 16 |

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Feedback And Juice]]
- [[Touch Controls And Thumb Zones]]
- [[Rebirth And Prestige Systems]]
- [[Inventory Index And UI Performance]]
- [[Steal And Carry Genre Playbook]]

## Sources
- https://allthings.how/merge-a-mini-army-how-to-build-a-strong-army-in-roblox/ — merge rule, tier income and power, spawn tier, base capacity, territory income offline, index-gated rebirth at the 22nd troop
- https://allthings.how/roblox-tank-merge-how-to-build-the-ultimate-tank-army/ — two identical units to merge, spawn tier upgrade, index silhouettes, gem crates, rebirth reset
- https://create.roblox.com/docs/production/monetization/paid-random-items — odds for crates bought directly or indirectly with Robux
