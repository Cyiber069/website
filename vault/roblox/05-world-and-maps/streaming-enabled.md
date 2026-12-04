# StreamingEnabled Setup

> Keep instance streaming on so each client loads only the world near its character, use the recommended settings, and write every client script to tolerate instances that are not there yet.

## When to use
- Creating a new place or converting an old one.
- Writing client code that touches world objects.
- Debugging pop-in, missing objects, nil errors or out-of-memory crashes.

## Rules
1. Keep Workspace.StreamingEnabled on (it is on by default for new places and can only be set in Studio). Why: join time and client memory then depend on the surroundings, not the whole map, which is what lets big maps run on phones.
2. Start with StreamingMinRadius 64 and StreamingTargetRadius 1024 and change them only for a measured reason. Why: these are the defaults Roblox recommends, and the gap between them is the buffer that prevents pauses.
3. Never set the minimum and target radius to the same value. Why: removing the buffer causes network pauses while the client waits for content.
4. Set StreamingIntegrityMode to PauseOutsideLoadedArea. Why: the player is paused instead of falling through or walking into unloaded space.
5. Replace the default pause modal with your own UI if it clashes, by disabling it and listening to Player.GameplayPaused. Why: the pause is then explained in your game's style.
6. Set StreamOutBehavior to Opportunistic. Why: clients unload distant content even without memory pressure, which reduces out-of-memory crashes on phones.
7. Set ModelStreamingBehavior to Improved. Why: models without parts then replicate shortly after join and models with parts stream in sensibly.
8. Make every model a script treats as one unit (shop stand, gate, vehicle, plot sign) Atomic, and call WaitForChild on the model rather than its parts. Why: an Atomic model's initial contents arrive together, so scripts never see half a model.
9. Use Persistent only for rare, small, essential models, and wait for Player.PersistentLoaded before client scripts touch them. Why: every persistent model removes streaming's benefit and must load before PersistentLoaded fires.
10. Use PersistentPerPlayer when only certain players need a model always loaded (for example their own plot sign or base core). Why: it stays persistent for those players and Atomic for everyone else.
11. Keep config, remotes and shared modules in ReplicatedStorage, not Workspace. Why: streaming only governs Workspace descendants.
12. Never index distant world objects directly at client startup. Why: `workspace.Zone5.Boss` may simply not be streamed in and will be nil.
13. Set up client behaviour for world objects through CollectionService tags and their added and removed signals. Why: one code path then handles objects present at join and objects that stream in or out later.
14. Before teleporting a character far away, call Player:RequestStreamAroundAsync on the server for the destination, then move. Why: otherwise the character can arrive before the ground does.
15. Add extra replication foci sparingly, and only near distant things that must keep simulating on the client. Why: each focus adds server load and client memory.
16. Replicate important property changes through the server rather than setting them only on the client. Why: local-only changes are lost when an instance streams out and back in.
17. Test with a lowered target radius, then walk and teleport across the whole map watching the Output window. Why: exaggerated streaming exposes nil assumptions before players find them.

## Checklist
- [ ] Streaming is on with radius values recorded and any change from default justified.
- [ ] StreamingIntegrityMode, StreamOutBehavior and ModelStreamingBehavior use the recommended values.
- [ ] Scripted multi-part models are Atomic; Persistent is rare and justified.
- [ ] No client script indexes far-away Workspace paths without tags or waiting.
- [ ] Teleports request streaming at the destination first.
- [ ] A full-map walk and teleport test with a low radius produced no client errors.

## Examples
Tag-driven client setup that survives streaming:

```lua
--!strict
local CollectionService = game:GetService("CollectionService")
local NodeView = require(script.Parent.NodeView)

local function setup(node: Instance) NodeView.attach(node) end
local function teardown(node: Instance) NodeView.detach(node) end

for _, node in CollectionService:GetTagged("ResourceNode") do
	setup(node)
end
CollectionService:GetInstanceAddedSignal("ResourceNode"):Connect(setup)
CollectionService:GetInstanceRemovedSignal("ResourceNode"):Connect(teardown)
```

Server-side teleport that streams the destination first:

```lua
--!strict
local function teleportTo(player: Player, target: CFrame)
	local ok, err = pcall(function()
		player:RequestStreamAroundAsync(target.Position)
	end)
	if not ok then
		warn("Stream request failed", err)
	end
	local character = player.Character
	if character then
		character:PivotTo(target)
	end
end
```

## Related
- [[Part Count And Performance Budgets]]
- [[Code Layout In Roblox Services]]
- [[Server-Authoritative Remotes]]
- [[Studio Test Modes]]
- [[Lobby And Spawn Hubs]]
- [[12 Mobile and Performance]]

## Sources
- https://create.roblox.com/docs/workspace/streaming — default radii, recommended integrity mode, Opportunistic stream-out, Improved model behaviour, ModelStreamingMode options, PersistentLoaded, replication foci, RequestStreamAroundAsync, local changes lost on stream-out.
