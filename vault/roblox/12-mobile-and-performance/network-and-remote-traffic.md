# Network And Remote Traffic

> Send less, less often, and only what changed, so phones on weak connections stay responsive and the server never queues up.

## When to use
- Designing any RemoteEvent, RemoteFunction or replicated state.
- Investigating high ping, rubber-banding or delayed actions.
- Adding effects, NPCs or moving parts that every client sees.

## Rules
1. Replicate state when it changes, never every frame. Why: per-frame sends multiply by player count and fill the connection for nothing.
2. Send only the fields the receiver needs, as small values (ids and numbers, not whole tables or instances). Why: payload size is paid on every send to every player.
3. Batch many small updates into one remote call per short interval, for example one inventory delta per 0.1 to 0.25 s (rule of thumb). Why: fewer larger messages are cheaper than many tiny ones.
4. Throttle input-driven remotes on the client and rate-limit them on the server. Why: a held button or exploit loop otherwise floods the server; see [[Rate Limiting Client Requests]].
5. Never tween parts on the server with TweenService; send the target and let clients tween. Why: server tweens replicate every frame to every client.
6. Do not replicate purely visual effects; send a short event (what, where) and let each client build the effect. Why: particles, popups and flashes are free on the client and costly over the network.
7. Animate cosmetic motion (spinning coins, bobbing pickups, idle NPCs far away) on the client. Why: moving server parts replicate constantly and add server physics.
8. Use UnreliableRemoteEvent only for frequent, replaceable data like cosmetic positions, keep each message under 1,000 bytes, and include a sequence number. Why: unreliable messages can be dropped, throttled or arrive out of order, and larger ones may be dropped.
9. Prefer RemoteEvents over RemoteFunctions for client-to-server requests, and never invoke the client from the server. Why: a yielding invoke stalls the caller, and a client can stall a server InvokeClient forever.
10. Keep remote arguments simple: no functions, no mixed numeric and string keys, no nil holes, no metatables, and no instances the receiver cannot see. Why: these arrive changed or as nil.
11. Keep total traffic per player well under the community-measured soft limit of about 50 KB/s; one widely used guide suggests budgeting 25 KB/s for your own traffic (community claim, not official). Why: above the limit data queues and ping climbs fast.
12. Build large structures while parented to nil and parent the finished model once. Why: one ancestry change replicates far more cheaply than thousands of property changes.
13. Keep ReplicatedStorage lean and move assets not needed at join into ServerStorage. Why: everything in ReplicatedStorage is sent to every client at join.
14. Compare network ping and data ping; if data ping is much higher, inspect replication in the MicroProfiler. Why: the gap is your own traffic and server lag, which you can fix.
15. Test with Studio's Network Simulator and on a phone over mobile data before release. Why: local tests have no latency or loss, so traffic problems stay invisible.

## Checklist
- [ ] No remote fires every frame from the server.
- [ ] No server-side TweenService on replicated parts.
- [ ] Visual effects are client-built from short events.
- [ ] Unreliable remotes carry under 1,000 bytes with a sequence number.
- [ ] No server-to-client RemoteFunction invokes.
- [ ] ReplicatedStorage holds only what clients need at join.
- [ ] Data ping close to network ping in a full server test.
- [ ] Network Simulator and mobile-data tests done.

## Examples
Batching cash changes instead of sending each one:

```lua
--!strict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CashChanged = ReplicatedStorage.Remotes.CashChanged :: RemoteEvent

local dirty: {[Player]: number} = {}

local function setCash(player: Player, value: number)
	dirty[player] = value -- only latest value matters
end

task.spawn(function()
	while true do
		task.wait(0.2)
		for player, value in dirty do
			if player.Parent then
				CashChanged:FireClient(player, value)
			end
		end
		table.clear(dirty)
	end
end)

Players.PlayerRemoving:Connect(function(player)
	dirty[player] = nil
end)
```

Effect event: the server fires `HitEffect:FireAllClients(position, "Spark")` with two small values; each client spawns pooled particles locally.

## Related
- [[Server-Authoritative Remotes]]
- [[Rate Limiting Client Requests]]
- [[Multiplayer And Exploit Testing]]
- [[Memory Budgets And Profiling Tools]]
- [[Feedback And Juice]]

## Sources
- https://create.roblox.com/docs/performance-optimization/improve — replicate on change, no server tweens, client-side visuals, lean ReplicatedStorage
- https://create.roblox.com/docs/scripting/events/remote — UnreliableRemoteEvent behaviour and 1,000-byte guidance, argument limitations
- https://create.roblox.com/docs/performance-optimization/identify — network ping vs data ping, Network Simulation
- https://devforum.roblox.com/t/network-optimization-2021-preventing-high-latency-reducing-lag/1046078 — community-measured 50 KB/s soft limit, 25 KB/s suggestion, building offscreen, avoiding RemoteFunctions
