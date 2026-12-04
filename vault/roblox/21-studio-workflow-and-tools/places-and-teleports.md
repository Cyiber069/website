# Publishing Places And Teleports

> Publish the right place to the right game, split a game into places only when it pays off, and move players between places with server-side teleports that survive failure.

## When to use
- First publish of a new game, or any update to a live one.
- Adding a second place (a trading hub, a boss arena, a separate world).
- Writing or testing teleport code.

## Rules
1. Leave publishing to the owner unless they explicitly ask an agent to publish this build. Why: publishing changes what real players get, and the factory rule is that the owner approves releases.
2. Use File, Publish only for the place you opened from that game, and Publish As only when you mean to add a place or overwrite another. Why: Publish overwrites the place you are editing, and Publish As into the wrong slot replaces another place.
3. Write version notes on every publish; they are required. Why: they become the release history and feed Studio's generated publish notes.
4. Keep each place under the 100 MB place limit and check by exporting an .rbxl when the map grows. Why: places over the limit can fail to save or publish.
5. Swap the start place by overwriting it (Publish As, choose the current start place, Overwrite), after saving a backup copy of the old one. Why: you cannot change which place is the start place instantly.
6. Rule of thumb: keep small factory games (simulators, obbies, tycoons) in one place and add places only for a separate mode or a world too big to stream. Why: every extra place adds teleport failures, duplicated systems and longer test cycles.
7. Put shared systems in packages so every place in the game runs the same code. Why: places do not share scripts automatically; see [[Packages For Reusing Systems Across Games]].
8. Call `TeleportService:TeleportAsync` only from server scripts, triggered by a validated remote, prompt or touch. Why: client Teleport is deprecated and server-only teleports allow the secure access setting.
9. Set place Access Control to secure within the universe for non-start places players should only reach by teleport. Why: it blocks joining those places directly or through client-started teleports.
10. Never send currency, inventory or anything trusted in teleport data. Why: teleport data is visible to the client and not encrypted; save to data stores and load on arrival.
11. Wrap every teleport in pcall with a retry limit (the docs' example uses 5 attempts and a 1-second wait) and also handle `TeleportInitFailed`. Why: teleports can fail after starting, and Flooded results need a longer wait (15 seconds in the example).
12. Use `ReservedServerId` from `HttpService:GenerateGUID(false)` for private matches, and reuse the same ID to send late joiners to that server. Why: the first teleport with a new ID creates the server.
13. Move parties together by passing all their Player objects in one TeleportAsync call. Why: one call keeps a group in one destination server.
14. Set a custom loading screen with `SetTeleportGui` on the client, without relying on scripts inside it. Why: scripts in the teleport GUI do not run, so animate with UI properties only.
15. Test teleports in Studio Test or Team Test with TeleportAsync, which opens the destination as a new test server. Why: Teleport, TeleportPartyAsync and TeleportToPlaceAsync are not supported in testing.
16. Expect test-only differences: JobId and PrivateServerId are empty in Test mode, VIP teleports fail and GetPlayerPlaceInstanceAsync does not work. Why: code that branches on these will behave differently live, so test those paths with a published test copy.
17. After publishing an update, restart only servers on outdated versions from Server management, with a delay (1 to 60 minutes) when players are mid-session. Why: old servers keep running old code until restarted, and the delay lets players finish.
18. Listen for `DataModel.ServerRestartScheduled` to show a countdown and save players before a delayed restart. Why: it fires for developer restarts and Roblox maintenance, giving the time to save.
19. Restart servers right away when the save format changed. Why: mixed versions would read and write data in two formats.
20. Ship time-sensitive events early behind a config flag and switch the flag on at launch time. Why: publishing ahead avoids a restart at the exact moment players arrive.
21. To take a game fully offline, revoke public access; restarting servers alone does not stop players reconnecting. Why: restart only moves players to new servers.

## Checklist
- [ ] Owner approved this publish.
- [ ] Correct game and place chosen; version notes written.
- [ ] Place under 100 MB.
- [ ] Every teleport is server-side, wrapped in retries, and carries no trusted data.
- [ ] Non-start places set to secure access where appropriate.
- [ ] Teleports tested in Test or Team Test.
- [ ] Server restart plan chosen (outdated only, delay length).

## Examples
```lua
--!strict
-- ServerScriptService.Server.SafeTeleport (ModuleScript)
local TeleportService = game:GetService("TeleportService")

local ATTEMPT_LIMIT = 5
local RETRY_DELAY = 1
local FLOOD_DELAY = 15

local SafeTeleport = {}

function SafeTeleport.go(placeId: number, players: { Player }, options: TeleportOptions?)
	for attempt = 1, ATTEMPT_LIMIT do
		local ok, err = pcall(TeleportService.TeleportAsync, TeleportService, placeId, players, options)
		if ok then
			return true
		end
		warn("teleport attempt", attempt, err)
		task.wait(RETRY_DELAY)
	end
	return false
end

TeleportService.TeleportInitFailed:Connect(function(player: Player, result: Enum.TeleportResult, message: string, placeId: number, options: TeleportOptions)
	if result == Enum.TeleportResult.Flooded then
		task.wait(FLOOD_DELAY)
	elseif result == Enum.TeleportResult.Failure then
		task.wait(RETRY_DELAY)
	else
		warn("invalid teleport", result, message)
		return
	end
	SafeTeleport.go(placeId, { player }, options)
end)

return SafeTeleport
```

```lua
--!strict
-- Server: warn and save before a delayed restart
game.ServerRestartScheduled:Connect(function(restartTime, source, attributes) -- see the DataModel reference for exact types
	-- broadcast restartTime to clients for a countdown, then save every player now
end)
```

## Related
- [[Team Create Version History And Backups]]
- [[Update Cadence]]
- [[Soft Launch And Store Page]]
- [[Server-Authoritative Remotes]]
- [[Open Cloud APIs For A Small Studio]]

## Sources
- https://create.roblox.com/docs/production/publishing/publish-experiences-and-places — start place, adding places, Publish versus Publish As, 100 MB limit, release rules
- https://create.roblox.com/docs/projects/teleport — TeleportAsync, access control, TeleportOptions, teleport data warning, retries, TeleportInitFailed, SetTeleportGui, testing differences
- https://create.roblox.com/docs/projects/update-games — old servers keep old version, restart outdated only, 1 to 60 minute delay, ServerRestartScheduled, config flags, revoke access to shut down
- https://create.roblox.com/docs/projects/version-history — version notes required on publish
