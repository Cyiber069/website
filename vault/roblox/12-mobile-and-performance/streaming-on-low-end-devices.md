# Streaming On Low-End Devices

> Use instance streaming so low-memory phones hold only the nearby world, and write client code that never assumes a distant part exists.

## When to use
- Any map larger than a single small arena.
- Fixing slow joins or crashes on 2 to 4 GB phones.
- Writing client scripts that reference Workspace objects.

## Rules
1. Turn on instance streaming for every game with more than one zone. Why: Roblox calls it the biggest lever for asset memory and join time.
2. Start from the defaults (StreamingMinRadius 64 studs, StreamingTargetRadius 1024 studs) and lower the target radius only after measuring. Why: the defaults are tuned, and guesses usually trade pop-in for little memory.
3. Keep StreamingTargetRadius larger than StreamingMinRadius. Why: the gap is the buffer that loads content before the player reaches it.
4. Consider StreamOutBehavior Opportunistic for big maps; the default LowMemory only streams out under memory pressure. Why: opportunistic removal keeps memory low on phones before they hit pressure.
5. Expect low-memory devices to load less content and skip predictive streaming. Why: your game will look emptier on cheap phones, so test there and keep landmarks in the min radius.
6. In client scripts, wait for or check streamed instances with WaitForChild with a timeout, FindFirstChild or CollectionService signals instead of direct indexing. Why: a part outside the radius is simply not there and direct indexing errors.
7. Set gameplay models that must arrive whole (a shop counter, an egg stand) to ModelStreamingMode Atomic. Why: Atomic models arrive with all their parts, so you only wait on the model.
8. Use Persistent mode only for a few small models the client always needs, and wait on Workspace.PersistentLoaded. Why: persistent content never streams out and costs memory on every device.
9. Use PersistentPerPlayer for things only one player needs always loaded, like their own plot in a tycoon. Why: it keeps one player's base loaded without forcing it on everyone.
10. Call Player:RequestStreamAroundAsync on the server before teleporting a player within the place. Why: it prefetches the destination so they do not land in an empty area.
11. Consider StreamingIntegrityMode PauseOutsideLoadedArea for games where falling through unloaded ground matters, and show your own UI from Player.GameplayPaused. Why: a short pause is better than falling out of the world.
12. Set ModelStreamingBehavior to Improved for new places, as the docs recommend. Why: it is the recommended model streaming behaviour going forward.
13. Test with a temporarily small streaming radius and walk the whole map with Output open. Why: missing-instance errors appear immediately instead of on a player's phone.

## Checklist
- [ ] Streaming is on, with radii measured rather than guessed.
- [ ] No client script indexes a Workspace object outside the min radius without waiting or checking.
- [ ] Gameplay-critical models use Atomic; Persistent use is minimal and justified.
- [ ] Teleports prefetch with RequestStreamAroundAsync.
- [ ] A small-radius walk-through produced no errors.
- [ ] Join time and memory measured on the baseline phone with streaming on.

## Examples
Client code that tolerates streaming:

```lua
--!strict
local CollectionService = game:GetService("CollectionService")

local function setupEgg(stand: Instance)
	-- stand is an Atomic model, so its children are present when it arrives
	local prompt = stand:FindFirstChildWhichIsA("ProximityPrompt", true)
	if prompt then
		prompt.ObjectText = "Basic Egg"
	end
end

for _, stand in CollectionService:GetTagged("EggStand") do
	setupEgg(stand)
end
CollectionService:GetInstanceAddedSignal("EggStand"):Connect(setupEgg)
```

Tags fire again each time a stand streams back in, so setup must be safe to run twice.

## Related
- [[StreamingEnabled Setup]]
- [[Memory Budgets And Profiling Tools]]
- [[Map Layout And Wayfinding]]
- [[Testing On Real Low-End Devices]]
- [[Designing For The Phone-First Player Base]]

## Sources
- https://create.roblox.com/docs/workspace/streaming — radius defaults, StreamOutBehavior, low-memory behaviour, model streaming modes, integrity mode, prefetching
- https://create.roblox.com/docs/performance-optimization/improve — streaming as the main asset-memory and load-time lever, testing scripts after enabling it
