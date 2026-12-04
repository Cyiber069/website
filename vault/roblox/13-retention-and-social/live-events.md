# Live Events And Limited-Time Content

> Run in-session events, scheduled live events and seasonal content that give players a reason to show up at a time and to come back, without making the normal game feel pointless.

## When to use
- Adding recurring in-server events such as weather, bosses or double-luck hours.
- Planning a scheduled live event, a holiday event or an update launch event.
- Setting up Experience Events on the game page.

## Rules
1. Add short in-session events on a predictable cycle, as a rule of thumb every 10 to 30 minutes, such as weather that boosts mutations, a meteor, a boss or a double-luck hour. Why: a known event a few minutes away gives players a reason to stay through the next one.
2. Schedule events from server UTC time so every server runs them at the same moment, and use `MessagingService` for announcements across servers. Why: shared timing lets friends in different servers talk about the same event and makes the event feel global.
3. Create an Experience Event in Creator Hub for every scheduled live event, with a unique thumbnail and a description that names the rewards. Why: players who press Notify Me get an inbox notification at start, and the event page drives traffic.
4. Keep no more than the 10 ongoing or upcoming Experience Events Roblox allows, and keep an event private until it is ready to promote. Why: the limit is fixed, and a half-finished public event page sets wrong expectations.
5. Aim for at least 1,000 RSVPs within the first seven days for big events by promoting them through the group, update announcements and in-game banners. Why: that is the bar for Trending Events, which gives free exposure.
6. Submit major events for Off-Platform Featuring at least seven days before start and avoid editing them after submitting. Why: that is the documented deadline, and edits can delay review.
7. Run a big scheduled event at a fixed, repeated time such as a weekly weekend slot, announced in advance. Why: a regular slot becomes a habit, and simultaneous joins spike concurrency, which feeds discovery.
8. Keep big hype events rare and special, as a rule of thumb no more than one per update cycle. Why: commentators argue frequent admin-style giveaways train players to log in only for events and make normal progression feel pointless.
9. Give events their own currency or items that are stated as limited, with the real end date shown, and convert or retire leftover event currency at a stated rate when the event ends. Why: honest limits keep event items special, and stranded currency feels like a loss.
10. Make event rewards reachable for a normal player with normal sessions across the event window. Why: rewards only hardcore players can reach turn the event into stress for everyone else.
11. Load-test servers, saving and teleports before a big event, and keep a feature flag to turn heavy event features off live. Why: huge simultaneous joins can overload servers and data stores right when the most players are watching.
12. Launch updates with a small event (a limited egg, a boss, a timed boost) so the update has a moment. Why: an update with an event gives lapsed players a clear reason to come back now.
13. Keep a calendar that fits Roblox's own cadence advice: smaller updates every two to four weeks and larger feature updates every two to three months. Why: steady updates feed events and keep D30 players engaged; see [[Update Cadence]].
14. Reuse event systems (timers, banners, event currency, reward track) across events and change only content. Why: a reusable event framework makes each new event days of work instead of weeks.
15. Measure each event by concurrency during it and by D7 retention of players who joined during it, not by peak alone. Why: a spike that leaves no lasting players did not help the game.

## Checklist
- [ ] At least one in-session event repeats on a predictable cycle.
- [ ] Event timing comes from server UTC time and matches across servers.
- [ ] Scheduled events have an Experience Event page with a unique thumbnail.
- [ ] Limited items show their real end date.
- [ ] Event currency has a stated end-of-event conversion.
- [ ] A normal player can reach the main event rewards.
- [ ] Heavy event features can be switched off live.

## Examples
```lua
--!strict
-- Every server agrees on the current weather cycle without talking to each other.
local CYCLE = 20 * 60 -- 20-minute cycle
local EVENT_LENGTH = 3 * 60 -- 3 minutes of rain per cycle

local function rainActive(now: number): boolean
	return now % CYCLE < EVENT_LENGTH
end

local function secondsUntilRain(now: number): number
	local t = now % CYCLE
	return if t < EVENT_LENGTH then 0 else CYCLE - t
end
```

- A farming game rolls weather on a cycle; rain raises the chance of crop mutations, so players stay for the next rain and trade the rare mutated crops afterwards.
- Weekend events in top farming and brainrot games in 2025 pulled record concurrent player counts, but commentators warned that when such events become routine, players stop playing between them.

## Related
- [[Shop Placement And Limited-Time Offers]]
- [[Experience Notifications And Returning Players]]
- [[Group Rewards And Social Prompts]]
- [[Update Cadence]]
- [[Leaderboards Clans And Social Status]]

## Sources
- https://create.roblox.com/docs/production/promotion/experience-events — Notify Me, 10-event limit, Trending Events threshold, Off-Platform Featuring deadline, update announcements
- https://create.roblox.com/docs/production/analytics/retention — update cadence of two to four weeks and two to three months
- https://beebom.com/admin-abuse-might-save-dying-roblox-games-but-hurts-them-in-the-long-run/ — concurrency spikes from admin events and the long-term downsides
