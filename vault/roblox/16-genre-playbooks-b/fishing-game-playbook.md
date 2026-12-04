# Fishing Game Playbook

> Makes you build a Fisch-style fishing game whose cast-bite-reel moment is satisfying a thousand times, whose fish pool rewards exploring places, times and weather, and whose economy runs on rods, bestiary and mutations.

## When to use
- Building a fishing game or a fishing mode inside another game.
- Designing a skill minigame that repeats every few seconds.
- Tuning rarity, luck, weather and location tables for a collection game.

## Rules
1. Split one catch into four beats: cast (hold and release), wait with an optional tap prompt that shortens the wait (Fisch's "shake" button), a short reel minigame, then the catch card. Why: each beat gives the player something to do, and the tap prompt turns dead waiting into light action.
2. Make the reel minigame a one-button bar: holding moves the player's bar one way, releasing lets it slide back, a fish icon wanders, and a progress meter fills while the fish is inside the bar and drains while it is outside. Why: Fisch's version works with one finger on a phone and needs skill without a tutorial longer than a few cards.
3. Give a bonus for a perfect reel (fish never left the bar), as Fisch pays extra currency and XP for a perfect catch. Why: a perfect bonus gives skilled players a goal inside every single catch.
4. Drive the minigame from rod and fish stats: rod Control sets the bar size, fish Resilience and rarity set how often and how far the fish moves, and the fish can escape when progress empties. Why: Fisch's stat system means a better rod is felt in the hands, not just seen in a number, which is what makes rod upgrades exciting.
5. Give rods a handful of stats with clear jobs: lure speed (shorter wait), luck (rarer fish), control (bigger bar), resilience (calmer fish) and a max weight that blocks fish heavier than the rod can land. Why: Fisch's max-weight rule creates hard gates that a rod purchase opens, so the rod ladder is the progression spine.
6. Make lure speed reduce wait time proportionally with a cap (Fisch uses base time × (1 − lure speed / 100), capped at 100%). Why: a capped linear formula is easy to balance and to explain on the rod card.
7. Roll every catch on the server from a weighted table filtered by the player's location, time of day, weather and season, then by rarity with luck added on top. Why: Fisch fish only bite in their own zone and many need specific conditions, which turns the map and clock into the collection's puzzle.
8. Show a bestiary per location listing each fish's rarity, preferred bait, weather, season and time, and mark new species and new weight records on the catch card. Why: Fisch's bestiary is the long-term goal; telling players the conditions converts curiosity into planned trips.
9. Roll weight and a chance of mutation separately from species, and make mutations multiply sell value. Why: two independent rolls mean even a common fish can be a jackpot, which keeps every cast hopeful; see [[Mutations And Variants]].
10. Add a sink that rerolls value at a cost, such as Fisch's appraiser that can change weight or mutation for a currency fee, and say clearly that it can make the fish worse. Why: appraisal is a currency sink that adds a gamble without Robux, and honest warning avoids feeling cheated.
11. Put islands behind travel (boats, unlockable docks) with their own fish, rods and merchant, and a cheap boat early. Why: each island is a new collection page and a reason to explore.
12. Let players change server conditions with single-use items bought with soft currency, like Fisch's totems that switch day and night or summon rain, wind or fog. Why: totems turn a waited condition into a planned one, and everyone on the server benefits, which is a social moment.
13. Run server-wide luck events, natural (rare weather such as Fisch's Aurora or Rainbow) and paid (Fisch sells 2x server luck for 15 minutes, stackable to 8x). Why: a server boost bought by one player benefits everyone, gets thanked in chat, and is the genre's best-performing product; see [[Luck Boosts Potions And Server Events]].
14. Let players favourite fish so "sell all" skips them, and sell convenience passes like sell-anywhere or spawn-boat-anywhere. Why: Fisch sells exactly these frictions (walking to a merchant, sailing back), and favouriting prevents the most painful mistake in the genre.
15. Use bait as a consumable that shifts stats and preferred-fish luck, at a small cost to another stat. Why: Fisch's bait trades resilience for luck or lure speed, which gives every session a small loadout decision.
16. Keep rod luck from affecting weight or mutation chance, and document what each boost touches. Why: Fisch's wiki spells out which rolls luck affects; when boosts stack invisibly, players cannot tell what they bought.
17. Add rare boss fish or world events at set locations and times that the whole server chases. Why: a server-wide chase is the genre's social beat, since fishing itself is solitary.

## Checklist
- [ ] Cast, tap prompt, reel and catch card each feel good on a phone.
- [ ] The reel bar size comes from rod control; fish movement comes from fish stats.
- [ ] Every catch is rolled on the server from location, time, weather, season and luck.
- [ ] The bestiary shows conditions for each fish.
- [ ] Weight and mutation are separate rolls.
- [ ] Rods have a max weight that gates heavy fish.
- [ ] Favourited fish are protected from "sell all".
- [ ] Every paid boost states what it affects and for how long.

## Examples
Reel minigame step (client renders, server confirms the result with timing checks):

```lua
--!strict
type Reel = { bar: number, barSize: number, fish: number, progress: number }

local function stepReel(r: Reel, holding: boolean, dt: number)
	r.bar = math.clamp(r.bar + (if holding then 1.2 else -1.2) * dt, 0, 1 - r.barSize)
	local inside = r.fish >= r.bar and r.fish <= r.bar + r.barSize
	r.progress = math.clamp(r.progress + (if inside then 0.35 else -0.25) * dt, 0, 1)
end
-- Bar size: 30% at 0 control, +1% per 0.01 control (Fisch-style), max 100%.
local function barSize(control: number): number
	return math.clamp(0.3 + control, 0.05, 1)
end
```

| Rod tier | Lure speed | Luck | Control | Max weight | Gate it opens |
| --- | --- | --- | --- | --- | --- |
| Starter | Low | Low | 0 | Small | First island fish |
| Early | Medium | Low | +0.05 | Medium | Second island |
| Mid | Medium | Medium | +0.15 | Large | Deep-water fish |
| Late | High | High | +0.25 | Very large | Boss fish |

## Related
- [[Weighted Drop Tables On The Server]]
- [[Mutations And Variants]]
- [[Luck Boosts Potions And Server Events]]
- [[Rarity Tiers And Colours]]
- [[Feedback And Juice]]
- [[Inventory Index And UI Performance]]

## Sources
- https://allthings.how/fisch-roblox-how-to-fish-with-cast-shake-and-reel/ — cast, shake button, reel bar controls, progress line, bestiary messages, selling and favouriting.
- https://www.destructoid.com/fisch-roblox-beginners-guide/ — perfect catch bonus, weight and mutation rolls, events raise mutation chance.
- https://fisch.wiki/wiki/stats/ — lure speed formula and cap, luck tiers, control to bar size, resilience movement rules.
- https://fisch.wiki/wiki/fishing-rods/ — control, resilience and max weight definitions.
- https://fischipedia.org/wiki/Fishing_Rods — rod luck does not affect weight or mutation chance.
- https://beebom.com/fisch-wiki/ — per-location bestiaries showing bait, weather, season and time; appraisal.
- https://rblxguide.com/games/fisch — fish only bite in their zone, many need time, weather or season.
- https://fisch.wiki/wiki/gamepasses/ — Sell Anywhere, Appraise Anywhere, Spawn Boat Anywhere, server luck stacking to 8x, credit packs.
- https://www.thegamer.com/roblox-fisch-money-farming-guide/ — totems changing time and weather, appraiser cost and risk.
