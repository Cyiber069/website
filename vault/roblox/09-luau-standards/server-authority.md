# Server-Authoritative Remotes

> The client sends intent, the server validates every argument and decides every outcome, and movement and physics the client controls get server sanity checks.

## When to use
- Adding or reviewing any RemoteEvent or RemoteFunction.
- Rewarding players for touching, collecting, reaching or killing something.
- Hardening a live game after exploit reports (speed, teleport, fly, auto-farm).

## Rules
1. Assume every argument after the player has been forged, and that remotes can be fired at any rate. Why: Roblox's security guide says exploiters control everything on their client except the first Player argument.
2. Send intent, never results: `RequestUpgrade("Speed")`, never `SetCoins(5000)` or `Buy(id, price)`. Why: any value the client supplies can be changed.
3. Compute prices, rewards, damage, cooldowns and random rolls on the server only. Why: the server is the only source of truth that exploiters cannot edit.
4. Validate in this order: rate limit, type, range or whitelist, ownership, state, plausibility. Why: cheap checks first, and each one closes a different hole.
5. Reject `NaN`, infinite and non-integer numbers where integers are expected, and cap string lengths. Why: `NaN` passes many comparisons and breaks economy math.
6. Check that instances passed in are real, the expected class, inside the expected folder and owned by or near the player. Why: clients can pass any instance they can see, or nil.
7. Replicate state down with attributes or values set by the server, and keep remotes few and specific. Why: fewer entry points are easier to audit.
8. Never invoke a RemoteFunction from server to client. Why: the client can refuse to return and hang the server thread forever.
9. Fail silently toward the client and log the rejection on the server. Why: detailed errors teach attackers which check to bypass.
10. Do not trust `Touched` or ProximityPrompt triggers for rewards without a server distance check. Why: exploiters can fire them at any range or frequency for parts they own.
11. Check speed by comparing the root part's position between server samples (for example every 0.5-1 s) against max walk speed plus a lag tolerance. Why: the client owns its character's physics by default, so speed hacks only show up as impossible distance over time.
12. Flag teleports as a single sample jump far beyond the allowed distance, unless the server itself moved the player. Why: legit teleports come from your own code and can be whitelisted with a short grace window.
13. Respond to movement violations by rubber-banding (setting the character back to the last good position) and counting strikes, not by instant bans. Why: lag spikes and phones on bad networks trigger false positives.
14. Never let the client set its own WalkSpeed, JumpPower or tool stats; set them on the server and re-check them in sanity checks. Why: client-side values are trivially changed.
15. Keep valuable unanchored parts owned by the server with `SetNetworkOwner(nil)` when players should not move them. Why: exploiters can take network ownership of unanchored parts near them.
16. For competitive movement (fighting, racing, sports), consider Roblox's Server Authority mode (Workspace AuthorityMode = Server), tested on a copy of the place first. Why: it runs movement on the server with client prediction, blocking speed and fly hacks, but it changes several engine settings and custom physics may need rework.
17. Treat the Device Trust API and client-side detectors as extra signals only. Why: Roblox says they do not replace server-side validation.
18. Ask "what happens if this fires 1,000 times a second with garbage?" for every new feature. Why: Roblox recommends this threat-model question; the answer shows the missing limit or check.

## Checklist
- [ ] No remote accepts a price, amount, reward or outcome from the client.
- [ ] Every handler checks rate, type, range, ownership, state and plausibility.
- [ ] No server-to-client RemoteFunction calls exist.
- [ ] World interactions verify distance on the server.
- [ ] Movement sanity check runs with lag tolerance and rubber-band response.
- [ ] Each new remote was fired with bad arguments in a test and did nothing.

## Examples
```lua
--!strict
local MAX_REACH = 18

Remotes.Collect.OnServerEvent:Connect(function(player: Player, node: unknown)
	if not RateLimit.check(player, "Collect") then return end
	if typeof(node) ~= "Instance" or not node:IsA("BasePart") then return end
	if not node:IsDescendantOf(workspace.Nodes) or not node:GetAttribute("Active") then return end
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not root or not root:IsA("BasePart") then return end
	if (root.Position - node.Position).Magnitude > MAX_REACH then return end
	EconomyService.rewardCollect(player, node)
end)
```

```lua
--!strict
-- Movement sanity check (shape). Values are rule-of-thumb starting points.
local CHECK_EVERY = 0.5
local TOLERANCE = 1.5 -- multiplier for lag bursts
local lastGood: { [Player]: Vector3 } = {}
game:GetService("Players").PlayerRemoving:Connect(function(p) lastGood[p] = nil end)

task.spawn(function()
	while true do
		task.wait(CHECK_EVERY)
		for _, player in game:GetService("Players"):GetPlayers() do
			local char = player.Character
			local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
			local hum = char and char:FindFirstChildOfClass("Humanoid")
			if not root or not hum then continue end
			local prev = lastGood[player]
			local maxDist = hum.WalkSpeed * CHECK_EVERY * TOLERANCE + 4
			local flat = Vector3.new(1, 0, 1)
			if prev and ((root.Position - prev) * flat).Magnitude > maxDist and not Teleports.recent(player) then
				root.CFrame = CFrame.new(prev) -- rubber-band
				Strikes.add(player, "speed")
			else
				lastGood[player] = root.Position
			end
		end
	end
end)
```

## Related
- [[Rate Limiting Client Requests]]
- [[Code Layout In Roblox Services]]
- [[Strict Typing And The Task Library]]
- [[Studio Test Modes]]
- [[Defining The Core Loop]]

## Sources
- https://create.roblox.com/docs/scripting/security/security-tactics — never trust client, network ownership, Touched and prompts, 1,000-per-second question, Device Trust
- https://devforum.roblox.com/t/full-release-ship-fair-and-competitive-games-with-server-authority/4727993 — Server Authority release, AuthorityMode, settings it changes, limitations
