# Launch Day Playbook

> Line up every channel so the first public day sends players into a stable, measured game at a time they can play, and turn the spike into returning players instead of a crash.

## When to use
- Planning the public launch of a game that passed soft launch.
- Scheduling a big update that should behave like a relaunch.
- Writing the hour-by-hour run sheet for the owner and agents.

## Rules
1. Launch publicly only after the soft-launch funnel is fixed and the pre-launch QA gate passed. Why: a launch spike is the most expensive traffic you will get, and players who bounce on day one rarely come back.
2. Pick the launch time from your audience's free time: as a rule of thumb a Friday or Saturday afternoon in US time zones, avoiding days of known Roblox outages. Why: a young audience plays after school and on weekends, and the 2025 record events ran on weekends.
3. Create a public Experience Event for the launch (or launch update) at least a week ahead, with its own thumbnail, and push RSVPs. Why: Notify Me sends inbox and push notifications at start, and 1,000 RSVPs plus a start within 7 days qualifies for Trending Events.
4. Submit the launch event for Off-Platform Featuring at least 7 days before the start and do not edit it after submitting. Why: Roblox requires the 7-day lead and complete metadata, and featuring is free.
5. Add an in-game RSVP prompt for the next event with `SocialService:PromptRsvpToEventAsync(eventId)` on a tap, after checking status with `GetEventRsvpStatusAsync` in `pcall`. Why: players already in the game are the easiest RSVPs, and the APIs only work for events that have not started.
6. Store event IDs as strings in code. Why: Roblox warns event IDs are 64-bit values that can lose precision as Lua numbers.
7. Have analytics live before launch: funnel events for the first 5 minutes, economy events and custom events for the clip moment and the first purchase. Why: custom events take up to 24 hours to aggregate, so they must already be firing when the spike arrives.
8. Prepare share links per channel (TikTok, Shorts, each creator, Discord, Roblox community) before launch day. Why: links created after the spike cannot attribute it.
9. Line up creators and clips so content lands on launch day, not before the game is playable. Why: a video that sends players to a private or "coming soon" game wastes the audience.
10. Seed the first servers with the team, testers and the Roblox community at the announced time. Why: Roblox's strategy guide recommends staged tests with your group, and a full server looks alive to the first strangers who join.
11. Start the paid campaign at launch, not before, with a small daily budget you can raise in the first 48 hours if CPP and D1 look good. Why: Roblox's first 24 hours of a campaign are a learning phase and ad credits are irreversible.
12. Release a launch code (small boost) posted in game, in the group shout and on socials. Why: codes give a reason to join now and a measurable bump.
13. Watch a live board for the first 6 hours: concurrent users, errors in the console, DataStore failures, memory, and first-minute bounce. Why: launch-day crashes and data loss turn a spike into reviews and refunds.
14. Hold a hotfix rule: only fix crashes, data loss and exploit holes on launch day, and ship balance changes after 48 hours of data. Why: rushed balance changes on day one break the economy based on noise.
15. Keep a rollback ready (the previous published version) and test that saving survives a shutdown and restart. Why: a soft shutdown for a hotfix must not lose progress during your biggest day.
16. Post a thank-you and the next update date within 24 hours, with the next event already created. Why: players who know when the next thing comes back for it, and the next RSVP list starts while interest is high.
17. Compare day 1 and day 2 new-user D1 against soft-launch D1 before scaling anything. Why: a drop means the new audience is different from testers, and spending more would amplify the problem.
18. Expect the spike to fall and plan the second beat (a small update or event within 7-14 days). Why: even the 20-million-CCU event days in 2025 fell back to their usual level afterwards; growth comes from repeated beats, not one launch.
19. Coordinate any rivalry, challenge or charity tie-in only with the owner's approval and with nothing that pressures kids to spend. Why: public stunts drove the August 2025 Grow a Garden and Steal a Brainrot records, but stakes tied to spending would break Roblox's rules on targeting minors.

## Checklist
- [ ] Soft launch D1 is steady and the QA gate passed.
- [ ] Public Experience Event exists a week ahead with its own thumbnail; featuring submitted 7+ days ahead if wanted.
- [ ] Analytics funnel and custom events are firing in the published game.
- [ ] Share links exist for every channel and creator.
- [ ] Launch code is live in game and validated on the server.
- [ ] Ads start at launch with an owner-approved budget and cap.
- [ ] A live board and a rollback plan exist for the first 6 hours.
- [ ] The next event or update date is announced within 24 hours.

## Examples
Run sheet (times relative to launch, T):

| When | Action | Owner |
| --- | --- | --- |
| T-14 d | Create public launch event; submit for featuring; brief creators | Owner + agent |
| T-7 d | Share links created; clips scheduled; Discord/group announcement | Agent |
| T-1 d | Final QA, rollback version noted, analytics check | Agent |
| T | Publish; group shout; code live; ads start; creators post | Owner |
| T+0 to 6 h | Watch live board; hotfix crashes only | Agent |
| T+24 h | Thank-you post; next event created | Owner + agent |
| T+48 h | Compare D1 by source; decide ad budget | Owner |

RSVP prompt (client, on a ProximityPrompt or button tap):

```lua
--!strict
local SocialService = game:GetService("SocialService")
local EVENT_ID = "1234567890123456789" -- string: 64-bit IDs lose precision as numbers

local function promptRsvp()
	local ok, status = pcall(SocialService.GetEventRsvpStatusAsync, SocialService, EVENT_ID)
	if not ok or status == Enum.RsvpStatus.Going then
		return
	end
	pcall(SocialService.PromptRsvpToEventAsync, SocialService, EVENT_ID)
end
```

## Related
- [[Soft Launch And Store Page]]
- [[Pre-Launch QA Gate]]
- [[Live Events And Limited-Time Content]]
- [[Handling Spikes And Declines]]
- [[Ads Manager Budgets Targeting And ROI]]
- [[Reading Which Channel Brought Players]]

## Sources
- https://create.roblox.com/docs/production/promotion/experience-events — Notify Me, Trending Events criteria, off-platform featuring rules, event attribution
- https://devforum.roblox.com/t/introducing-the-new-experience-event-apis/3754058 — GetEventRsvpStatusAsync and PromptRsvpToEventAsync, string event IDs, not-started events only
- https://create.roblox.com/docs/production/analytics/custom-events — server-only events, 100-event cap, up to 24 hours to aggregate
- https://create.roblox.com/docs/get-started/strategies — staged playtests with the group, update rhythm, integrated events
- https://create.roblox.com/docs/production/promotion/ads-manager — learning phase, irreversible credits
- https://www.tubefilter.com/2025/08/25/roblox-grow-garden-steal-brainrot-admin-war-record/amp/ — weekend admin events, coordinated promotion, spikes falling back afterwards
