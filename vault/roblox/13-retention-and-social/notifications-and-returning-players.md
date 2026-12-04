# Experience Notifications And Returning Players

> Bring players back with opt-in notifications about things that really happened in their game, and welcome returning players so the second visit is as good as the first.

## When to use
- Adding experience notifications or an opt-in prompt.
- Designing offline progress, timers that finish while away, or a welcome-back flow.
- Planning update announcements for players who have drifted away.

## Rules
1. Send experience notifications only about real, personal moments in the player's game (crop ready, egg hatched, energy refilled, a friend beat your score), never generic promotion. Why: Roblox's guidance says personalised, specific notifications work and purely promotional ones are discouraged.
2. Ask for opt-in with `ExperienceNotificationService:PromptOptIn()` right after the player starts something that finishes later, and check `CanPromptOptInAsync()` in `pcall` first. Why: the ask makes sense when the player wants to know when the timer ends, and the check avoids calling a prompt that will not show.
3. Expect the opt-in prompt to be unavailable for players under 13, for players who already opted in, and for 30 days after a player has seen it. Why: those are the platform limits, so plan one well-timed ask rather than repeated ones.
4. Never require notification opt-in for any gameplay or reward. Why: Roblox's rules forbid making gameplay depend on enabling notifications.
5. Plan for at most one notification per player per day from your game, and pick the most valuable moment. Why: Roblox delivers at most one per user per day per experience, and spam controls reduce reach for games whose notifications are ignored.
6. Write notification strings in Creator Dashboard under Engagement, Notifications, under 99 characters, with parameters such as `{petName}`, and always include a clear next step. Why: strings are capped at 99 characters, and a message with an action earns clicks.
7. Send notifications from server code with type `"MOMENT"` and pass launch data (up to 200 bytes) that drops the player into the relevant spot. Why: landing next to the finished crop or hatched egg makes the return feel rewarding at once.
8. Never use false urgency, disguised ads or bait-and-switch rewards in notifications. Why: Roblox names these as prohibited tactics, and they are aimed at children.
9. A/B test notification text by creating a new string rather than editing the old one, and judge by click-through and turn-off rates. Why: editing creates a new analytics row, and turn-offs show when a message annoys people.
10. Give every timer-based game offline progress or timers that keep running while the player is away, computed on the server from saved timestamps and capped. Why: coming back to a finished harvest or a full collector is the strongest returning-player hook, and the cap keeps the economy sane.
11. Show a short "while you were away" summary on join with what was earned and one suggested next goal. Why: it restores context quickly, so the player knows what to do instead of drifting off.
12. Give a welcome-back gift to players who have been away a long time, as a rule of thumb seven days or more, scaled to their progress. Why: a returning player is fragile, and a boost into the current content reduces the urge to quit again.
13. Put a "What's new" panel on join after each update, listing new content with a button that goes there. Why: players who come back for an update need to find it in seconds.
14. Never punish absence with decaying items, lost pets or wiped bases. Why: returning to a loss is a reason not to return at all.
15. Use update announcements on the experience page (60 characters, at most one every three days) for real updates only. Why: Roblox sends them to opted-in players, and specific, infrequent announcements keep them worth reading.
16. Remember that a player gone 60 days who comes back and plays your game first for 10 minutes can earn you an Audience Expansion Reward. Why: a strong returning-player flow pays directly under Creator Rewards, not only through retention.

## Checklist
- [ ] Notifications describe real, personal events and include a next step.
- [ ] The opt-in prompt follows a timer start and is checked with `CanPromptOptInAsync`.
- [ ] No reward or feature requires notification opt-in.
- [ ] Notification launch data lands the player at the relevant place.
- [ ] Offline progress is server-computed and capped.
- [ ] Returning players see a summary, and long absences get a welcome-back gift.
- [ ] Nothing decays or is lost while the player is away.

## Examples
```lua
--!strict
-- Client: ask after the player plants a crop that takes 30 minutes
local ExperienceNotificationService = game:GetService("ExperienceNotificationService")

local function askForOptIn()
	local ok, canPrompt = pcall(function()
		return ExperienceNotificationService:CanPromptOptInAsync()
	end)
	if ok and canPrompt then
		ExperienceNotificationService:PromptOptIn()
	end
end
```

| Trigger | String (under 99 characters) | Launch data |
| --- | --- | --- |
| Crop finished | "Your {cropName} is ready to harvest in {experienceName}!" | `garden` |
| Egg hatched | "Your {eggName} hatched. Come see what you got!" | `hatchery` |
| Friend passed you | "{friendName} just passed your best wave. Take it back?" | `lobby` |

## Related
- [[Daily Rewards Streaks And Playtime Gifts]]
- [[Live Events And Limited-Time Content]]
- [[Update Cadence]]
- [[Session Pacing And Stopping Points]]
- [[Retention Benchmarks For D1 D7 And D30]]

## Sources
- https://create.roblox.com/docs/production/promotion/experience-notifications — opt-in rules, daily limit, string limits, launch data, prohibited tactics, analytics
- https://create.roblox.com/docs/production/promotion/experience-events — update announcement limits
- https://create.roblox.com/docs/creator-rewards — lapsed and reactivated user definitions, Audience Expansion Rewards
