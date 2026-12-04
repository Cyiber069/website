# Memory Budgets And Profiling Tools

> Measure memory and frame time with the Developer Console, MicroProfiler and Performance dashboard, find the real bottleneck, and keep phones and servers inside their budgets.

## When to use
- Setting or checking memory and frame-time budgets.
- Investigating lag, stutter, crashes or out-of-memory exits.
- Before release and after any update that adds assets or systems.

## Rules
1. Use a 16.67 ms frame-time budget for 60 FPS on both client and server; server heartbeat is capped at 60. Why: any frame over that budget is a visible hitch or a server slowdown that raises ping.
2. Judge stutter by spikes, not averages. Why: a steady 50 FPS feels better than 60 FPS with regular spikes.
3. Measure frame rate in the real client (Shift+F5 overlay), not in Studio. Why: Studio's own overhead skews the numbers.
4. Open the Developer Console with F9, by typing /console in chat, or from Settings in the Roblox menu, including on a phone. Why: it is the only built-in memory and log view that works on every device.
5. Read the Memory tab by category: LuaHeap, InstanceCount and PlaceScriptMemory for scripts; GraphicsTexture, GraphicsMeshParts and Sounds for assets. Why: the category tells you whether to fix code or content.
6. Use Luau heap snapshots in the Memory tab to compare allocations before and after a play session. Why: a growing table or connection list shows up as growth between snapshots.
7. Disconnect every connection you create and remove per-player table entries on PlayerRemoving. Why: leaked connections and player keys are the classic slow server memory leak.
8. Enable Workspace.PlayerCharacterDestroyBehavior or clean up characters yourself. Why: player and character objects otherwise persist after a player leaves.
9. Open the MicroProfiler with Ctrl+F6 (Cmd+F6) on desktop; on a phone enable it in settings and open the shown address (default port 1338) from a browser on the same network. Why: it shows exactly which task fills each frame on the real device.
10. Read MicroProfiler colours as a pointer: orange means worker threads (scripts, physics, animation) took longest, blue means the main render thread, red means rendering with GPU wait over 2.5 ms. Why: the colour tells you whether to optimise code, physics or visuals.
11. Wrap suspect code in debug.profilebegin("Label") and debug.profileend(). Why: your own labels make script cost visible next to engine tasks.
12. Profile the server from the Developer Console MicroProfiler Server tab (up to 60 frames, edit permission required). Why: server lag needs a server profile; client profiles cannot show it.
13. Keep server memory under 50% of the server's total; Roblox estimates total as 6.25 GiB plus 100 MiB per maximum player, and the dashboard guidance suggests staying under about 3 GB. Why: servers grow as players join and do not shrink when they leave.
14. Keep most textures at 512x512 or smaller and minor ones at 256x256 or smaller. Why: texture memory depends on pixel size, not file size, and textures dominate phone memory.
15. Investigate client memory when crash rate exceeds about 2 to 3% or rises on supported devices, and watch the out-of-memory exits chart after each update. Why: high memory alone is not a bug, but crashes and OOM exits are.
16. Compare Performance dashboard charts by place version and platform after every release (charts need at least 100 DAU). Why: version comparison is the fastest way to catch a regression that only hits one device class.

## Checklist
- [ ] Client frame time measured on a real device in the busiest area.
- [ ] Memory tab categories recorded for the baseline phone.
- [ ] No growth in LuaHeap or InstanceCount across a long session with players joining and leaving.
- [ ] MicroProfiler checked for spikes on the slowest scene.
- [ ] Server profile and server memory checked with a full server.
- [ ] Textures within 512/256 limits.
- [ ] Dashboard crash and OOM charts compared with the previous version.

## Examples
Per-player cleanup that avoids the most common leak:

```lua
--!strict
local Players = game:GetService("Players")

local sessions: {[Player]: {conn: RBXScriptConnection, cash: number}} = {}

Players.PlayerAdded:Connect(function(player)
	local conn = player.CharacterAdded:Connect(function() end)
	sessions[player] = { conn = conn, cash = 0 }
end)

Players.PlayerRemoving:Connect(function(player)
	local s = sessions[player]
	if s then
		s.conn:Disconnect()
		sessions[player] = nil
	end
end)
```

| Symptom | First tool | Likely cause |
| --- | --- | --- |
| Lag grows over hours | Memory tab, heap snapshots | Leaked connections or tables |
| Orange spikes | MicroProfiler + profile labels | Heavy per-frame script or physics |
| Red frames on phone | MicroProfiler | Textures, transparency, particles |
| High ping for everyone | Server MicroProfiler, Server Jobs | Server heartbeat below 60 |

## Related
- [[Part Count And Performance Budgets]]
- [[Testing On Real Low-End Devices]]
- [[Network And Remote Traffic]]
- [[Launch Metrics To Measure]]
- [[Graphics Quality Battery And Heat]]

## Sources
- https://create.roblox.com/docs/performance-optimization/identify — frame budgets, server memory estimate, crash thresholds, measurement tools
- https://create.roblox.com/docs/studio/microprofiler — shortcuts, mobile port, colours, server recording, profile labels
- https://create.roblox.com/docs/studio/developer-console — opening methods, Memory tab, heap snapshots
- https://create.roblox.com/docs/performance-optimization/improve — memory categories, connection and character cleanup, texture sizes
- https://create.roblox.com/docs/production/analytics/performance — dashboard metrics, 3 GB guidance, version comparison, 100 DAU threshold
