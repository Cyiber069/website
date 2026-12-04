# RNG Aura Rolling Genre Playbook

> Makes you build a Sol's RNG-style rolling game where every roll is cheap, rare pulls are server events, and luck is something players can visibly raise.

## When to use
- Building a game whose core action is pressing Roll for a random aura, title or effect.
- Adding biomes, luck gear, potions or crafting to a rolling game.
- Checking that a rolling game's odds, luck maths and paid boosts are honest and compliant.

## Rules
1. Make rolling free, unlimited and fast, limited only by a short cooldown, with an auto-roll toggle beside the Roll button. Why: Sol's RNG rolls are unlimited apart from the cooldown, so the game is a stream of tiny lotteries rather than a shop.
2. Build an odds ladder that starts at 1 in 2 and climbs through 1 in 16, 1 in 100s, 1 in 10,000s and up to the millions and billions. Why: Sol's RNG runs from Common at 1 in 2 to auras in the hundreds of millions, so every session hits something new while the top stays a long-term dream.
3. Print the "1 in N" odds on every aura, in the reveal, the inventory and the index. Why: in this genre the odds are the item's value and the brag, so hiding them removes the point.
4. Roll on the server with one Random object per server, and send the client only the result to animate. Why: a client-side roll is trivially forced; see [[RNG Exploits To Prevent]].
5. Apply luck as a single total multiplier that divides the denominator of every rarity above a threshold, and show the total luck on the HUD. Why: players need one number to reason about, and boosts that silently do nothing feel like scams.
6. Scale the reveal to rarity: commons resolve instantly, rare ones get a short cutscene, and anything above a set rarity gets a server-wide announcement with the player's name and the odds. Why: announcements make one player's luck a shared event and advertise what is possible.
7. Let players skip cutscenes and set auto-delete or auto-equip thresholds by rarity. Why: Sol's RNG exposes rarity-based settings for auto-equip, cutscene skipping and delete warnings, which keeps auto-roll sessions usable.
8. Roll a server-wide biome or weather every second with a small chance, last a few minutes, and boost specific auras during it while unlocking exclusives. Why: Sol's RNG biomes such as Windy (about 1 in 500 per second, 2 minutes) and rare ones like Glitched change what everyone on the server is hunting.
9. Let biome auras roll outside their biome at much worse odds, divided by a per-biome multiplier. Why: Sol's RNG calls these breakthroughs; they keep biome auras reachable while making the biome worth waiting for.
10. Add crafted luck gear that consumes rolled auras as ingredients and grants luck, cooldown reduction or bonus-roll effects. Why: Sol's RNG gauntlets and devices (for example +25% to +100% luck) give duplicate auras a use and give the long grind a crafting goal.
11. Spawn free luck and speed potions in the world and let players brew stronger ones from them. Why: free potions on the map pull players away from AFK rolling and into the world, and brewing is another sink for duplicates.
12. Offer a short obby or parkour that grants a temporary luck boost on completion. Why: Sol's RNG gives about +30% luck for a minute after its parkour course, which mixes active play into an idle loop.
13. Start storage small (around six slots), sell expansions for soft currency, and let players lock auras against deletion. Why: Sol's RNG starts storage at six slots with a first expansion for coins, which creates a choice about what to keep.
14. Sell a quick-roll pass, a VIP luck pass and potion packs, and show each one's numerical effect on luck or roll speed before purchase. Why: Roblox requires odds-boosting items to show their effect, and Sol's RNG sells Quick Roll for 100 Robux with a free 20-minute trial.
15. Offer free trials on boost passes now that Roblox supports pass free trials. Why: a trial lets a player feel faster rolling before paying, and the docs say pass free trials became available on 2 December 2026.
16. Treat any Robux purchase that leads to a random aura, including paid potions that roll, as a paid random item: show all outcomes and odds and check PolicyService. Why: the policy covers random items bought directly or indirectly; see [[Paid Random Items Compliance]].
17. Never sell rolls or potions with countdown pressure or "almost won" fake reveals. Why: near-miss manipulation aimed at children is the gambling pattern Roblox policy and parents object to, and it puts the game at risk.
18. Ship updates as named eras or seasons that add auras, biomes and gear in one batch, and keep earlier auras obtainable unless clearly marked limited. Why: Sol's RNG's era updates give players a reason to return all at once without devaluing what they already rolled.

## Checklist
- [ ] Rolls happen on the server and the client only animates results.
- [ ] Every aura shows its 1 in N odds everywhere it appears.
- [ ] Total luck is one visible number and every boost shows its effect.
- [ ] Rare rolls trigger a server-wide announcement above a set rarity.
- [ ] Players can skip cutscenes and set auto-delete thresholds.
- [ ] Biomes are server-wide and their exclusives are listed.
- [ ] Paid items that lead to random results show odds and respect PolicyService.
- [ ] No near-miss or countdown pressure on paid boosts.

## Examples
Luck that divides denominators, rolled rarest first on the server:

```lua
--!strict
type Aura = { Id: string, OneIn: number }

local rng = Random.new()

-- Auras sorted rarest first; the last entry is the guaranteed common (OneIn = 1).
local function roll(auras: { Aura }, luck: number): string
	for _, aura in auras do
		local chance = math.min(luck / aura.OneIn, 1)
		if aura.OneIn > 1 and rng:NextNumber() < chance then
			return aura.Id
		end
	end
	return auras[#auras].Id
end
```

| Luck source | Kind | Shows on HUD as |
| --- | --- | --- |
| Base | always | x1 |
| Crafted gear | permanent while equipped | +25% to +100% |
| Free potion | timed | +100% for a few minutes |
| Parkour reward | timed | +30% for one minute |
| Biome | server-wide | boosts listed auras |

## Related
- [[Weighted Drop Tables On The Server]]
- [[Luck Boosts Potions And Server Events]]
- [[Showing Odds To Players]]
- [[Rarity Tiers And Colours]]
- [[Hit Reward And Rarity Effects]]
- [[Paid Random Items Compliance]]

## Sources
- https://allthings.how/sol-s-rng-on-roblox-how-to-play-full-guide/ — unlimited rolls with cooldown, auto roll, odds ladder, luck potions, parkour luck, crafted gear values, storage slots, rarity settings, Quick Roll price and trial
- https://rblxguide.com/games/sols-rng/biomes — server rolls a biome every second, durations, exclusives, breakthrough multipliers, Glitched behaviour
- https://create.roblox.com/docs/production/monetization/paid-random-items — odds before purchase, booster disclosure, PolicyService fields
- https://create.roblox.com/docs/production/monetization/passes — pass free trials from 2 December 2026
