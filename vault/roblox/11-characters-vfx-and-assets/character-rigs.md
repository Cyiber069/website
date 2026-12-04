# Character Rigs R15 And R6

> Pick the avatar rig and Avatar Settings that suit the genre before writing animations or combat, so characters look right, collide fairly and stay cheap to render.

## When to use
- Starting a new game and setting Avatar Settings.
- Building combat, hitboxes, morphs or size-changing mechanics.
- Adding NPCs, bosses or custom creature rigs.

## Rules
1. Choose R6 Only, R15 Only or R15 and R6 in Studio's Avatar Settings before making any animation. Why: animations are made for one rig type and must be redone if the rig changes.
2. Prefer R15 for social, dress-up, roleplay and collection games. Why: R15 supports layered clothing, modern bodies and emotes, which is much of what players express themselves with.
3. Consider R6 for classic combat, obby and nostalgia games that want simple, snappy animation. Why: R6 has six parts, so poses read clearly and animating is quicker, though it is the legacy stack.
4. Use the Consistent Gameplay preset (same height and one box collider for everyone) in competitive or PvP games. Why: players should not gain an advantage from a tiny avatar or a bulky accessory.
5. When enabling Single Collider, update scripts that expect HumanoidRootPart or torso parts to collide or that check exact part hierarchy. Why: a collision part is added at runtime and collision moves to it.
6. Read character height from your chosen setting, not by measuring parts when the character spawns. Why: scaling may not have applied yet when your script runs.
7. Remember that a custom StarterCharacter bypasses Avatar Settings entirely. Why: settings you tuned there will silently not apply.
8. Wait for the character to be ready (CharacterAdded, then the parts you need, or CharacterAppearanceLoaded for appearance) before attaching tools, pets or effects. Why: attaching to a half-built character fails or attaches to the wrong part.
9. Apply morphs, outfits and team uniforms on the server with HumanoidDescription and Humanoid:ApplyDescription. Why: it is the supported way to change a whole look and replicates correctly.
10. Detect combat hits with server-side spatial queries (GetPartBoundsInBox or raycasts at the swing's hit frame) instead of Touched on limbs. Why: Touched on animated limbs is unreliable and easy to exploit.
11. Change character scale in steps rather than every frame in size-growth games. Why: scale changes trigger costly rebuilds of the character's render data.
12. Use AnimationController instead of Humanoid for static or decorative NPCs, and disable unused Humanoid states (such as Climbing) on the rest. Why: Humanoids are expensive and unused states still cost.
13. Turn on Workspace.EnableSLIMAvatars in games with crowded servers. Why: distant avatars then render from lighter generated models.
14. Turn off accessory VFX, sounds and emissives in Avatar Settings for competitive or horror games where they distract. Why: flashy accessories can hide hits or ruin a dark mood.
15. Build custom creature rigs to the mesh specification: frozen transforms, root at the origin, at most four bone influences per vertex, under 20,000 triangles per mesh. Why: rigs outside the specification import badly or deform wrongly.

## Checklist
- [ ] Rig type was chosen in Avatar Settings before any animation was made.
- [ ] Competitive games use Consistent Gameplay or an equivalent fixed collider.
- [ ] Scripts do not measure character parts for height on spawn.
- [ ] Hit detection uses server-side spatial queries.
- [ ] Decorative NPCs use AnimationController.
- [ ] Custom rigs meet the mesh specification.

## Examples
Choosing a rig by genre:

| Genre | Usual choice | Reason |
|---|---|---|
| Dress-up, roleplay, social hangout | R15 | Layered clothing, emotes, body variety |
| Pet and collection simulators | R15 | Players show their avatars |
| Classic sword fighting, nostalgia obby | R6 | Simple, readable poses |
| Battlegrounds or PvP | Either, with Consistent Gameplay | Fair hitboxes matter more than the rig |

Server-side hit check on the swing's hit frame:

```lua
--!strict
local function hitTargets(attacker: Model, origin: CFrame, size: Vector3): { Model }
	local params = OverlapParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { attacker }
	local hits: { Model } = {}
	local seen: { [Model]: boolean } = {}
	for _, part in workspace:GetPartBoundsInBox(origin, size, params) do
		local model = part:FindFirstAncestorOfClass("Model")
		if model and not seen[model] and model:FindFirstChildOfClass("Humanoid") then
			seen[model] = true
			table.insert(hits, model)
		end
	end
	return hits
end

return hitTargets
```

## Related
- [[Animation Ownership And Publishing]]
- [[Server-Authoritative Remotes]]
- [[Part Count And Performance Budgets]]
- [[Mesh And Texture Budgets]]
- [[Pets And Followers]]

## Sources
- https://create.roblox.com/docs/studio/avatar-settings — rig options, presets, body scale, collision modes, animation packs, accessory behaviours.
- https://devforum.roblox.com/t/introducing-avatar-settings-more-control-for-developers-better-expression-for-players/3828640 — StarterCharacter bypass, Single Collider script impact, reading height from settings, Consistent Gameplay.
- https://create.roblox.com/docs/performance-optimization/improve — Humanoid costs, AnimationController for static NPCs, SLIM avatars, scale-change rebuilds.
- https://create.roblox.com/docs/art/modeling/specifications — rig requirements, four influences per vertex, 20,000-triangle limit.
- https://create.roblox.com/docs/animation/using — Animator in Humanoid or AnimationController.
