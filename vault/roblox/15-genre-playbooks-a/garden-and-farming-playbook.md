# Garden And Farming Genre Playbook

> Makes you build a Grow a Garden-style game where real-time growth, timed shop restocks, weather and mutations bring players back many times a day.

## When to use
- Building a plant, grow, harvest and sell game.
- Adding restocking shops, weather events or crop mutations.
- Planning the update and event rhythm for a growing game.

## Rules
1. Build the loop as buy seed, plant on your own plot, wait, harvest, sell, buy better seed, and make the first harvest take under a minute. Why: the first crop is the tutorial, so the cheapest seed must pay out before a new player loses interest.
2. Grow crops in real time on the server using saved timestamps, including while the player is offline. Why: Grow a Garden's listing promises plants grow offline, so the garden looks different on return, which is the genre's main return hook.
3. Offer both single-harvest and multi-harvest crops, with multi-harvest seeds costing much more. Why: multi-harvest crops such as blueberries and corn give long-term income, while single-harvest crops such as carrots give quick early cash.
4. Restock the seed shop on a short global timer (Grow a Garden uses five minutes) with random stock per seed, rarer seeds appearing less often, and show the countdown in the shop. Why: a timed restock creates a reason to check back many times per session and makes rare stock exciting.
5. Make restocks identical across all servers by seeding a Random with the current time slot (for example os.time() divided by 300). Why: a DevForum discussion on this system uses the shared clock so every server restocks the same items at the same moment, which lets the community share "it's in stock now".
6. Save what each player bought from the current stock and the slot it was bought in. Why: without it, rejoining a new server lets players buy the same limited stock again.
7. Run server or game-wide weather events (rain, frost, thunderstorm, night) that apply mutations to crops left in the ground. Why: Grow a Garden weather gives mutations such as Wet (x2) and Chilled (x2), which rewards leaving fruit unharvested.
8. Price crops as base value times the product of mutation multipliers, with a few rare multipliers far above the common ones. Why: Grow a Garden's Gold (x20) and Rainbow (x50) on top of x2 weather mutations turn an ordinary crop into a jackpot.
9. Add combination mutations that replace two mutations with a stronger one (for example wet plus chilled becomes frozen). Why: combinations give players a reason to plan which weather a crop sits through.
10. Add a pet layer from timed-hatch eggs where each pet has a passive that helps the garden (faster growth, golden chance, refunds, shorter hatch times). Why: Grow a Garden's pets turned the game into a collection game with clear gameplay value per pet; see [[Pet Collection Genre Playbook]].
11. Sell gear for soft currency: watering cans, sprinklers that boost growth or mutation chance for a few minutes, sprays that apply a mutation. Why: gear gives cash a second sink and lets active players influence luck.
12. Let friends visit gardens and give a sell bonus for friends in your garden. Why: Grow a Garden gives each friend in your garden a 10% sell boost, a cheap and wholesome social hook.
13. Run frequent themed updates with limited seeds and event mutations, announced in advance with a countdown. Why: Grow a Garden pairs a frequent update rhythm with limited content, and reached a record of about 22 million concurrent players in 2025.
14. Sell seed and egg restocks, growth skips, and extra pet slots as developer products, and show odds on any paid egg or seed pack. Why: repeatable products fit the timer-based loop, and paid eggs are paid random items; see [[Paid Random Items Compliance]].
15. Allow trading only with server-side checks, and block trading of paid items for players whose PolicyService result sets IsPaidItemTradingAllowed to false. Why: trading drives value for rare crops and pets, but scams and paid-item trading rules make it a liability if added carelessly; see [[Trading Systems]].
16. Cap the number of planted crops per plot and simplify far gardens. Why: hundreds of fruit models per player across a full server will drop phone frame rates.
17. Avoid a sell price that is the only thing that matters; give rare crops another use such as pet feeding, recipes or event quests. Why: if everything is sold immediately, mutations and weather lose their meaning.

## Checklist
- [ ] First harvest under a minute.
- [ ] Growth uses saved timestamps and continues offline.
- [ ] Seed restock is time-slot seeded and matches across servers.
- [ ] Purchases per stock slot are saved per player.
- [ ] Weather applies mutations on the server and announces itself.
- [ ] Sell value is base times mutation multipliers, shown before selling.
- [ ] Paid eggs and packs show odds and respect PolicyService.
- [ ] Planted crop count per plot is capped.

## Examples
Global restock that matches on every server:

```lua
--!strict
local RESTOCK_SECONDS = 300

type SeedDef = { Id: string, StockChance: number, MaxStock: number }

local function currentSlot(): number
	return os.time() // RESTOCK_SECONDS
end

local function stockForSlot(slot: number, seeds: { SeedDef }): { [string]: number }
	local rng = Random.new(slot)
	local stock = {}
	for _, seed in seeds do
		if rng:NextNumber() < seed.StockChance then
			stock[seed.Id] = rng:NextInteger(1, seed.MaxStock)
		end
	end
	return stock
end

local function secondsToRestock(): number
	return RESTOCK_SECONDS - os.time() % RESTOCK_SECONDS
end
```

| Mutation layer | Example source | Multiplier style |
| --- | --- | --- |
| Weather | rain, frost | small (x2) |
| Pet or gear | pollinator pet, spray | medium (x3 to x5) |
| Rare growth roll | gold, rainbow | large (x20, x50) |
| Combination | wet plus chilled | replaces both with one bigger value |

## Related
- [[Mutations And Variants]]
- [[Offline Earnings And Idle Income]]
- [[Live Events And Limited-Time Content]]
- [[MessagingService And MemoryStore]]
- [[Pet Collection Genre Playbook]]
- [[Trading Systems]]

## Sources
- https://gamertweak.com/how-to-play-grow-a-garden/ — planting, single and multi-harvest, five-minute seed restock, gear prices, egg shop, weather mutations, 10% friend sell boost, offline growth
- https://www.pockettactics.com/grow-a-garden-mutations — mutation multipliers, stacking, combinations, sources
- https://devforum.roblox.com/t/how-to-make-stock-system-like-grow-a-garden/3667791 — time-based global restock, saving purchases per player
- http://www.pocketgamer.biz/robloxs-steal-a-brainrot-becomes-first-game-to-surpass-25m-concurrent-players/ — Grow a Garden's near 22.4M concurrent record
- https://create.roblox.com/docs/production/monetization/paid-random-items — odds and PolicyService for paid eggs
