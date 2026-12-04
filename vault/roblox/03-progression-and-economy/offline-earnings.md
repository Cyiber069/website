# Offline Earnings And Idle Income

> Pay players for time away in a way that brings them back, cannot be faked with clocks or crashes, and never beats playing.

## When to use
- Adding "while you were away" income to a tycoon, simulator or base-building game.
- Designing income that keeps ticking for plots, pets or brainrots while the player is offline.
- Selling or rewarding an offline-earnings upgrade.

## Rules
1. Record the last-online time on the server with `os.time()` and save it in the profile on every autosave and on leave. Why: if the server crashes before the leave save, the autosave timestamp still exists.
2. Compute offline time on the server at load as `os.time() - lastOnline` and never accept a time or duration from the client. Why: client clocks are player-controlled and differ between devices.
3. Clamp offline time between 0 and a cap. Why: without a floor a clock skew can give negative income, and without a cap a player returning after a year gets an absurd sum.
4. Set the cap to bring players back daily, for example several hours to one day (rule of thumb); Egg, Inc. used a 2-hour base limit. Why: a short cap rewards checking in, while a long one makes daily play pointless.
5. Pay offline at a fraction of the active rate (rule of thumb: 10% to 50%). Why: if idling pays as much as playing, there is no reason to play.
6. Base the offline rate on the income state at the moment the player left, without timed potions that would have expired. Why: a potion with 2 minutes left must not pay x2 for eight hours.
7. Grant offline earnings once per session through a "Welcome back" panel with one Claim button. Why: a visible claim turns the reward into a moment, and once-per-session prevents double claims on rejoin.
8. Save the claimed amount and the new last-online time together in one profile write. Why: claiming then crashing before save must not let the player claim the same window again.
9. Treat any offline time under about 60 seconds as zero (rule of thumb). Why: quick server hops are not real absence, and the floor also absorbs small clock differences between servers.
10. Sell upgrades that raise the cap or the offline rate rather than selling the offline reward itself (rule of thumb). Why: an upgrade is a clear, fixed-value purchase; see [[Fair Offer Design]].
11. If you offer "double your offline reward" for Robux or a rewarded action, show the exact doubled amount before purchase. Why: the player must know exactly what they buy; never make it random.
12. Do not let offline earnings run while the session lock shows the player active on another server. Why: two servers counting the same hours is a duplication path; see [[DataStore Save Patterns]].
13. For games where plots keep earning cash that sits on a collector, cap the stored amount per collector. Why: a full collector is a reason to come back and keeps a stealable or collectable pile from growing without limit.
14. Show the cap in the welcome panel ("Max 8h stored, upgrade to 12h"). Why: the cap only motivates if players know it exists.
15. Add offline income to the faucet sheet at the cap for each player type. Why: offline income is a faucet and can dominate a casual player's earnings; see [[Faucets Sinks And Trading Inflation]].

## Checklist
- [ ] The last-online time is saved on autosave and on leave, from server `os.time()`.
- [ ] Offline time is clamped to a floor of 0 and a written cap.
- [ ] The offline rate is a fraction of the active rate and ignores expiring potions.
- [ ] Claiming and saving the new timestamp happen in one write.
- [ ] Short absences under about a minute pay nothing.
- [ ] Any paid doubling shows the exact amount first.
- [ ] Offline income appears in the faucet sheet.

## Examples
```lua
--!strict
local MIN_SECONDS = 60
local CAP_SECONDS = 8 * 3600 -- shortcut: one global cap, upgrade to a per-player cap when selling cap upgrades
local OFFLINE_RATE = 0.25

local function offlineReward(lastOnline: number?, incomePerSecond: number): number
	if not lastOnline then
		return 0
	end
	local away = math.clamp(os.time() - lastOnline, 0, CAP_SECONDS)
	if away < MIN_SECONDS then
		return 0
	end
	return math.floor(away * incomePerSecond * OFFLINE_RATE)
end

return offlineReward
```

## Related
- [[Soft And Hard Currencies]]
- [[Multipliers And Stacking]]
- [[DataStore Save Patterns]]
- [[Session Pacing And Stopping Points]]
- [[13 Retention and Social]]

## Sources
- https://devforum.roblox.com/t/how-do-steal-a-games-calculate-offline-cash/3854950 — save time on leave, compute on rejoin, clamp to a cap, reduced offline rate.
- https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii — Egg, Inc. 2-hour offline limit and how offline limits interact with prestige.
