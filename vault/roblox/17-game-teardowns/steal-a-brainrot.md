# Steal A Brainrot Teardown

> Learn how Steal a Brainrot turned a tycoon into a tense steal-and-defend game with record player counts, and which of its choices a small studio should copy or avoid.

## When to use
- Building a steal-and-carry, base-defense or income-per-second game.
- Designing base locks, carry rules, conveyor shops or rebirth gates.
- Planning meme-based content, weekend events or cross-game rivalries.

## Rules
1. Give each player a base with income slots, a little cash and a conveyor of units to buy within seconds of joining. Why: the game's first minutes are just buy a unit from the belt, place it, watch cash tick up, and that loop needs no explanation.
2. Make every owned unit earn passive income per second and show the number on the unit. Why: visible income per second lets players compare units at a glance and makes every upgrade feel concrete.
3. Run one shared conveyor in the middle of the map so players compete to buy the same rare unit. Why: a shared belt creates crowd moments, and guide sites note prices rise when several players chase the same unit.
4. Let any unit be stolen, but only by physically carrying it back across the map. Why: the risk of loss is what turns a tycoon into a tense game, and the long walk home gives the owner a fair chance to react.
5. Slow the carrier, disable their tools and alert the owner, and return the unit home if the carrier is hit once. Why: these limits, described by guide sites, make defending possible and keep stealing a skill play instead of a free grab.
6. Give every base a timed lock: an automatic lock on join and a manual re-lock with a visible countdown. Why: guides describe a 30-second lock on join and 60-second re-locks; a timer protects AFK and new players while still leaving windows to raid.
7. Tie rebirth to cash plus owning specific units, and reward it with a higher income multiplier, longer lock time and more slots. Why: a named-unit requirement forces players to steal or buy particular units, which drives both loops at once.
8. Spawn guaranteed rare units on a timer (guides describe roughly every 5 minutes for one tier and 15 for the next) and announce them. Why: predictable rare spawns pull the server to the belt together and create the clips players share.
9. Use characters the audience already knows from trends, but clear the rights before you depend on one. Why: the game used Italian brainrot memes, and one headline character was removed for months in 2025 after a licensing dispute with its creator.
10. Run limited weekend events that give exclusive units only to players online during the window. Why: the Admin War on August 23, 2025 pushed the game past 20 million concurrent players, and a September event reached 24 million.
11. Treat a public rivalry with another game as a marketing event, not a feud. Why: the Admin War was set up over a week on TikTok, X and Discord with a charity donation bet, and both games broke records.
12. Expect copies, and protect your name and art early. Why: the owner licensed an official Fortnite version and later sued a Fortnite copycat in October 2025.
13. Build server-side checks for auto-collect, auto-steal and anti-AFK scripts before launch. Why: Game Rant found about 200 public cheat scripts for the game, covering cash collection, target locking and stealing.
14. Keep the best units reachable through play, and sell convenience and cosmetics rather than power. Why: Polygon criticized the game because the best items were only available for cash, which is the pay-to-win label you want to avoid.
15. Design loss so it stings but never wipes a young player out. Why: viral clips of upset children who lost their units drew tens of millions of views; protect a few slots or give a safety net so losing one unit is not losing everything.
16. Measure income per minute and steal success rate in playtests before tuning prices. Why: when every unit can be stolen, the real economy is income minus losses, and an unprotected player can stall completely.
17. Plan big live moments only when your servers can take them. Why: the August 2025 event caused crash issues, and a January 2026 virtual concert drew about 12.8 million concurrent users.

## Checklist
- [ ] A new player owns a unit and sees income ticking within 30 seconds.
- [ ] Base lock state, countdown and owner alerts run on the server.
- [ ] Carrying applies slow, tool lock and return-on-hit, all server-checked.
- [ ] Rebirth requirements and rewards are listed in one menu.
- [ ] Rare spawn timers and event windows are announced in chat or on screen.
- [ ] Every licensed or meme character has cleared rights.
- [ ] Auto-collect and auto-steal are rate limited and distance-checked.
- [ ] A losing player still keeps some protected income.

## Examples
- First five minutes: buy a cheap unit from the belt, place it, collect cash, buy a better unit, lock the base before walking out, then try a first steal on an unlocked base nearby.
- Core loop: buy or steal units, earn per second, upgrade. Meta loop: rebirth for multiplier, lock time and floors; collect traits, mutations and index entries.

```lua
--!strict
local BASE_LOCK = 60
local LOCK_PER_REBIRTH = 10

type Base = { owner: Player, lockedUntil: number, rebirths: number }

local function tryLock(base: Base, now: number): boolean
	if now < base.lockedUntil then
		return false -- already locked
	end
	base.lockedUntil = now + BASE_LOCK + base.rebirths * LOCK_PER_REBIRTH
	return true
end

local function canEnter(base: Base, thief: Player, now: number): boolean
	return thief ~= base.owner and now >= base.lockedUntil
end

return { tryLock = tryLock, canEnter = canEnter }
```

| Date | Peak concurrent users | Trigger |
|---|---|---|
| July 2025 | about 5M | organic growth after May 16 launch |
| August 23, 2025 | about 20M | Admin War with Grow a Garden |
| September 13, 2025 | about 24M | limited event |
| October 2025 | about 25.4M | record peak |

## Related
- [[Steal And Carry Genre Playbook]]
- [[Tycoon Plots And Player Bases]]
- [[Rebirth And Prestige Systems]]
- [[Multiplayer And Exploit Testing]]
- [[Grow A Garden Teardown]]
- [[Live Events And Limited-Time Content]]

## Sources
- https://en.wikipedia.org/wiki/Steal_a_Brainrot — developer and publisher, base and conveyor, rebirth, record timeline, licensing dispute, Fortnite version, lawsuit, viral clips, Polygon pay-to-win criticism.
- https://gamerant.com/roblox-what-is-steal-a-brainrot-explained-gameplay-player-count-scripts/ — release date, early numbers, public cheat scripts.
- https://www.tubefilter.com/2025/08/25/roblox-grow-garden-steal-brainrot-admin-war-record/ — Admin War setup on social media, donation bet, results and crashes.
- https://allthings.how/steal-a-brainrot-roblox-efficient-stealing-events-and-rebirths — lock times, carry rules, rebirth needs, timed rare spawns (guide site).
- https://www.pcgamesn.com/roblox/highest-revenue-jan-2026 — top earner on mobile on the public top-earning chart in January 2026.
