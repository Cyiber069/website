# Validating An Idea Before Building

> Test whether players want an idea with the cheapest possible build (a thumbnail, a fake door, a two-day prototype) before the factory spends a full build on it.

## When to use
- An idea has scored well and the owner wants evidence before approving a full build.
- Choosing between two ideas for the same slot.
- Testing a new feature inside a live game before building it.

## Rules
1. Write down the one question the test answers and the pass mark before running it. Why: Roblox's own strategy guide says to set KPIs before development, and a test without a pass mark always "sort of worked".
2. Pick the cheapest test that answers the question: click interest (thumbnail test), feature interest (fake door), loop fun (prototype), retention (limited public test). Why: each stage costs more than the last, so stop as soon as one fails.
3. Test the hook with thumbnails first: make 2-3 genuinely different thumbnails and titles that each show the core moment. Why: if nobody clicks the promise, the build does not matter; see [[Thumbnail Personalization And Testing]].
4. Run paid thumbnail tests through Sponsored Ads with several thumbnails in one campaign and a small fixed daily budget, and compare cost per play. Why: Roblox splits delivery across thumbnails, so the cheapest play is the clearest click signal; see [[Sponsored Ads And Ad Credits]].
5. Only show what the prototype really has in any test thumbnail. Why: Roblox excludes games whose metadata mismatches the content from recommendations, and mismatched art raises bounce.
6. Build the loop prototype in about 48 hours with one map, one mechanic, placeholder UI and no paywalls (rule of thumb). Why: the question is whether the loop holds attention, not whether the game is finished.
7. Make the core clip moment happen in the prototype within the first minute. Why: if the moment is not fun in a grey box, art will not fix it.
8. Instrument the prototype with funnel events for each first-session step and custom events for the core action. Why: drop-off points tell you whether the hook, the loop or the depth failed.
9. Recruit strangers, not friends, for prototype tests. Why: friends are polite; strangers leave the moment they are bored, which is the signal you need.
10. Use Experience Betas for a public prototype: beta mode keeps the game out of Recommended For You while it stays searchable and linkable. Why: you can test with real traffic without a weak first impression feeding Home ranking.
11. Fill a test with Sponsored Ads, the factory's group, or links, and wait for enough players before reading numbers: as a rule of thumb, under 50 unique players is noise and over 100 starts to be useful. Why: tiny samples swing wildly; see [[Retention Benchmarks For D1 D7 And D30]].
12. Read a prototype test on: share who stay past 5 minutes, average session length, share who return for a second session, and D1. Why: those separate "bad first impression" from "no depth".
13. Use these rule-of-thumb pass marks for a loop prototype: average session of 5 minutes or more and 15-20% returning for a second session. Why: a third-party guide suggests them as heuristics; adjust per genre and replace with the factory's own history once it has some.
14. Diagnose by when players leave: around 30 seconds means the first view or hook, around 2 minutes means the loop, past 5 minutes with no return means no depth. Why: each needs a different fix and only one should be changed per retest.
15. Run a fake door inside a live game to test a feature: add a clear button or sign for the feature, count taps with a custom event, and show "coming soon" with an honest message. Why: it measures real interest from real players for an hour of work.
16. Never take Robux, show a price, or promise a date for a fake-door feature. Why: selling something that does not exist misleads players, many of them children, and breaks Roblox's fair-monetization guidance.
17. Remove or ship a fake door within 2 weeks (rule of thumb). Why: a dead button left for months makes the game look broken.
18. Use Roblox Experiments for tests inside a live game with enough players: they run 14-60 days, take up to two variants plus control, and report D1, D7, playtime, ARPU and conversion. Why: they give a proper A/B result; Roblox warns games under 1,000 DAU may not get useful data.
19. Use a limited-time public test for retention: release publicly, bring a small group of players, and take it down after a weekend or a week. Why: Roblox's strategy guide recommends it for reading organic D1 and session length.
20. Lock down remotes and the economy before paying for any test traffic. Why: exploiters find new public games quickly, and one infinite-cash exploit makes every economy and session number useless; see [[Server-Authoritative Remotes]].
21. If a test fails, make one targeted change and retest once before killing the idea. Why: one fix separates a bad idea from a bad first attempt, and more retries waste the window.
22. Save every test result in the idea's record with the pass mark, the sample size and the decision. Why: Chief and the owner need the evidence trail when approving a full build.

## Checklist
- [ ] The test question and pass mark are written before launch.
- [ ] Thumbnails show only what is really in the build.
- [ ] Funnel and custom events are firing (checked in a playtest).
- [ ] Sample size is stated next to every number.
- [ ] Fake doors take no Robux, show no price and promise no date.
- [ ] Remotes and economy are server-authoritative before paid traffic.
- [ ] Result and decision are saved in the idea record.

## Examples
Fake-door counter (server-side, logs interest, sells nothing):

```lua
--!strict
local AnalyticsService = game:GetService("AnalyticsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local remote = ReplicatedStorage:WaitForChild("FakeDoorTapped") :: RemoteEvent
local tapped: { [Player]: boolean } = {}

remote.OnServerEvent:Connect(function(player: Player, featureId: unknown)
	if featureId ~= "PetTrading" then return end -- only the one door we are testing
	if tapped[player] then return end           -- count each player once per server
	tapped[player] = true
	AnalyticsService:LogCustomEvent(player, "FakeDoor_PetTrading", 1)
end)

game:GetService("Players").PlayerRemoving:Connect(function(player)
	tapped[player] = nil
end)
```

The client shows "Pet Trading is coming soon. Thanks for telling us you want it!" and nothing else.

Validation ladder with rough cost:

| Step | Answers | Cost | Pass mark (rule of thumb) |
| --- | --- | --- | --- |
| Thumbnail test | Will they click? | ad budget only | cheaper cost per play than the factory's last launch |
| Fake door | Do players want this feature? | about 1 hour | a clear share of active players tap it |
| 48-hour prototype | Is the loop fun? | 2 days | 5-minute average session, 15-20% second session |
| Limited public test | Do they come back? | 1 week | D1 near the factory's genre target |

## Related
- [[Scoring Game Ideas]]
- [[Kill Pivot Or Keep Decisions]]
- [[Thumbnail Personalization And Testing]]
- [[Sponsored Ads And Ad Credits]]
- [[Soft Launch And Store Page]]
- [[Watching New Players Play]]

## Sources
- https://create.roblox.com/docs/get-started/strategies — KPIs before development, playtests, limited-time public test, closed and open betas
- https://create.roblox.com/docs/production/experiments — 14-60 days, two variants plus control, default metrics, under 1,000 DAU warning
- https://devforum.roblox.com/t/a-new-way-to-test-before-launch-experience-betas/4144485 — beta mode kept out of Recommended For You, searchable and linkable, 10-minute toggle cooldown
- https://rowatcher.com/news/how-to-validate-a-roblox-game-concept-in-a-weekend — 48-hour prototype, 5-minute session and 15-20% return heuristics, 50-100 visitor sample, drop-off timing
- https://create.roblox.com/docs/reference/engine/classes/AnalyticsService — LogCustomEvent and LogFunnelStepEvent signatures
- https://devforum.roblox.com/t/improving-user-experience-by-reducing-exposure-of-low-quality-content/3299107 — mismatched metadata excluded from recommendations
