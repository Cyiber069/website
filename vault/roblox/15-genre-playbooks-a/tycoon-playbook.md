# Tycoon Genre Playbook

> Makes you build a tycoon where every purchase visibly grows the base, income stays server-safe and cheap, and the loop does not turn into waiting.

## When to use
- Building a dropper, factory, shop, restaurant or base-building tycoon.
- Adding income buildings or buy pads to a hybrid game.
- Fixing a tycoon that players call boring after the first base fills.

## Rules
1. Give every player their own plot claimed on join, released on leave, and loaded from save. Why: the plot is the player's identity in the server and the whole game happens on it; see [[Tycoon Plots And Player Bases]].
2. Order the build as a chain of buy pads where buying one reveals the next one or two, starting with the cheapest income item. Why: a visible next pad is the tycoon's built-in quest log, so players never ask what to do.
3. Make the first pad affordable from starting cash and the first income arrive within 10 seconds. Why: the first purchase is the tutorial; see [[First Reward Inside Thirty Seconds]].
4. Calculate income on the server as a per-second sum over owned items, and render droppers, conveyors and falling parts only on the client. Why: server-simulated dropper parts are the most common tycoon lag source as plots fill.
5. Make each purchase build itself visibly (pieces rising, a dust puff, a sound) and make the collector flash on every payout. Why: the base growing in front of the player is the core reward of the genre, and animation costs nothing in balance.
6. Lay out the plot to grow outward from a small starting core, and keep the next pads within a few steps of where the player stands. Why: players spend the whole session moving around their base, so walking distance between pads is part of the pacing.
7. Price pads so the next one costs about 30 to 90 seconds of current income in the early game, stretching to a few minutes near the end of a base (rule of thumb). Why: shorter gaps feel like a checklist, longer ones turn the tycoon into waiting.
8. Fill waiting gaps with active income: a click-to-collect bonus, an obby, mining, deliveries or a minigame worth more than idle income. Why: a DevForum tycoon thread found the storage-fill wait "boring", and repliers suggested quests, mining and deliveries to give players something to do.
9. Add one twist mechanic per tier instead of more of the same dropper: upgraders that must be placed in order, workers, recipes, changing sell prices. Why: these variations are what DevForum developers suggest when a factory tycoon gets repetitive.
10. Give a rebirth when the base is complete, resetting the base for a permanent income multiplier and unlocking a new theme, floor or item set. Why: a finished tycoon with no rebirth ends the game.
11. Pay offline earnings capped at a few hours, and show them in a welcome-back popup. Why: many tycoon players idle, and a cap keeps offline play from beating active play; see [[Offline Earnings And Idle Income]].
12. Sell a 2x cash pass, an auto-collect pass, VIP pads with exclusive income items, and cash packs scaled to the current base. Why: tycoon buyers pay to see the base finish faster, so speed and exclusive decorations fit the genre.
13. Scale cash packs to the player's current income (for example "10 minutes of income") instead of fixed amounts. Why: a fixed cash pack is worthless late game and game-breaking early.
14. Keep neighbouring plots visible and allow light interaction (visiting, liking, a leaderboard of base value). Why: seeing a bigger base next door is the strongest goal-setting tool a tycoon has.
15. Save the list of owned item IDs, not the parts, and rebuild the base from config on load. Why: saving instances is fragile and huge, while an ID list rebuilds the same base every time.
16. Stream or simplify far plots and keep each plot under a fixed part budget. Why: eight full plots can exceed what low-end phones can render; see [[Part Count And Performance Budgets]].
17. Avoid letting a pass skip the whole base. Why: if money buys the end state, buyers finish in minutes and churn, and non-buyers feel the game is pay-to-win.

## Checklist
- [ ] Plot claim, release and reload work with several players joining and leaving.
- [ ] Income is a server-side per-second sum; drop parts are client only.
- [ ] First income arrives within 10 seconds of claiming a plot.
- [ ] Every purchase animates and the next pad is visible.
- [ ] There is an active income source besides waiting.
- [ ] Rebirth exists with a written keep list.
- [ ] Saves store item IDs only.
- [ ] Offline earnings are capped and shown.

## Examples
Pad pricing sketch for the first base (rule of thumb):

| Pad | Cost | Income added / s | Seconds of income to afford |
| --- | --- | --- | --- |
| Dropper 1 | 0 (free) | 2 | - |
| Dropper 2 | 60 | 4 | 30 |
| Upgrader | 250 | +50% | 42 |
| Dropper 3 | 600 | 12 | 60 |
| Wall + door | 900 | 0 | 50 |

Saving owned items as IDs:

```lua
--!strict
type Profile = { Cash: number, Owned: { [string]: boolean }, Rebirths: number }

local function buyPad(profile: Profile, padId: string, prices: { [string]: number }, requires: { [string]: string? }): boolean
	local price = prices[padId]
	if price == nil or profile.Owned[padId] then
		return false
	end
	local prerequisite = requires[padId]
	if prerequisite and not profile.Owned[prerequisite] then
		return false
	end
	if profile.Cash < price then
		return false
	end
	profile.Cash -= price
	profile.Owned[padId] = true
	return true
end
```

## Related
- [[Tycoon Plots And Player Bases]]
- [[Core Loop Archetypes On Roblox]]
- [[Offline Earnings And Idle Income]]
- [[Idle Active And AFK Play]]
- [[Rebirth And Prestige Systems]]
- [[Steal And Carry Genre Playbook]]

## Sources
- https://devforum.roblox.com/t/making-a-tycoon-ish-game-a-lot-less-repetitive-and-boring/2043849 — boring storage-fill waits and suggested fixes: quests, workers, dynamic prices, upgrader order, mining
- https://create.roblox.com/docs/production/monetization/developer-products — repeatable purchases such as cash packs
- https://create.roblox.com/docs/production/monetization/passes — permanent passes such as 2x cash
