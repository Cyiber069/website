# Community Groups And Codes

> Build a community around the game with a Roblox group, the allowed social links and in-game codes, while keeping every link and reward inside the platform rules.

## When to use
- Setting up the group, Discord or other social channels for a game.
- Adding a codes system or group-join rewards.
- Handling feedback, bug reports and moderation in the community.

## Rules
1. Own the game through a Roblox group (community) from the start, with the owner account holding the top role. Why: groups hold revenue, collaborators get scoped roles, and the group page shows events.
2. Give collaborators the narrowest role that does the job. Why: a leaked account with full permissions can publish over the game or spend group funds.
3. Put social links only in the game page's social link slots (up to three). Why: links may not appear inside the game, and they are shown only to verified 16+ users.
4. Inside the game, refer to channels in words only ("join our community - link on the game page"), never URLs, invites or email addresses. Why: Roblox's social link rules forbid them in game text.
5. Publish every active code in the game itself (an update board or codes panel) as well as on socials. Why: most of a young audience cannot see off-platform links, so codes shown only on Discord exclude them.
6. Redeem codes on the server against a server-side table with an expiry date, a per-player used flag in saved data, and an optional global use cap. Why: client-checked codes are trivially forged and re-used.
7. Normalise input (trim, case-fold) and rate limit the redeem remote. Why: players mistype, and bots will brute-force short codes.
8. Make code rewards small boosts or cosmetics, not progress skips. Why: a code that skips an hour of play devalues the loop for everyone who earned it.
9. Release a new code with each update or milestone (likes, visits) and retire old ones on a schedule. Why: codes give players a reason to read update notes and return.
10. Reward group membership with a small perk checked on the server when the player joins. Why: group members get your shouts and event listings, which brings them back.
11. Never require off-platform actions (follow, join Discord) to progress. Why: under-16s cannot see the links, so it locks most of the audience out of progress and works against the platform's link rules.
12. Collect feedback where players are and tally themes weekly rather than reacting to the loudest message. Why: a few loud voices are rarely representative of the cohort.
13. Use in-game chat filtering (TextChatService) and never build custom unfiltered text channels. Why: all player text must go through Roblox filtering.
14. Plan moderation before growth: trusted moderators, clear rules, and a ban path using the server-side `Players:BanAsync` API. Why: a hit game's community grows faster than one person can moderate.

## Checklist
- [ ] Game is owned by a group with scoped roles.
- [ ] No URLs, invites or emails appear anywhere in game text.
- [ ] Codes are validated, expired and marked used on the server.
- [ ] Every active code is visible inside the game.
- [ ] The redeem remote is rate limited.
- [ ] No progress depends on off-platform actions.
- [ ] Feedback themes are logged weekly.

## Examples
```lua
--!strict
-- ServerScriptService/Server/CodesService.luau (shape only)
local CODES: { [string]: { reward: string, expires: number } } = {
	SPRING25 = { reward = "Boost2x_15m", expires = os.time({ year = 2026, month = 5, day = 1 }) },
}

local function redeem(player: Player, raw: unknown): string
	if typeof(raw) ~= "string" or #raw > 20 then return "Invalid" end
	local code = string.upper((string.gsub(raw, "%s", "")))
	local entry = CODES[code]
	if not entry or os.time() > entry.expires then return "Invalid" end
	local profile = Profiles.get(player)
	if not profile or profile.UsedCodes[code] then return "Used" end
	profile.UsedCodes[code] = true
	Rewards.grant(player, entry.reward)
	return "OK"
end
```

Channels at a glance:

| Channel | Who sees it | Use |
| --- | --- | --- |
| In-game update board | Everyone | Codes, notes, next update |
| Game page description | Everyone | Loop, features, update line |
| Social links (page only) | Verified 16+ | Discord, YouTube, group |
| Group shouts and events | Members | Event start, update drops |

## Related
- [[Seasonal And Limited-Time Events]]
- [[Update Cadence]]
- [[Rate Limiting Client Requests]]
- [[Server-Authoritative Remotes]]
- [[13 Retention and Social]]

## Sources
- https://create.roblox.com/docs/production/promotion/social-media-links — three links, allowed platforms, 16+ visibility, no URLs or invites in game
- https://create.roblox.com/docs/production/promotion/experience-events — group pages show events
- https://create.roblox.com/docs/production/promotion/ads-manager — group roles and spend permissions
