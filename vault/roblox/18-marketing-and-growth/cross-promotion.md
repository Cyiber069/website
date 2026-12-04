# Cross-Promotion Between Your Own Games

> Use each live game to send interested players to your other games through opt-in portals, honest panels and shared communities, without hurting the source game's retention or breaking advertising rules.

## When to use
- The owner has two or more live games and wants them to feed each other.
- Launching a new game and using an existing audience to seed it.
- Adding portals, "our other games" panels or teleports to another experience.

## Rules
1. Cross-promote only from a game that is healthy to a game that already holds new players. Why: sending your best audience into a broken first session burns them for both games.
2. Promote games that share an audience: same genre, same age band, same device mix. Why: a tycoon player is far more likely to try another tycoon than a horror game, and a mismatched promo raises bounce.
3. Make every cross-promotion opt-in: a portal the player walks into, or a button they tap, followed by a confirm screen. Why: teleporting players out without warning is the fastest way to lose a session in the source game.
4. Never interrupt core play with a cross-promo popup; show it at natural stopping points such as after a rebirth, at the end of a round, or in a lobby. Why: stopping points are when players already decide whether to leave.
5. Teleport between your own published games with `TeleportService:TeleportAsync`, wrapped in `pcall` with retries and a `TeleportInitFailed` handler. Why: teleports can fail without throwing, and a failed teleport strands the player on a frozen screen.
6. Leave "Allow Third Party Teleports" off unless you teleport to games you do not own. Why: Roblox lets you teleport between published games you own without it, and keeping it off blocks unwanted outbound teleports.
7. Never trust teleport data on arrival: check `SourcePlaceId` against an allowlist of your own place IDs before using it, and grant rewards from server-side records instead. Why: teleport data is visible to and alterable by the client.
8. Save progress before the teleport and do not rely on in-memory state crossing over. Why: teleporting discards local data for the player.
9. Give a small, equal welcome reward in the destination game to players arriving from your other game, decided by server checks. Why: it confirms the click was worth it and lets you count arrivals per source game.
10. Do not reward players in the source game for leaving it. Why: paying players to leave lowers the source game's playtime and retention, which Roblox ranks on.
11. Test cross-experience teleports in the live published games, not only in Studio. Why: Studio tests can only teleport between places in the same game.
12. Treat promotion of a game you do not own as advertising under Roblox's Advertising Standards, and route paid cross-promotion through Roblox's own ad products (Ads Manager, Portal ads). Why: Roblox says promoting another developer's experience is in scope of its advertising rules.
13. When in doubt about whether a promo counts as an ad, hide it for users whose `PolicyService` result says ads are not allowed. Why: Roblox's standards tell developers to use PolicyService to hide ad content from users who may not see it.
14. Share one Roblox community (group) and one Discord across your games where the audiences overlap. Why: a single community lets each new game launch to an audience that already trusts the studio.
15. Cross-post update news between games' update boards and group shouts on launch day of the new game. Why: existing players are the cheapest first players a new game can get.
16. Measure each cross-promo with arrivals by source place and the arrivals' D1 and D7 in the destination, and the source game's session length before and after. Why: a promo that grows the new game but shortens sessions in the old one may lose money overall.
17. Keep each game's name, icon and art distinct enough that players do not think one is a copy of the other. Why: Roblox may rank lower and stop delivering ads to games whose metadata and place files closely resemble existing games.

## Checklist
- [ ] Source game is healthy and destination game holds new players.
- [ ] The promo is opt-in, appears only at stopping points and has a confirm screen.
- [ ] Teleport uses `pcall`, retries and handles `TeleportInitFailed`.
- [ ] Progress saves before teleport; arrival rewards are checked on the server with a place allowlist.
- [ ] No reward is given for leaving the source game.
- [ ] Promotion of games you do not own goes through Roblox ad products and PolicyService checks.
- [ ] Arrivals and source-game session length are tracked.

## Examples
Server-side arrival check in the destination game:

```lua
--!strict
local Players = game:GetService("Players")
local AnalyticsService = game:GetService("AnalyticsService")

-- Place IDs of the studio's own games that may send players here.
local OWN_PLACES: { [number]: string } = {
	[1111111111] = "TycoonA",
	[2222222222] = "SimB",
}

Players.PlayerAdded:Connect(function(player: Player)
	local joinData = player:GetJoinData()
	local sourcePlace = joinData.SourcePlaceId
	local sourceName = if typeof(sourcePlace) == "number" then OWN_PLACES[sourcePlace] else nil
	if sourceName then
		player:SetAttribute("ArrivedFrom", sourceName)
		AnalyticsService:LogCustomEvent(player, "CrossPromoArrival", 1, {
			[Enum.AnalyticsCustomFieldKeys.CustomField01.Name] = sourceName,
		})
		-- Grant the one-time welcome reward from saved data, not from TeleportData.
	end
end)
```

Where to place the portal: in the lobby next to the update board, labelled with the other game's icon and a one-line pitch, with a confirm screen ("Leave to play SimB? Your progress here is saved.").

## Related
- [[In-Game Growth Loops And Sharing]]
- [[Reading Which Channel Brought Players]]
- [[Session Pacing And Stopping Points]]
- [[Community Groups And Codes]]
- [[Lobby And Spawn Hubs]]

## Sources
- https://create.roblox.com/docs/projects/teleport — Allow Third Party Teleports, own-game teleports, TeleportData not secure, data discarded, pcall and TeleportInitFailed, Studio limits
- https://create.roblox.com/docs/reference/engine/classes/Player — GetJoinData, SourcePlaceId allowlist before trusting TeleportData
- https://devforum.roblox.com/t/simplifying-community-standards-introducing-advertising-standards/2219042 — promoting another developer's experience is in scope; PolicyService to hide ads
- https://create.roblox.com/docs/production/promotion/ads-manager — non-unique games may rank lower and get no delivery
- https://create.roblox.com/docs/production/analytics/custom-fields — custom field keys, string values, 8,000 combinations
