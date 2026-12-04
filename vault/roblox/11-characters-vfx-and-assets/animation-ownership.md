# Animation Ownership And Publishing

> Publish every animation under the account or group that owns the experience, keep the source files, and load and play tracks the standard way, so animations never silently fail in live servers.

## When to use
- Publishing animations for a new game or after moving a game to a group.
- Debugging animations that play in Studio for one person but not for players.
- Writing animation playback code for characters, NPCs and pets.

## Rules
1. Publish each animation under the same owner as the experience: your user account for a personal game, the group for a group game. Why: an animation the experience owner does not own, and has not been granted, fails to load in that experience.
2. Decide the final owner (user or group) before animating, and publish to that owner from day one. Why: moving a game to a group later means republishing every animation and updating every ID.
3. When another account or group must use an animation, grant it on the animation's Creator Hub page under Permissions, using the Collaborators or Experiences tab. Why: animation sharing went live in August 2025 and grants are now the supported route instead of re-uploading.
4. Never use animation IDs copied from other games, videos or free models. Why: they fail to load in your experience and you have no right to them; animate your own or use assets whose creator granted use.
5. Keep the source of every animation (rig plus keyframes in a dedicated animation place, or the file from your animation tool) under version control. Why: republishing after an ownership change is only possible if you still have the source.
6. Store every animation ID in one shared module, keyed by name, and never hard-code IDs in scripts. Why: a republish then means changing one file.
7. Load animations through the Animator inside the Humanoid or AnimationController, and cache the returned tracks instead of calling LoadAnimation on every play. Why: reloading wastes work and stacks duplicate tracks.
8. Set priorities deliberately: Idle for idles, Movement for walk and run, Action (up to Action4) for attacks and emotes. Why: a wrongly prioritised attack is overridden by the walk cycle and looks broken.
9. Use named animation events (markers) with GetMarkerReachedSignal for hit frames, footsteps and effect timing, not task.wait timers. Why: markers stay in sync when the animation's speed or length changes.
10. Play the local player's own character animations from a client script through its Animator. Why: animations played on the player's own character replicate to others, and client playback has no input delay.
11. Play NPC animations on clients where the NPC has no gameplay-critical timing. Why: server-side NPC animation adds server and network load for something purely visual.
12. Override default walk, run, idle and jump animations through Avatar Settings Animation Clips or a forked Animate script, not by deleting the default script mid-game. Why: the supported overrides keep emotes and state changes working.
13. Use Weight on variant idle animations to control how often each plays. Why: the default Animate script picks variants at random weighted by that value.
14. Remove leftover animation-editor data (such as saved keyframe folders) from rigs before shipping. Why: it replicates with every clone of the model for no benefit.
15. Test animations in a published server with an account that is not the owner, not only in Studio. Why: permission problems often stay hidden in Studio for the owner and appear only for players.

## Checklist
- [ ] Every animation is owned by, or granted to, the experience owner.
- [ ] No animation IDs come from other games or free models.
- [ ] Animation sources are saved and versioned.
- [ ] All IDs live in one shared module.
- [ ] Tracks are loaded once and cached.
- [ ] Priorities and hit-frame markers are set.
- [ ] A non-owner account tested animations in a live server.

## Examples
Shared ID module and cached track loader:

```lua
--!strict
local AnimationIds = {
	Swing = "rbxassetid://0", -- replace with your published ID
	Hatch = "rbxassetid://0",
}

local cache: { [Animator]: { [string]: AnimationTrack } } = {}

local function getTrack(animator: Animator, name: string): AnimationTrack?
	local id = (AnimationIds :: any)[name]
	if id == nil then
		return nil
	end
	local perAnimator = cache[animator]
	if perAnimator == nil then
		perAnimator = {}
		cache[animator] = perAnimator
		animator.Destroying:Connect(function()
			cache[animator] = nil
		end)
	end
	local track = perAnimator[name]
	if track == nil then
		local animation = Instance.new("Animation")
		animation.AnimationId = id
		track = animator:LoadAnimation(animation)
		perAnimator[name] = track
	end
	return track
end

return getTrack
```

Moving a personal game to a group: open the animation place, republish each animation to the group, paste the new IDs into the ID module, publish the game, then test with a non-owner account.

## Related
- [[Character Rigs R15 And R6]]
- [[Pets And Followers]]
- [[Creator Store Asset Vetting]]
- [[Code Layout In Roblox Services]]
- [[Studio Test Modes]]

## Sources
- https://devforum.roblox.com/t/sharing-animation-assets-with-connections-and-groups/3892540 — animation sharing with collaborators and experiences via the Permissions page, August 2025.
- https://create.roblox.com/docs/projects/assets/privacy — restricted assets need permission, grants to experiences are permanent.
- https://create.roblox.com/docs/animation/using — Animator, LoadAnimation, markers, Weight on variants.
- https://create.roblox.com/docs/reference/engine/classes/Animator — LoadAnimation signature and usage on the local character.
- https://create.roblox.com/docs/performance-optimization/improve — remove animation metadata from rigs, run NPC animations on clients.
- https://create.roblox.com/docs/studio/avatar-settings — Animation Clips overrides.
