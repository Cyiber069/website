# Rarity Tiers And Colours

> Define a small, consistent ladder of rarity tiers with fixed colours, names and odds so every player reads an item's value at a glance.

## When to use
- Starting any game with pets, units, brainrots, seeds, auras, weapons or lucky blocks.
- Adding a new top tier (Secret, Divine, Mythic) to a live game.
- Designing item cards, hatch reveals and inventory sorting.

## Rules
1. Start with five to seven tiers, for example Common, Uncommon, Rare, Epic, Legendary, Mythic and Secret. Why: fewer tiers make rarity meaningless, more tiers blur together on a small card.
2. Use the widely shared colour convention: Common grey or white, Uncommon green, Rare blue, Epic purple, Legendary gold or orange, Mythic red or pink, and an animated gradient for the top tier (rule of thumb). Why: players arrive already trained by other games to read these colours.
3. Never rely on colour alone: show the tier name in text and add a shape cue such as a frame, stars or glow strength. Why: colour-blind players and small phone screens both need a second signal.
4. Keep one tier config module (name, colour, display order, base weight) used by drop tables, UI and analytics. Why: a tier defined in three places will drift.
5. Space tier odds so each step is several times rarer than the one below (rule of thumb: 3x to 10x per tier). Why: steps that are too close make a higher tier feel like a coin flip, not an event.
6. Reserve the top one or two tiers for odds of 1 in 1,000 or rarer in games built around rolling (rule of thumb). Why: chase items need to be rare enough that seeing one in a server is news.
7. Make every tier useful: give lower tiers a job such as fusing, crafting, selling or filling slots. Why: a hatch that is pure waste most of the time feels bad and starves the item sinks.
8. Scale the reveal with the tier: quick pop for Common, longer build-up, sound and screen effect for Legendary and above. Why: the reveal is where rarity becomes emotion; see [[Feedback And Juice]].
9. Announce top-tier pulls to the server and, for the rarest tiers, to all servers. Why: public announcements prove the item exists and pull other players into rolling.
10. Show "1 in N" for rare items alongside the percentage. Why: "1 in 50,000" is easier to feel than "0.002%", and rolling-game players expect it.
11. Sort inventories by tier first, then by power or value. Why: players look for their best items first.
12. Add a new top tier only with a new source (new egg, new world, event) rather than inserting it into old tables. Why: changing old tables silently changes odds players paid for and devalues existing items.
13. Keep power gaps between tiers consistent and documented, for example each tier doing a fixed multiple of the previous (rule of thumb: 1.5x to 3x). Why: a consistent ladder keeps pacing tables predictable.
14. Separate rarity (how hard to get) from value (how good it is) in data, even if they usually match. Why: event items and variants can be rare but weak, or common but useful, and code that confuses the two breaks balance.
15. Give each tier a stable internal ID that never changes, and change only the display name. Why: renaming a tier must not break saves, analytics or trade records.

## Checklist
- [ ] One tier config module drives drops, UI and analytics.
- [ ] Each tier has a colour, a text name and a non-colour cue.
- [ ] Tier odds step down by several times per tier.
- [ ] Every tier has a use.
- [ ] Reveal intensity scales with tier.
- [ ] Rare items show "1 in N" and percentage.
- [ ] Tier IDs are stable and separate from display names.

## Examples
| Tier | Colour (rule of thumb) | Example odds in a basic egg | Reveal |
| --- | --- | --- | --- |
| Common | Grey | 60% | instant pop |
| Uncommon | Green | 25% | pop + chime |
| Rare | Blue | 10% | short glow |
| Epic | Purple | 4% | glow + shake |
| Legendary | Gold | 0.9% | build-up + sound |
| Mythic | Red | 0.1% (1 in 1,000) | full-screen + server message |

```lua
--!strict
export type Tier = { id: string, name: string, color: Color3, order: number }

local Tiers: { Tier } = {
	{ id = "common", name = "Common", color = Color3.fromRGB(170, 170, 170), order = 1 },
	{ id = "uncommon", name = "Uncommon", color = Color3.fromRGB(85, 200, 85), order = 2 },
	{ id = "rare", name = "Rare", color = Color3.fromRGB(70, 140, 255), order = 3 },
	{ id = "epic", name = "Epic", color = Color3.fromRGB(170, 85, 255), order = 4 },
	{ id = "legendary", name = "Legendary", color = Color3.fromRGB(255, 180, 40), order = 5 },
	{ id = "mythic", name = "Mythic", color = Color3.fromRGB(255, 60, 80), order = 6 },
}

return Tiers
```

## Related
- [[Weighted Drop Tables On The Server]]
- [[Eggs Hatching And Lucky Blocks]]
- [[Showing Odds To Players]]
- [[Feedback And Juice]]
- [[11 Characters VFX and Assets]]

## Sources
- https://devforum.roblox.com/t/a-guide-on-rarities/3002622 — tiers as weights in a loot table and converting weights to percentages.
- https://create.roblox.com/docs/production/monetization/paid-random-items — showing every outcome and its odds; changing paid odds must stay disclosed.
