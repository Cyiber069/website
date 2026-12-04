# Simulator Genre Playbook

> Makes you build a clicker or training simulator whose click, sell, upgrade, zone and rebirth loop keeps paying off for hours, not minutes.

## When to use
- Pitching or building a clicker, tapping, lifting, training or "power" simulator.
- Checking an existing simulator for missing systems before launch.
- Tuning zone gates, rebirth costs and egg pools in a simulator.

## Rules
1. Make one hand-earned stat the root of the whole economy (clicks, strength, power) and have every other system either multiply it or spend it. Why: Clicker Simulator runs everything off clicks, so a new player understands the game from one number.
2. Decide early whether the stat converts to currency through a backpack and sell pad, or counts directly as currency. Use a capped backpack only if walking to the sell pad adds something (a shop, a race, other players); otherwise skip it. Why: a backpack cap creates a rhythm of fill, sell, upgrade, but an empty walk to a pad is just friction.
3. Put the first click reward, first egg and first upgrade inside the spawn zone, and make the first rebirth reachable in the first session. Why: Clicker Simulator's first rebirth costs only 750 clicks, so new players see the reset-for-multiplier idea within minutes.
4. Gate the world as a chain of zones (islands, gyms, worlds), each with a portal priced in the root stat and its own egg with a stronger pool. Why: zone gates are the simulator's long goal and the place where each new pet tier lives.
5. Space zone prices so each gate costs roughly 20 to 60 times the previous one in the early game, and widen the gap later as multipliers stack (rule of thumb). Why: Clicker Simulator's portals jump from 1.25M to 75M clicks, then into trillions, which only works because rebirths and pets multiply income just as fast.
6. Make rebirth cost rise every time and grant a permanent multiplier, and write down exactly what it keeps (pets, zones, quest progress, passes). Why: a DevForum discussion on clicker games notes that flat rebirth costs make each rebirth faster than the last and collapse the pacing.
7. Offer a "max rebirth" or "buy up to 10 rebirths" button once players have many rebirths. Why: Clicker Simulator lets players exchange clicks for several rebirths at once, which removes a tedious late-game ritual.
8. Have only equipped pets add to the root stat and cap equipped slots (start around 3 to 4, expand with progress or a pass). Why: an equip cap turns every new pet into a choice and gives slot upgrades value.
9. Add an auto-clicker or auto-train mode as a free unlock at a mid-game zone, not a day-one paywall. Why: Clicker Simulator unlocks its auto clicker on its second island, which removes repetitive tapping right when players commit to the game, and the freely earned version builds trust for paid speed-ups.
10. Introduce one new system per zone (enchanting, crafting, chests, double jump) instead of all at once. Why: Clicker Simulator adds pet enchanting on a later island and crafting on another, so each portal unlock feels like new content rather than a bigger number.
11. Format every number with suffixes (K, M, B, T, Qa, Qi) and keep stat values as numbers on the server, formatting only on the client. Why: simulator totals pass a trillion within hours; see [[Big Numbers And Number Formatting]].
12. Give timed free gifts (a reward every few minutes of playtime) that include a strong pet early. Why: Clicker Simulator's free gift pets give a big per-click jump, which keeps the first half hour moving.
13. Sell 2x stat, 2x luck, auto-hatch, extra pet slots and faster hatching as passes, and potions and egg bundles as developer products. Why: these accelerate the loop the player already likes without locking content.
14. Show odds on every egg, including free eggs, and show the numerical effect of luck passes and potions on those odds. Why: Roblox requires odds disclosure for anything bought with Robux directly or indirectly, and boosters must show their numerical effect; see [[Paid Random Items Compliance]].
15. Add one social surface by zone two: a leaderboard on the root stat, visible rare pets following players, and a server-wide luck event. Why: simulators are mostly solo, so status display is what makes the server feel alive.
16. Spend the root stat in at least two places at once (next zone and eggs) so saving and spending compete. Why: when there is only one sink, the game reduces to waiting for one number.
17. Avoid copying a top simulator's theme with nothing new; pick a theme a child can read from the icon and add one twist to the loop. Why: the clicker genre is crowded with near-identical names, so a clear hook is how a new game gets clicked at all.

## Checklist
- [ ] One root stat drives the economy and is calculated on the server.
- [ ] First rebirth is reachable in the first session.
- [ ] Each zone has a priced gate, its own egg and one new system.
- [ ] Rebirth cost rises each time and its keep list is written down.
- [ ] Equipped pet slots are capped and upgradeable.
- [ ] All eggs show odds, and boosters show their effect on odds.
- [ ] Numbers above 1,000 are suffixed in all UI.
- [ ] Auto mode exists and is earnable.

## Examples
Zone pacing sketch (rule of thumb, tune with real playtests):

| Zone | Gate cost | New system | Egg tier |
| --- | --- | --- | --- |
| Spawn | free | click, sell, first egg | Basic |
| Zone 2 | 1M | auto-train | Common to Rare |
| Zone 3 | 50M | chests on timers | Rare to Epic |
| Zone 4 | 2B | enchanting | Epic to Legendary |
| Zone 5 | 100B | crafting | Legendary to Mythic |

Rebirth cost and reward, server side:

```lua
--!strict
local BASE_COST = 750
local GROWTH = 1.6 -- shortcut: one curve for all players, revisit after first balance pass

local function rebirthCost(rebirths: number): number
	return math.floor(BASE_COST * GROWTH ^ rebirths)
end

local function rebirthMultiplier(rebirths: number): number
	return 1 + rebirths * 0.5
end

local function tryRebirth(profile: { Clicks: number, Rebirths: number }): boolean
	local cost = rebirthCost(profile.Rebirths)
	if profile.Clicks < cost then
		return false
	end
	profile.Clicks = 0
	profile.Rebirths += 1
	return true
end
```

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Rebirth And Prestige Systems]]
- [[Cost Curves And Tuning]]
- [[Eggs Hatching And Lucky Blocks]]
- [[Pet Collection Genre Playbook]]
- [[Big Numbers And Number Formatting]]

## Sources
- https://allthings.how/roblox-clicker-simulator-how-to-play-from-first-click-to-first-rebirth/ — Clicker Simulator's click currency, 750-click first rebirth, island portal costs, auto clicker unlock, enchanting and crafting per island
- https://devforum.roblox.com/t/how-do-clicker-simulator-games-work/286665 — rebirth reset scope and why rebirth costs must rise
- https://allthings.how/drill-for-eggs-explained-how-rebirths-and-drill-upgrades-build-income/ — rebirth thresholds with growing multipliers in a power simulator
- https://create.roblox.com/docs/production/monetization/paid-random-items — odds disclosure and booster disclosure rules
- https://create.roblox.com/docs/production/monetization/passes — passes for permanent benefits
