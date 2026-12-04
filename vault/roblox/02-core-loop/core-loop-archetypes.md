# Core Loop Archetypes On Roblox

> Makes you pick a proven Roblox loop archetype, know how the top game in it runs its loop, and copy the structure rather than the content.

## When to use
- Choosing a game idea to pitch to the owner.
- Building a game in a known genre and checking nothing essential is missing.
- Combining two archetypes into a hybrid.

## Rules
1. Start every pitch by naming the archetype and the top game that defines it, then name the one twist you add. Why: players arrive knowing the archetype, so the twist is the only thing they must learn.
2. Simulator (collect, upgrade, new zone): the player clicks or sends pets to break objects for currency, spends it on eggs or tools, and buys access to the next zone. Build in that order, as Pet Simulator 99 does with pets breaking coins and boxes, eggs per zone and coin-priced zone gates. Why: zone gates are the simulator's progression engine and its long goal.
3. Tycoon (build to earn): each player owns a plot where bought machines generate income, and the next machine's buy pad appears when the previous one is bought. Compute income on the server as a per-second sum from owned machines and render droppers and parts on the client. Why: server-spawned dropper parts lag the whole server as players grow, while the income sum is cheap and exploit-proof.
4. Carry and steal: units earn per second on your base, you buy new ones from a shared conveyor, and you can carry other players' units back to your base, as in Steal a Brainrot. Give thieves a cost (slowed, no items, owner alerted) and owners a defence (lock timer, traps, one hit returns the unit). Why: the tension only works if stealing is possible but risky and defending is possible but takes attention.
5. Plus-one games (every second +1 of a stat): the stat grows automatically, and the player spends it on a course, race or obby that needs more of it, with wins converting into rebirths or multipliers. Why: the loop is instant to understand, but without a place to spend the stat it is a number with no game.
6. Merge: combining identical items into a higher tier is the core action, so make the merge animation and the new tier reveal the best moment in the game. Why: Roblox's own docs show Squishmallows teaching its combine-three mechanic only when the player first owns duplicates, because the merge itself is the reward.
7. Lucky block: the player obtains a block (by breaking, buying or becoming one), opens it for a random unit, and places the unit to earn. Raise "luck" through upgrades and skins, as Be a Lucky Block does with speed and luck-multiplier skins. Why: luck is the archetype's upgrade path, so it must be visible and improvable.
8. Show odds on every lucky block, egg or crate that costs Robux, and check PolicyService before offering them. Why: paid random items must disclose odds and may be restricted for some players; see [[Paid Random Items Compliance]].
9. Growing and harvest: plant, wait, harvest, sell, buy better seeds, with a timed shop restock and random mutations that multiply value, as in Grow a Garden. Why: real-time growth creates return visits, and mutations add a lottery to an otherwise predictable loop.
10. Survival: gather by day, survive by night, and lose the run when a shared resource fails, as in 99 Nights in the Forest where the campfire must stay fuelled. Why: a clear shared fail state makes co-op groups coordinate, which is the social glue of the genre.
11. Battlegrounds: free-for-all fighting with characters that have a short basic combo plus a few moves on cooldown and a meter-based special, as in The Strongest Battlegrounds. Keep the basic combo learnable in seconds and put depth in timing, dashes and blocks. Why: new players need to land hits immediately, while veterans need skill to separate them.
12. Tower defense hybrids: place defenders that kill waves, and turn kills into income or collectibles, as Plants vs Brainrots turns defeated brainrots into income on your base. Why: the hybrid gives the defence loop a tycoon-style reason to keep upgrading between waves.
13. Make every archetype's first turn completable in under a minute regardless of genre. Why: the first-session rules in [[First Reward Inside Thirty Seconds]] apply to all of them.
14. Add rebirth to every incremental archetype (simulator, tycoon, steal, plus-one, lucky block), and decide explicitly what it keeps, such as Be a Lucky Block keeping units and speed while Steal a Brainrot resets money and units. Why: what rebirth keeps decides how painful it feels; see [[Rebirth And Prestige Systems]].
15. Copy structure, never assets, names or exact content of a top game. Why: originality protects the game from takedowns and gives players a reason to choose it over the original.
16. Combine at most two archetypes, one as the core loop and one as the secondary loop. Why: three stacked loops cannot be taught in the first five minutes.

