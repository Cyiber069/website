# Graphics Quality Battery And Heat

> Make the game fully playable at the lowest graphics level and cheap enough to run for long sessions without overheating the phone.

## When to use
- Designing visuals, effects and lighting that must work on low settings.
- Building idle, AFK or long-session games (simulators, tycoons, grow games).
- Investigating frame rate that falls over time on phones.

## Rules
1. Test at the lowest graphics quality level as well as at maximum; the engine has 21 levels plus Automatic. Why: many phone players run low settings, where draw distance shrinks and many effects disappear.
2. Never carry gameplay information only in shadows, particles, post-processing, distant detail or subtle lighting. Why: those are what low settings reduce or remove, so the clue vanishes for exactly the players on cheap phones.
3. Give key objects (collectibles, doors, enemies, the next goal) solid colour, outline or billboard markers that survive low quality. Why: readable shapes and colours work at every level; see [[Lighting And Readability]].
4. Remember players on Automatic quality can have their level change during play, and set graphics to maximum when profiling to remove that effect. Why: automatic adjustment changes what you are measuring.
5. Set MeshPart RenderFidelity to Automatic or Performance and use Box or Hull collision for decoration. Why: distant detail and precise collision cost frame time on every device.
6. Disable CastShadow on small or distant parts and Shadows on lights that do not need them, and keep light count and range small. Why: shadows and many lights are heavy on mobile GPUs.
7. Avoid stacked transparent parts, large always-on particle emitters and frequent ParticleEmitter property changes. Why: overdraw and particle updates are among the costliest mobile render work.
8. Offer an in-game low-effects setting that hides optional decoration and effects, tagged with CollectionService. Why: players with hot or slow phones can help themselves without leaving.
9. Play on a real phone for 10 to 15 minutes of active play and watch for a steady frame-rate drop. Why: a gradual decline is thermal throttling, which short tests never show.
10. If throttling appears, cut sustained load in the hot paths the MicroProfiler shows, not one-off spikes. Why: heat comes from constant work every frame.
11. Move non-urgent per-frame work off RenderStepped and Heartbeat to slower loops or events, and spread big jobs across frames with task.wait. Why: constant per-frame work is both the main frame-time cost and the main heat source.
12. Make AFK and menu states light: pause decorative effects, stop camera motion and update counters a few times per second rather than every frame (rule of thumb). Why: idle players may leave the phone running for hours, and a hot phone ends the session.
13. Do not rely on the frame rate being higher than 60 on phones. Why: the default client cap is 60 FPS and only Windows users can raise it, so effects and timing must be correct at 60 and below.

## Checklist
- [ ] The game was played at the lowest quality level and every goal, enemy and pickup was still visible.
- [ ] No gameplay information relies only on shadows, particles or post-effects.
- [ ] Decorative meshes use Automatic or Performance fidelity and simple collision.
- [ ] A low-effects toggle exists and works.
- [ ] A 10 to 15 minute real-phone session showed no steady frame decline, or the cause was fixed.
- [ ] AFK and menu screens pause decorative work.

## Examples
Low-effects toggle driven by tags:

```lua
--!strict
local CollectionService = game:GetService("CollectionService")

local function setLowEffects(on: boolean)
	for _, inst in CollectionService:GetTagged("OptionalFX") do
		if inst:IsA("ParticleEmitter") or inst:IsA("Beam") or inst:IsA("Trail") then
			inst.Enabled = not on
		elseif inst:IsA("BasePart") then
			inst.LocalTransparencyModifier = if on then 1 else 0
		end
	end
end

return setLowEffects
```

Newly streamed tagged objects also need the current setting applied through GetInstanceAddedSignal.

## Related
- [[Lighting And Readability]]
- [[Part Count And Performance Budgets]]
- [[Memory Budgets And Profiling Tools]]
- [[Testing On Real Low-End Devices]]
- [[Feedback And Juice]]

## Sources
- https://create.roblox.com/docs/reference/engine/enums/QualityLevel — Automatic plus 21 quality levels
- https://devforum.roblox.com/t/most-roblox-games-are-unplayable-at-graphics-quality-levels-higher-than-1-due-to-low-frame-rates-and-lag/2797510 — player and engineer observations of low render distance and removed effects at level 1
- https://create.roblox.com/docs/performance-optimization/improve — render fidelity, shadows, transparency, particles, per-frame work
- https://create.roblox.com/docs/performance-optimization/identify — set quality to maximum when profiling, default 60 FPS cap raisable only on Windows
- https://create.roblox.com/docs/performance-optimization/test-on-hardware — 10 to 15 minute sessions to detect thermal throttling
