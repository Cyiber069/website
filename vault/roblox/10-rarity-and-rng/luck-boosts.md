# Luck Boosts Potions And Server Events

> Make luck a single, capped, disclosed modifier on the server, and use server-wide luck events as rare celebrations rather than the normal state of the game.

## When to use
- Adding luck potions, luck game passes, luck pets or friend luck.
- Running a server luck event, weekend boost or admin event.
- Explaining what "2x luck" actually does to players and to the odds display.

## Rules
1. Define luck as one number per player per roll (1 means base odds) computed by the shared multiplier function. Why: luck from potions, passes, pets and events must stack in one known way; see [[Multipliers And Stacking]].
2. Apply luck only to entries above a chosen rarity threshold, by multiplying their weights (or dividing their "1 in N"), then renormalise. Why: boosting every entry equally changes nothing, and boosting commons defeats the point.
3. Write down what "2x luck" means in your game, for example "rare and above are twice as likely", and use that sentence in the UI. Why: players and policy both need a plain, numeric explanation.
4. Clamp boosted chances so no entry exceeds 100% and lower tiers never go negative. Why: a broken probability makes outputs impossible or guaranteed and misstates the odds shown.
5. Cap total luck per roll (rule of thumb: a cap you have run through the pacing and faucet sheets). Why: uncapped luck stacks flood rare items and crash trade values.
6. Make timed luck potions count down on the server in real time and stack by adding duration, not strength. Why: duration stacking prevents hoarded potions from creating extreme multipliers.
7. Show active luck sources and their end times in a small HUD badge. Why: players want to see the boost working, and it reminds them to roll while it lasts.
8. For luck sold for Robux, explain the numeric effect before purchase and update displayed odds while it is active. Why: Roblox treats luck boosts as probability modifiers covered by paid random item rules.
9. Check `ArePaidRandomItemsRestricted` before selling luck for Robux and offer restricted players a free or fixed alternative. Why: luck purchases count as paid random items, and restricted players must not buy them.
10. Use a rhythm of small built-in boosts, for example every Nth roll being a bonus roll with extra luck. Why: rolling games commonly use bonus rolls like this to give a steady small excitement without devaluing items.
11. Run server-wide luck events on a known schedule (for example weekend x2) announced in-game in advance. Why: planned events bring players back at predictable times without training them to wait for surprises.
12. Broadcast global luck events to all servers with MessagingService, keeping each message under 1 KiB, and store the event end time so new servers pick it up. Why: a server that starts after the message was sent never receives it, so it needs the end time from a data store.
13. Treat surprise admin events as rare marketing beats, not a weekly feature. Why: big admin events spike player counts but make the normal grind feel pointless afterwards and players leave when they end.
14. Budget every luck event in the faucet sheet as extra rare items created. Why: a weekend of double luck can double rare supply and halve trade values; see [[Faucets Sinks And Trading Inflation]].
15. Log luck at roll time with each rare result. Why: you can then confirm that luck changed real drop rates as intended and catch stacking bugs.

## Checklist
- [ ] Luck is one capped number from the shared multiplier function.
- [ ] Luck only affects entries above a stated threshold, and chances are clamped.
- [ ] The UI explains luck in one numeric sentence and shows active sources with timers.
- [ ] Robux luck explains its effect before purchase and respects PolicyService.
- [ ] Global events use MessagingService plus a stored end time.
- [ ] Events are scheduled and budgeted in the faucet sheet.
- [ ] Rare results are logged with the luck value used.

## Examples
```lua
--!strict
export type Entry = { id: string, weight: number, rare: boolean }

-- Multiply rare weights by luck, leave the rest, and return a new table to roll from.
local function applyLuck(entries: { Entry }, luck: number): { Entry }
	luck = math.clamp(luck, 1, 10) -- shortcut: global cap 10, tune with faucet sheet
	local out: { Entry } = {}
	for _, e in entries do
		table.insert(out, { id = e.id, weight = if e.rare then e.weight * luck else e.weight, rare = e.rare })
	end
	return out
end

return applyLuck
```

Effect of 2x luck on a table with weights 900 / 90 / 10:

| Entry | Base chance | With 2x luck on rare entries |
| --- | --- | --- |
| Common (900) | 90.0% | 900 / 1100 = 81.8% |
| Rare (90) | 9.0% | 180 / 1100 = 16.4% |
| Legendary (10) | 1.0% | 20 / 1100 = 1.8% |

Note the legendary is not exactly doubled after renormalising; say "about 2x" or show the real percentages.

## Related
- [[Multipliers And Stacking]]
- [[Weighted Drop Tables On The Server]]
- [[Showing Odds To Players]]
- [[Update Cadence]]
- [[Faucets Sinks And Trading Inflation]]

## Sources
- https://devforum.roblox.com/t/how-to-make-a-luck-boost-system-explained/4676038 — luck dividing "1 in N" chances, iterating from rarest, fallback when nothing hits.
- https://create.roblox.com/docs/production/monetization/paid-random-items — luck boosts as probability modifiers; numeric explanation and live odds updates.
- https://create.roblox.com/docs/cloud/guides/usage-messaging — MessagingService 1 KiB message size and per-server send limits.
- https://beebom.com/admin-abuse-might-save-dying-roblox-games-but-hurts-them-in-the-long-run — admin events spike players but hurt the normal grind.