## Checklist
- [ ] The pitch names the archetype, its reference game and one twist.
- [ ] The archetype's progression engine (zones, plots, conveyor tiers, courses, merges, luck, seeds, nights, characters, waves) exists.
- [ ] Income or rewards are calculated on the server.
- [ ] Paid random items show odds and respect PolicyService.
- [ ] Rebirth's keep and reset lists are written down.
- [ ] No assets or names are copied from the reference game.

## Examples
| Archetype | Reference game | Earn | Spend | Long goal | Social hook |
| --- | --- | --- | --- | --- | --- |
| Simulator | Pet Simulator 99 | Pets break objects | Eggs, zone gates | Rare pets, far zones | Trading, showing pets |
| Tycoon | Classic dropper tycoons | Machines per second | Next machine | Full base, rebirth | Neighbouring bases |
| Carry/steal | Steal a Brainrot | Units per second | Conveyor units, tools | Index, rebirth | Stealing and defending |
| Plus-one | "+1 speed every second" games | Stat per second | Courses, wins | Rebirths, world unlocks | Racing others |
| Merge | Merge-themed games | Spawns or drops | Merge tiers | Top tier | Showing top tiers |
| Lucky block | Be a Lucky Block | Opened units per second | Speed, luck skins | Rarest units | Comparing pulls |
| Growing | Grow a Garden | Harvests | Seeds, gear | Mutations, rare seeds | Trading, visiting gardens |
| Survival | 99 Nights in the Forest | Gathered resources | Camp upgrades | Surviving more nights | Co-op roles |
| Battlegrounds | The Strongest Battlegrounds | Kills | Characters, cosmetics | Mastery | PvP itself |
| TD hybrid | Plants vs Brainrots | Kills into income | Seeds, gear | Rare units | Showing bases |

Tycoon income on the server, visuals on the client:

```lua
--!strict
local function incomePerSecond(owned: { string }, rates: { [string]: number }, multiplier: number): number
	local total = 0
	for _, id in owned do
		total += rates[id] or 0
	end
	return total * multiplier
end

task.spawn(function()
	while true do
		task.wait(1)
		for _, profile in Profiles.all() do
			profile.Cash += incomePerSecond(profile.Owned, Config.Rates, profile.Multiplier)
		end
	end
end)
```

## Related
- [[Defining The Core Loop]]
- [[Secondary And Meta Loops]]
- [[Social And Server Loops]]
- [[Rebirth And Prestige Systems]]
- [[10 Rarity and RNG]]
- [[Paid Random Items Compliance]]

## Sources
- https://create.roblox.com/docs/production/game-design/onboarding-techniques — Squishmallows combine tutorial triggered by duplicates.
- https://allthings.how/how-the-money-loop-works-in-steal-a-brainrot-belt-base-and-tool-shop/ — Steal a Brainrot belt, per-second income, collect, tool shop and index.
- https://allthings.how/steal-a-brainrot-roblox-efficient-stealing-events-and-rebirths — stealing costs, base lock, rebirth resets and rewards.
- https://allthings.how/be-a-lucky-block-how-the-core-loop-luck-and-rebirth-systems-work/ — Be a Lucky Block loop, luck skins, rebirth keeps units.
- https://www.gamezebo.com/walkthroughs/grow-a-garden-beginners-guide/ — Grow a Garden seed shop restock, selling and mutations.
- https://devforum.roblox.com/t/best-practice-for-efficient-tycoon-droppers-and-moving-parts/339303 — client-side dropper visuals with server-side per-second income.
- https://gamedeveloper.com/design/the-pyramid-of-free-to-play-game-design — core loop versus retention layers.
