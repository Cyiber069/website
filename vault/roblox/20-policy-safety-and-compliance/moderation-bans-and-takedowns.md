# Moderation Bans Reports And Takedowns

> Moderate your own players with Roblox's ban tools and fair rules, read the safety signals Roblox gives you, and know what gets games taken down and how to recover.

## When to use
- Adding a ban, kick or report flow to a game.
- Reacting to a spike in abuse reports or a moderation notice.
- A game was taken down, restricted or text-limited.

## Rules
1. Post your game rules somewhere every player can read them, such as the description or an in-game rules panel. Why: Roblox's ban guidelines require clearly stated rules.
2. Make sure no game rule contradicts the Community Standards, and enforce rules equally. Why: Roblox can moderate a game whose rules or enforcement break the Standards, such as excluding players by gender.
3. Ban with `Players:BanAsync` from the server, or the Creator Hub Bans dashboard. Why: third-party kick or ban systems outside Roblox's API are listed as misuse of Roblox systems.
4. Scale ban length with history using `Players:GetBanHistoryAsync`: short first bans, `Duration = -1` only for severe or repeat cases. Why: the API is built for duration by history, and proportionate bans reduce bad reviews and appeals.
5. Write a `DisplayReason` under 400 characters that names the rule broken and how to appeal, with no direct links, usernames or handles. Why: it is text-filtered and shown to the player, and links and handles are not allowed there.
6. Put evidence in `PrivateReason` (up to 1,000 characters). Why: it is never sent to the client and helps you decide on appeals.
7. Leave alt-account propagation on and set `ApplyDeviceBlock` for ban evaders. Why: bans spread to suspected alts by default, and the device block stops a desktop rejoin for 24 hours.
8. Keep `BanningEnabled` on and test bans in Studio or Team Test knowing they do not apply to production. Why: the docs say test bans never reach live servers.
9. Give players a way to appeal to you and answer appeals yourself. Why: Roblox does not mediate game-level ban appeals unless the rules themselves break the Standards.
10. Use `Kick()` for one-off disruptions and bans for repeated rule breaking. Why: Roblox positions kick for removing a player from a session and bans for persistent problems.
11. Check Safety, Overview in the Creator Dashboard after each update. Why: it shows abuse report submitters per 1,000 playtime hours (with 1,000+ daily playtime hours), by category and channel, and flags spikes above the 90th percentile.
12. When reports spike after a feature launch, roll back or restrict that feature first and investigate second. Why: Roblox's own example ties a spike to a new avatar editor, and fast rollback stops moderation escalating.
13. Expect these takedown causes in factory games: missing text filtering, conversation outside TextChatService, inaccurate ratings, misleading metadata, copied IP after a notice, near-duplicate uploads and prohibited themes. Why: each is named in the docs or Standards as grounds for removal or restriction.
14. After a takedown, fix the cause, publish, then appeal from Safety, Issues and appeals or roblox.com/report-appeals and say what you changed. Why: appeals are filed there, and chat-violation replies typically take one to two weeks.
15. Do not pay the 1,000 Robux all-ages publishing fee or 50,000 Robux expedited fee for a borderline game. Why: neither fee is refunded if the game is permanently moderated for Community Standards violations.
16. Expect some games to be unavailable in specific countries due to local rules, without that being a takedown. Why: regionally restricted games are neither discoverable nor playable there, while other regions are unaffected.
17. Never retaliate against reporters or tell players to mass-report others. Why: false reporting is listed as disruptive behavior, and targeted campaigns are harassment.
18. Link a verified email to the owner account and check Roblox messages daily after launch. Why: moderation, IP and RTBF notices arrive there, and late fixes cost the game reach.

## Checklist
- [ ] Rules are visible to all players and fit the Community Standards.
- [ ] Bans use BanAsync or the dashboard, with escalating durations.
- [ ] DisplayReason names the rule and appeal path, with no links or handles.
- [ ] Safety dashboard checked after the update.
- [ ] Owner account email verified and inbox monitored.
- [ ] Takedown recovery steps known before launch.

## Examples
```lua
--!strict
local Players = game:GetService("Players")

local DAY = 24 * 60 * 60

-- Server only. Escalates: 1 day, 7 days, then permanent.
local function banForExploit(userId: number, evidence: string)
	local okHistory, pages = pcall(Players.GetBanHistoryAsync, Players, userId)
	local priorBans = 0
	if okHistory and pages then
		priorBans = #(pages :: BanHistoryPages):GetCurrentPage() -- shortcut: first page only, page through if bans pile up
	end
	local duration = if priorBans == 0 then DAY elseif priorBans == 1 then 7 * DAY else -1
	local ok, err = pcall(Players.BanAsync, Players, {
		UserIds = { userId },
		Duration = duration,
		DisplayReason = "Banned for exploiting (Rule 2). Appeal through the group page.",
		PrivateReason = evidence,
		ExcludeAltAccounts = false,
		ApplyToUniverse = true,
	})
	if not ok then
		warn("ban failed", userId, err)
	end
end
```

| Signal | Likely cause | First action |
| --- | --- | --- |
| Text limit banner | Players chatting through signs or names | Add 60 s cooldown, publish root place |
| Rating replaced or removed | Questionnaire did not match content | Fix answers, resubmit |
| Asset or game removed with IP notice | Copied character, logo or music | Replace asset, counter notice only with rights |
| Quality banner, lower exposure | Misleading or copied metadata | Fix store page |
| Report spike in "Romance or sexual" | Avatar editor or private spaces misused | Restrict the feature |

## Related
- [[Text Filtering And Chat Rules]]
- [[Content Ratings And The Questionnaire]]
- [[Copyright Trademark And Other Games IP]]
- [[Store Art Policy And Clickbait Limits]]
- [[Multiplayer And Exploit Testing]]
- [[Handling Spikes And Declines]]

## Sources
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/players/index.md — ban and message guidelines, device blocking
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/reference/engine/classes/Players.yaml — BanAsync fields, limits, alts, Studio behavior
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/bans.md — Bans dashboard
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/safety.md — safety dashboard metrics and kick versus ban
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/ui/temporary-limits.md — text limits, takedowns, appeal timing
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/publishing/publish-games-and-places.md — fees not refunded after permanent moderation
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/promotion/regional-content-availability.md — regional restrictions
- https://about.roblox.com/community-standards — third-party kicks and bans, false reporting
