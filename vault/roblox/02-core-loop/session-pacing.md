# Session Pacing And Stopping Points

> Makes you shape each session as bursts and rests and control where players stop, so they leave with something unfinished they want to return to.

## When to use
- Tuning how fast rewards come during a session.
- Adding timers, restocks, events or daily rewards.
- Players leave at the same point in most sessions.

## Rules
1. Alternate intensity: a stretch of active collecting or fighting, then a calm beat of spending, customising or walking to a new area. Why: constant intensity tires players and constant calm bores them.
2. Space early purchases seconds apart and later ones minutes apart. Why: the habit forms on fast rewards and is sustained by bigger ones; see [[Cost Curves And Tuning]].
3. Run overlapping timers of different lengths, such as a 5-minute shop restock, an hourly event and a daily reward. Why: whatever moment the player looks, something is about to happen, which is how Grow a Garden's 5-minute seed restock keeps players checking.
4. Show every timer as a visible countdown in the world or HUD. Why: a visible countdown turns waiting into anticipation.
5. Schedule short world events (weather, invasions, boss spawns) that change the loop's rewards for a few minutes. Why: Be a Lucky Block's 5-minute weather events once per hour raise the chance of a mutation, giving a reason to stay through the next one.
6. Expect sessions near ten minutes for a typical game: GameAnalytics' 2026 report puts the median game session at 9.8 minutes. Why: design one meaningful goal per expected session length so most sessions end with progress.
7. Overlap goals so finishing one reveals progress on another. Why: players stop when a goal completes and nothing else is in view; see [[First Session Goal Ladder]].
8. Offer a positive exit: something to come back for, like a crop finishing, a timed chest or a streak. Why: a player who leaves with a plan returns more reliably than one who leaves bored.
9. Polish the end-of-session moment, such as a summary of what was earned and what is next. Why: the F2P pyramid article recommends an end-of-session screen that shows how the core feeds progression and why to return.
10. Never punish leaving: no decaying progress, no losses while offline. Why: dread of returning ends in quitting, not loyalty.
11. Cap offline or away earnings at a modest amount. Why: a returning player opens with a reward to spend, but uncapped idle income breaks the economy.
12. Use server time (`os.time()` on the server and saved timestamps) for every timer and daily reward, never the client clock. Why: client time can be changed by the player.
13. Make streaks forgiving, for example by keeping the streak if the player misses a single day or by not resetting it to zero. Why: a lost long streak is a common reason to quit for good.
14. Do not use timers or energy that block the core action outright. Why: they convert a willing player into a waiting one; waiting should gate bonus content, not play itself.
15. Never auto-restart countdowns for "limited" offers. Why: Roblox's monetization guidance calls inaccurate or auto-restarting countdowns unfair.

## Checklist
- [ ] A session timeline shows alternating active and calm beats.
- [ ] At least two timers of different lengths are running and visible.
- [ ] Every timer and daily reward uses server time.
- [ ] Nothing is lost while the player is away; away earnings are capped.
- [ ] Finishing any goal leaves another goal visibly in progress.
- [ ] No timer blocks the core action.

## Examples
Overlapping timer stack for a garden-style game:

| Timer | Length | Gives |
| --- | --- | --- |
| Crop growth | Seconds to minutes | Harvest |
| Seed shop restock | Minutes | New things to buy |
| Weather event | Several minutes, roughly hourly | Mutation chance |
| Daily reward | 24 hours | Return reason |

```lua
--!strict
local DAY = 24 * 60 * 60

local function canClaimDaily(lastClaim: number?): boolean
	return os.time() - (lastClaim or 0) >= DAY
end

local function nextStreak(streak: number, lastClaim: number?): number
	local gap = os.time() - (lastClaim or 0)
	if gap < 2 * DAY then return streak + 1 end
	return math.max(1, streak - 1) -- forgiving: lose one step, not the whole streak
end
```

## Related
- [[First Session Goal Ladder]]
- [[Idle Active And AFK Play]]
- [[Secondary And Meta Loops]]
- [[DataStore Save Patterns]]
- [[Update Cadence]]

## Sources
- https://www.gamezebo.com/walkthroughs/grow-a-garden-beginners-guide/ — Grow a Garden's 5-minute seed restock and 5-minute sprinklers.
- https://allthings.how/be-a-lucky-block-how-the-core-loop-luck-and-rebirth-systems-work/ — 5-minute weather events once per hour.
- https://gamedevreports.substack.com/p/gameanalytics-key-roblox-and-roblox — median game session length on Roblox.
- https://gamedeveloper.com/design/the-pyramid-of-free-to-play-game-design — overlapping loops, appointment events, end-of-session screen.
- https://create.roblox.com/docs/production/monetization — no inaccurate or restarting countdowns.
