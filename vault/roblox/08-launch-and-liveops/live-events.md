# Seasonal And Limited-Time Events

> Run time-boxed events with real start and end times, announce them through Roblox's event and notification tools, and make them fair to players who cannot attend live.

## When to use
- Planning a holiday, weekend or "admin" event.
- Creating an Experience Event listing or experience notifications.
- Designing limited items, event currency and event badges.

## Rules
1. Give every event a real, stated start and end time and keep it. Why: honest limits are allowed, but notification rules prohibit false time pressure, and players stop trusting fake deadlines.
2. Create an Experience Event in Events & Updates for anything players should plan around. Why: it adds a Join Event and Notify Me button on the game page and sends an inbox notification at start to everyone who RSVPed.
3. Remember the cap of 10 ongoing or upcoming events at once. Why: a crowded list hides the event that matters.
4. Use a unique event thumbnail and an accurate description that names the reward (event badge, limited pet). Why: Roblox lists these as best practices for event engagement.
5. Draft events as private, then switch to public when ready to promote. Why: private events are visible only to you and collaborators.
6. Announce public events early enough to gather RSVPs; trending requires a public event that started within 7 days and has at least 1,000 RSVPs. Why: trending in Charts is free reach.
7. Submit to Off-Platform Featuring at least 7 days before start (7-30 days recommended) and do not edit the event after submitting. Why: Roblox reviews submissions ahead and edits undermine the review.
8. Point the event at the right place: a non-start place spawns event joiners where the event happens. Why: players who click Join Event should land in the action, not the lobby.
9. Prompt notification opt-in at a moment of value with `ExperienceNotificationService:PromptOptIn()` after `CanPromptOptInAsync()` in `pcall`. Why: the prompt shows at most once per 30 days per user and never to under-13s, so a wasted prompt is gone for a month.
10. Send notifications only for real, personal moments (crop ready, egg hatched, friend joined the event), at most one per user per day per game. Why: the cap is enforced, and well-received notifications get wider delivery over time.
11. Never make notifications required to play or progress. Why: Roblox forbids requiring them.
12. Keep event rewards cosmetic or sidegrades where possible, and bring event items back later or offer an alternative path. Why: power locked behind a one-time window punishes players in other time zones and school schedules.
13. Use a separate event currency that expires or converts at the end, and log it with `LogEconomyEvent`. Why: it keeps the main economy stable and shows whether the event was engaging.
14. Run short live "admin" style moments (weather, shop restocks, special spawns) on a predictable schedule, often just before a weekly update. Why: hit gardening and brainrot games used these to gather players at one time and spike concurrency.
15. Load-test the event's peak: extra spawns, effects and remotes at full servers on a phone. Why: an event that lags at peak converts excitement into one-star votes.
16. Show paid random event items' odds before purchase, as every paid random item must. Why: it is required by policy; see [[Paid Random Items Compliance]].
17. Read the event cohort afterwards: returning players, session time and event currency sinks. Why: it decides whether to repeat, shorten or drop the format.

## Checklist
- [ ] Start and end times are real, shown in game and in the event listing.
- [ ] Experience Event created with own thumbnail, category, description and target place.
- [ ] Notification strings are personal, under 99 characters, and optional to opt into.
- [ ] Event rewards do not lock permanent power behind one time window.
- [ ] Event currency is logged and has a defined end.
- [ ] Peak load was tested on a phone.
- [ ] Odds are shown for any paid random item.

## Examples
| Event type | Length | Main reward | Notes |
| --- | --- | --- | --- |
| Weekend boost | 2 days | 2x currency | Cheap, good for testing cadence |
| Holiday season | 2-3 weeks | Themed cosmetics, badge | Plan art early; list as Experience Event |
| Live "admin" moment | 30-60 min | Weather mutation, rare spawns | Same weekday and hour each week |
| Collab or crossover | 1 weekend | Shared item | Owner must approve partner and terms |

```lua
--!strict
local ExperienceNotificationService = game:GetService("ExperienceNotificationService")

local function maybePromptOptIn(player: Player)
	local ok, canPrompt = pcall(ExperienceNotificationService.CanPromptOptInAsync, ExperienceNotificationService, player)
	if ok and canPrompt then
		ExperienceNotificationService:PromptOptIn(player)
	end
end
-- Call after a meaningful moment, e.g. planting a crop that finishes in 2 hours.
```

## Related
- [[Update Cadence]]
- [[Community Groups And Codes]]
- [[Fair Offer Design]]
- [[Paid Random Items Compliance]]
- [[13 Retention and Social]]

## Sources
- https://create.roblox.com/docs/production/promotion/experience-events — event setup, 10-event cap, RSVP notifications, trending rule, off-platform featuring timing
- https://create.roblox.com/docs/production/promotion/experience-notifications — opt-in prompt rules, 1 per day cap, 99-character strings, prohibited tactics
- https://create.roblox.com/docs/production/analytics/economy-events — logging event currency
