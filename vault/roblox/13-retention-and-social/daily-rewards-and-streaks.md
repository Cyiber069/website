# Daily Rewards Streaks And Playtime Gifts

> Give players a reason to come back every day and to stay a little longer each session, with server-checked timers that are fair when life or Roblox gets in the way.

## When to use
- Adding a daily login reward, a streak calendar or session playtime gifts.
- Fixing streak bugs, time-zone exploits or lost streaks after outages.
- Tuning what daily and playtime rewards give.

## Rules
1. Decide claim days on the server from UTC dates (`os.date("!*t", os.time())`), never from the client clock. Why: a client clock can be changed to farm rewards, and UTC is the same in every server.
2. Compare calendar days, not a raw 24-hour gap: claimable when today's UTC day number is greater than the last claim day, streak continues when it is exactly one more. Why: gap checks punish a player who claims late one night and early the next morning.
3. Build a 7-day ladder with small rewards on days 1 to 6 and a clearly bigger day 7, then repeat or move to a second week. Why: a visible big reward a few days away is a concrete reason to return tomorrow.
4. Show tomorrow's reward, and the day-7 reward, on the claim screen. Why: knowing what you will get tomorrow is the hook; a hidden reward is no hook at all.
5. Soften missed days instead of wiping the streak: drop back a few days, or allow one free grace day per week. Why: a long streak lost to one missed day often ends the habit entirely.
6. Never reset a streak when the save data failed to load. Why: a DataStore outage is not the player's fault, and losing a 30-day streak to an error drives angry quits; see [[DataStore Save Patterns]].
7. Do not sell streak repair as a pressured pop-up; if you sell streak protection at all, keep it a quiet shop item and keep the free grace day. Why: monetizing a child's fear of losing progress is exactly the kind of pressure [[Fair Offer Design]] rules out.
8. Open the daily reward window on join only when a reward is claimable, make it one tap to claim, and let players close it instantly. Why: a forced pop-up on every join is friction, while an unclaimed reward badge on a HUD button keeps it visible.
9. Make the player tap to claim rather than granting silently. Why: the tap, sound and burst of rewards are the feedback that makes the habit feel good; see [[Feedback And Juice]].
10. Give daily rewards that matter to the current loop: soft currency scaled to progress, short boosts, eggs or keys, and an occasional cosmetic. Why: a flat 100 coins is meaningless by day 30 in a game with exponential costs.
11. Add playtime gifts that unlock at rising session times, as a rule of thumb about 1, 3, 5, 10, 15, 20 and 30 minutes, with the next timer always visible. Why: there is always a gift a few minutes away, which carries short sessions past the 10-minute mark that Creator Rewards counts.
12. Reset playtime gift progress each session, as Roblox's Engagement Rewards package does, and tell the player so. Why: per-session gifts reward staying now, and clarity avoids "I lost my gift" complaints.
13. Count playtime on the server from join time, not from a client timer. Why: client timers can be sped up by exploits.
14. Give time-limited boosts as some rewards (for example 15 minutes of 2x), so claiming them encourages playing right away. Why: a boost used immediately turns a login into a session.
15. Consider Roblox's Engagement Rewards feature package for a quick daily and playtime system, replacing its claim handler with your own server grant. Why: it already handles the UI and streak timing, and its handler must return whether your grant succeeded.
16. Test with short timers in Studio and long timers in production, writing durations as products such as `2 * 60 * 60`. Why: Roblox's package guidance recommends this, and readable durations prevent off-by-60 mistakes.

## Checklist
- [ ] Claim eligibility uses UTC calendar days on the server.
- [ ] Missed days soften the streak instead of wiping it.
- [ ] A failed data load never resets a streak.
- [ ] Tomorrow's reward is visible.
- [ ] Playtime gift timers run on the server and the next one is always shown.
- [ ] Rewards scale with progress so late-game players still care.
- [ ] No pressured streak-repair purchase exists.

## Examples
```lua
--!strict
local DAY = 24 * 60 * 60

local function utcDay(t: number): number
	return t // DAY -- days since the Unix epoch, in UTC
end

-- profile.LastClaimDay and profile.Streak live in saved data
local function tryClaim(profile: {LastClaimDay: number, Streak: number}): (boolean, number)
	local today = utcDay(os.time())
	if today <= profile.LastClaimDay then
		return false, profile.Streak -- already claimed today
	end
	local missed = today - profile.LastClaimDay - 1
	if missed <= 0 then
		profile.Streak += 1
	else
		profile.Streak = math.max(1, profile.Streak - 3 * missed) -- soft reset, not a wipe
	end
	profile.LastClaimDay = today
	return true, profile.Streak
end
```

| Day | Reward (pet simulator example) |
| --- | --- |
| 1 | 10 minutes of production in coins |
| 2 | 1 basic egg |
| 3 | 15-minute 2x coins boost |
| 4 | 20 minutes of production in coins |
| 5 | 1 rare egg key |
| 6 | 30-minute 2x luck boost |
| 7 | Exclusive weekly cosmetic or a large gem bundle |

## Related
- [[Experience Notifications And Returning Players]]
- [[Session Pacing And Stopping Points]]
- [[Creator Rewards Subscriptions And Ads]]
- [[DataStore Save Patterns]]
- [[Retention Principles For Roblox Games]]

## Sources
- https://create.roblox.com/docs/resources/feature-packages/engagement-rewards — time and daily reward types, per-session playtime reset, streak timing options, testing advice
- https://create.roblox.com/docs/creator-rewards — the 10-minute session threshold for Daily Engagement Rewards
- https://create.roblox.com/docs/production/analytics/retention — D1 and D7 levers including progression with short and long goals
