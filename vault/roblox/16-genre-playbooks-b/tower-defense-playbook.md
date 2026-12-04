# Tower Defense Playbook

> Makes you build a Roblox tower defense game whose match loop is tense, whose unit collection gives years of goals, and whose enemies do not melt the server.

## When to use
- Building a wave-based tower defense (TD) or an anime/meme unit TD.
- Adding a TD mode or a defence hybrid (as in Plants vs Brainrots) to another genre.
- Diagnosing lag in a TD with many enemies, or flat retention after the first maps.

## Rules
1. Structure the game as two loops: the match (place units, start wave, earn match cash from kills, upgrade, survive to the boss) and the meta (match rewards buy or summon units that clear harder maps). Why: the match is fun for an evening, but the collection is what Toilet Tower Defense and Anime Vanguards players return for.
2. Move enemies along an ordered list of waypoint nodes and compute their position from distance travelled and speed, not with Humanoid:MoveTo. Why: DevForum TD builders warn that many Humanoids are expensive and MoveTo drifts off course on paths with many turns.
3. Keep the authoritative enemy state on the server as plain data (id, health, distance along path, speed) and render the models on clients. Why: the server only needs numbers to resolve targeting and damage, while hundreds of animated models replicated from the server is where TD lag comes from.
4. Validate every placement on the server: owned unit, enough match cash, inside a placement zone, not on the path, not overlapping another unit, under the unit cap. Why: placement is the one input players send, so it is where exploits enter.
5. Snap placement to a grid or slots and show a green or red ghost preview on the client before confirming. Why: instant validity feedback makes placement feel good on a phone, where precise dragging is hard.
6. Offer the four standard targeting modes per unit: First, Last, Strongest, Weakest. Why: targeting choice is cheap to build and gives experienced players the micro-decisions they expect from the genre.
7. Define waves as data tables (enemy type, count, spawn gap, modifiers) and put a boss on the final wave of each stage, as Anime Vanguards does with mostly 15-wave stages ending in a boss with special mechanics. Why: data waves can be tuned without code changes, and boss waves give each stage a climax.
8. Design paths with curves, loops and chokepoints instead of straight lines. Why: on a straight path the best placement is obvious, while loops let one well-placed unit hit enemies twice and create real decisions.
9. Introduce one new enemy trait at a time (fast, armoured, flying, healing, stealth) and give the player a unit that counters it before or as it appears. Why: a trait the roster cannot answer reads as unfair, while a matched counter teaches the system.
10. Give the base a few lives rather than instant loss, as Anime Vanguards uses 3 stocks per stage. Why: one leaked enemy ending a 20-minute match feels cruel, while a small buffer keeps tension without heartbreak.
11. Let players vote on difficulty and auto-skip waves in the lobby or match, and add a speed-up option. Why: veteran players replay easy maps to farm, and making them wait through slow early waves kills sessions.
12. Make units distinct individuals with rarity, upgrade levels and rerollable traits or passives, not just stackable counts. Why: per-unit variation (traits, shiny versions) creates the long chase and the trading value that keep TD economies alive.
13. If units come from summons or crates, show the odds of every rarity before purchase, roll on the server, honour PolicyService's ArePaidRandomItemsRestricted, and add pity for the top tier. Why: paid random items must disclose odds under Roblox policy, and TD summon banners are exactly that; see [[Paid Random Items Compliance]].
14. Give free players a guaranteed path to good units (stage-clear crates, event currency shops, raid shops). Why: Toilet Tower Defense awards mode crates on clears and a free crate for fast speed runs, which keeps non-payers playing and supplying the trade market.
15. If you add trading, add a marketplace tax (Toilet Tower Defense takes 5% of market sales) and show how many copies of each unit exist. Why: the tax is a currency sink, and visible scarcity sets prices players trust.
16. Monetize where players hit walls without selling raw match power: inventory storage, extra market slots, luck boosts, starter packs, VIP perks and limited event crates. Why: these are the friction points top TD games sell into, and match outcomes stay earned.
17. Add mode variety after launch in this order: harder difficulty, endless or infinite waves, raids with their own shop, timed events, then PvP. Why: each mode reuses the same units, so content grows without new unit art.
18. Keep a solo match finishable in roughly 10-20 minutes (rule of thumb) and log stage clear rates. Why: TD sessions are long already; a stage nobody clears is invisible content and shows up as a cliff in the clear-rate funnel.

## Checklist
- [ ] Enemies move by distance along waypoints, with no Humanoids on the server.
- [ ] Server validates zone, path overlap, cash and unit cap for every placement.
- [ ] Waves live in data tables and every stage ends in a boss.
- [ ] Each new enemy trait has an available counter unit.
- [ ] Summon odds are shown, rolled on the server and policy-checked.
- [ ] Free players have a guaranteed unit source.
- [ ] Speed-up or auto-skip exists.
- [ ] Clear rate per stage is logged.

## Examples
Enemy position from distance, computed once per tick on the server:

```lua
--!strict
type Enemy = { id: number, hp: number, speed: number, dist: number }

local nodes: { Vector3 } = {} -- filled from workspace.Path in order
local segLen: { number } = {}
for i = 1, #nodes - 1 do segLen[i] = (nodes[i + 1] - nodes[i]).Magnitude end

local function positionAt(dist: number): (Vector3?, boolean)
	for i, len in segLen do
		if dist <= len then
			return nodes[i]:Lerp(nodes[i + 1], dist / len), false
		end
		dist -= len
	end
	return nil, true -- reached the base
end

local function step(enemies: { Enemy }, dt: number)
	for _, e in enemies do
		e.dist += e.speed * dt -- clients render from id + dist
	end
end
```

| Wave block | Content | Purpose |
| --- | --- | --- |
| 1-3 | Basic enemies only | Teach placement |
| 4-7 | Add fast enemies | Teach targeting "First" |
| 8-12 | Armoured mixed in | Push upgrades |
| 13-14 | Flood of mixed types | Test the whole setup |
| 15 | Boss with one special mechanic | Climax and rewards |

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Paid Random Items Compliance]]
- [[Pity And Bad Luck Protection]]
- [[Trading Systems]]
- [[Server-Authoritative Remotes]]
- [[Network And Remote Traffic]]

## Sources
- https://devforum.roblox.com/t/an-in-depth-guide-to-a-tower-defense-game-part-1/3019857 — waypoint path, replies against Humanoids and MoveTo drift, client-rendered enemies.
- https://www.creation.dev/learn/how-to-make-tower-defense-roblox — match and meta loops, curved paths, data waves, boss waves, server-validated placement, targeting modes.
- https://wiki.vanguards.gg/Anime_Vanguards — node paths, 15-wave stages with bosses, 3 stocks, per-unit traits and shiny rate.
- https://playsurge.gg/breakdowns/toilet-tower-defense — match flow, crate odds on screen, 5% market fee, friction-point monetization.
- https://bloxodes.com/wiki/toilet-tower-defense/crates — crate rarity odds, 10-for-9 bulk price, event crates.
- https://toilettowerdefense.com/ — summon, trading and clans as the official feature set.
- https://create.roblox.com/docs/reference/engine/classes/PolicyService — ArePaidRandomItemsRestricted.
