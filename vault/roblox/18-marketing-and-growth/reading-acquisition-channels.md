# Reading Which Channel Brought Players

> Attribute new players to the channel that really brought them, compare channels on retention and revenue rather than raw joins, and move time and money to the ones that pay back.

## When to use
- After any launch, update, ad campaign, creator video or clip burst.
- Deciding where the next week of marketing effort or budget goes.
- Explaining a traffic spike or drop to the owner.

## Rules
1. Use Creator Analytics > Acquisition as the source of truth for where new users came from. Why: it breaks new and returning users down by source (Home recommendations, Continue play, Today's Picks, Friends, Search, Charts, Sponsored ads, Search ads, Portal ads, Teleport, Other).
2. Compare sources on quality, not volume: D7 retention, 7-day playtime per user, 30-day payer conversion and 30-day revenue per user. Why: Roblox defines these per source so a cheap, large source that never returns can be spotted.
3. Read the new-users funnel by source: impressions, then play-through rate, then plays. Why: a source with many impressions and low play-through has a packaging problem (icon, thumbnail, name), not a traffic problem.
4. Watch "Home recommendations" as the headline result of all marketing. Why: Home is Roblox's main discovery channel, and outside traffic helps ranking only when those players come back and lift retention signals.
5. Switch the dashboard to share links to see each off-platform channel and creator separately. Why: off-platform traffic otherwise lands in "Other", which also holds unattributable joins.
6. Create a new share link per campaign, creator and platform, named consistently (`tt-2026-12-launch`, `yt-creatorA-dec`). Why: links have no per-game limit, and clear names let anyone read the table months later.
7. Let cohorts mature before judging: 7-day metrics need 8 days and 30-day metrics need 31 days after the last user in the range joined. Why: cumulative metrics use each user's first 7 or 30 days, so recent cohorts look worse than they are.
8. Read ad results in Ads Manager with the right view (New Users, Recent, Resurrected 7D or 30D), and cross-check with Acquisition's Sponsored ads and Search ads rows. Why: Ads Manager credits plays up to 30 days later while Acquisition counts by source, so the two numbers differ for good reasons.
9. Log your own join source on the server from LaunchData, teleport source place and event join context, as a custom event with a custom field. Why: it ties source to in-game behaviour (first purchase, rebirth) that the acquisition dashboard does not break down.
10. Allowlist every source value before logging it. Why: launch data can be edited by players, and free-text values blow through the 8,000-combination custom field limit.
11. Use custom fields for the source value instead of one event per source. Why: Roblox caps a game at 100 custom events and says event names have tighter cardinality limits than custom fields.
12. Annotate the timeline: write down the date and hour of every update, video, ad start and event. Why: spikes without notes get credited to whatever someone remembers, usually the wrong thing.
13. Credit creator videos by their share link first, then by the hour-by-hour spike in "Other" and Search after the video went up. Why: many viewers search the game name instead of clicking, so link numbers undercount a video's real effect.
14. Treat a rise in Search traffic after a clip or video as that channel's effect, and check the search name matches the clip. Why: Search includes people who heard the name elsewhere.
15. Track "Friends" and "Teleport" as the result of your growth loops and cross-promotion. Why: they show whether invites, parties and your own portals are bringing new players.
16. Build one weekly table per channel: new users, D1, D7, 30-day revenue per user, cost (Robux, money or hours), and cost per retained user. Why: cost per retained user is the number that compares an ad, a creator fee and a week of clip editing fairly.
17. Cut a channel after two fair tests that bring players clearly below organic D7, and move the effort to the best channel. Why: one test can be bad luck; two tests with the same result are a pattern.
18. Report findings to the owner as decisions: keep, scale, change creative, or stop, with the numbers behind each. Why: the owner approves spend, and a table without a recommendation slows the next action.

## Checklist
- [ ] Every campaign, creator and platform has its own named share link.
- [ ] Server logs a join-source custom event with an allowlisted custom field.
- [ ] The marketing timeline lists every update, video, ad and event with date and hour.
- [ ] Cohorts are only judged after 8 days (D7) or 31 days (30-day revenue).
- [ ] The weekly table includes cost per retained user per channel.
- [ ] The report ends with a keep, scale, change or stop decision per channel.

## Examples
Weekly channel table (illustrative):

| Channel | New users | D7 | 30D rev/user | Cost | Cost per D7-retained user | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| Home recommendations | 12,000 | 11% | baseline | 0 | 0 | Protect: keep first-minute quality |
| Sponsored + Search ads | 4,000 | 8% | lower | 40 credits | medium | Change creative, re-test |
| TikTok share link | 900 | 12% | higher | 6 editing hours | low | Scale clips |
| Creator A share link | 2,500 | 10% | similar | early access only | very low | Repeat next update |
| Friends | 1,800 | 14% | higher | 0 | 0 | Invest in co-op features |

Join-source logger (server):

```lua
--!strict
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local AnalyticsService = game:GetService("AnalyticsService")

local ALLOWED_SOURCES = { tt = true, yt = true, dc = true, creatorA = true, creatorB = true }
local OWN_PLACES: { [number]: boolean } = { [1111111111] = true }

local function sourceOf(player: Player): string
	local joinData = player:GetJoinData()
	local sourcePlace = joinData.SourcePlaceId
	if typeof(sourcePlace) == "number" and OWN_PLACES[sourcePlace] then
		return "own_teleport"
	end
	local raw = joinData.LaunchData
	if typeof(raw) == "string" and raw ~= "" then
		local ok, decoded = pcall(HttpService.JSONDecode, HttpService, raw)
		if ok and typeof(decoded) == "table" and typeof(decoded.src) == "string" and ALLOWED_SOURCES[decoded.src] then
			return decoded.src
		end
	end
	return "none"
end

Players.PlayerAdded:Connect(function(player: Player)
	local source = sourceOf(player)
	player:SetAttribute("JoinSource", source) -- reuse later on first purchase or rebirth events
	AnalyticsService:LogCustomEvent(player, "JoinSource", 1, {
		[Enum.AnalyticsCustomFieldKeys.CustomField01.Name] = source,
	})
end)
```

## Related
- [[Launch Metrics To Measure]]
- [[Retention Benchmarks For D1 D7 And D30]]
- [[Ads Manager Budgets Targeting And ROI]]
- [[Working With Roblox YouTubers And Creators]]
- [[In-Game Growth Loops And Sharing]]
- [[Discovery And Recommendation Signals]]

## Sources
- https://create.roblox.com/docs/production/analytics/acquisition — source list, per-source D7, playtime, payer conversion and revenue, share link view, "Other" bucket, maturing cohorts
- https://create.roblox.com/docs/production/promotion/share-links — no per-game link limit, one link per channel
- https://create.roblox.com/docs/production/promotion/ads-manager — attribution windows and reporting views
- https://create.roblox.com/docs/production/analytics/custom-events — 100-event cap, server only, tighter cardinality for names
- https://create.roblox.com/docs/production/analytics/custom-fields — three fields, string values, 8,000 combinations
- https://create.roblox.com/docs/production/promotion/deeplinking — launch data can be altered by users
- https://create.roblox.com/docs/get-started/strategies — Home as the main discovery channel
