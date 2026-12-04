# Memory Leaks And Profiling

> Disconnect what you connect, remove per-player state on leave, keep per-frame work tiny, and prove performance with the Script Profiler and MicroProfiler instead of guessing.

## When to use
- Writing systems that connect events, track players or run every frame.
- Server memory climbs with server age, or frame rate drops in busy servers.
- Before handing off a feature that spawns NPCs, effects or many parts.

## Rules
1. Disconnect every connection when its owner goes away, or destroy the owning instance or script. Why: the engine does not garbage-collect active connections or the values their callbacks capture.
2. Destroy or clean up Player and character objects on leave: enable `Workspace.PlayerCharacterDestroyBehavior`, or destroy them yourself in `PlayerRemoving` and `CharacterRemoving` with `task.defer`. Why: they are not destroyed automatically, so connections on them leak.
3. Remove every per-player table entry in `PlayerRemoving` (profiles, buckets, cooldowns, analytics flags). Why: tables filled on join and never cleared grow forever on long-running servers.
4. Group a feature's connections in one cleanup list (a "trove" or "maid") and clear it in one call. Why: one cleanup point is harder to forget than ten.
5. Call `Destroy` on instances you are finished with, never just set `Parent = nil`. Why: Destroy also disconnects their events and locks them.
6. Cancel threads you started with `task.cancel` when the feature stops. Why: a loop referencing a dead model keeps it in memory.
7. Keep per-frame RunService handlers (Heartbeat, PreRender, PreSimulation, PostSimulation) for work that truly needs every frame, such as camera. Why: Luau runs on the main thread, so every millisecond there lowers frame rate.
8. Throttle everything else: update UI on change, run AI or spawns on a 0.1-1 s loop, split big jobs across frames with `task.wait()`. Why: rule of thumb, most game logic does not need 60 updates a second.
9. Avoid serializing, deep-cloning or sorting large tables in hot paths. Why: Roblox names these as common frame-rate killers.
10. Pool frequently respawned NPCs, projectiles and effects instead of creating and destroying them. Why: creation and destruction cost more than reuse.
11. Disable Humanoid states NPCs never use with `SetStateEnabled` and spawn NPCs only near players. Why: Humanoids are expensive to simulate.
12. Profile with the Developer Console Script Profiler on Client and Server before optimising. Why: it lists functions by CPU time, so you fix the real hotspot.
13. Tag suspect code with `debug.profilebegin("Name")` and `debug.profileend()` and read it in the MicroProfiler. Why: tagged scopes show exactly how long your code takes per frame.
14. Watch LuaHeap, InstanceCount and PlaceScriptMemory in the console's Memory tab over a long test. Why: steady growth with a stable player count is a leak.
15. Keep client CPU time under about 16 ms per frame for 60 FPS on the target phone. Why: that is the frame budget the performance dashboard measures against.

## Checklist
- [ ] Every `Connect` has a matching disconnect or a destroyed owner.
- [ ] `PlayerRemoving` clears every per-player table.
- [ ] Player and character cleanup is enabled or done manually.
- [ ] No heavy work runs on per-frame events.
- [ ] Script Profiler was run on client and server for the new feature.
- [ ] A 20-minute test showed no steady memory growth.

## Examples
```lua
--!strict
-- Minimal cleanup list
local Cleanup = {}
Cleanup.__index = Cleanup

export type Cleanup = typeof(setmetatable({} :: { items: { any } }, Cleanup))

function Cleanup.new(): Cleanup
	return setmetatable({ items = {} }, Cleanup)
end

function Cleanup.add<T>(self: Cleanup, item: T): T
	table.insert(self.items, item)
	return item
end

function Cleanup.clean(self: Cleanup)
	for _, item in self.items do
		if typeof(item) == "RBXScriptConnection" then item:Disconnect()
		elseif typeof(item) == "Instance" then item:Destroy()
		elseif typeof(item) == "thread" then task.cancel(item)
		elseif type(item) == "function" then item() end
	end
	table.clear(self.items)
end

return Cleanup
```

| Symptom | Tool | Likely cause |
| --- | --- | --- |
| Server memory grows with server age | Memory tab, dashboard by-age chart | Per-player tables or connections not cleared |
| FPS drops in full servers | Script Profiler (Server), MicroProfiler | Per-frame loops over all players or parts |
| Phone frame drops near one area | MicroProfiler on device | Effects, NPC Humanoids, unanchored physics |

## Related
- [[Strict Typing And The Task Library]]
- [[Part Count And Performance Budgets]]
- [[StreamingEnabled Setup]]
- [[12 Mobile and Performance]]
- [[Launch Metrics To Measure]]

## Sources
- https://create.roblox.com/docs/performance-optimization/improve — connections not garbage-collected, player/character destroy behavior, tables, per-frame events, profilebegin, memory stats, NPC tips
- https://create.roblox.com/docs/studio/optimization/scriptprofiler — Script Profiler location, client/server, frequency, views
- https://create.roblox.com/docs/production/analytics/performance — 16 ms CPU for 60 FPS, server memory by age
