# Particle Emitters Beams And Trails

> Build effects as small, reusable, client-side recipes from ParticleEmitters, Beams and Trails, so they look punchy and still hold frame rate on phones.

## When to use
- Making any particle effect: sparkles, dust, smoke, auras, bursts.
- Adding objective pointers, energy links, waterfalls or force fields with Beams.
- Adding sword swings, dash streaks or projectile tails with Trails.

## Rules
1. Play cosmetic effects on clients: the server fires one remote with the effect name and position, and each client spawns the effect. Why: server-created effects replicate as instances and cost bandwidth and server time for something that affects no rules.
2. Author every effect once as a template in ReplicatedStorage with emitters disabled, and clone or reuse it from a client module. Why: tuning lives in one place and code only says "play coin burst here".
3. Use Emit(count) for one-shot bursts and Rate only for continuous ambience, and call Clear() before re-emitting a reused burst emitter. Why: a burst should not leave a trickle running, and stale particles make repeated bursts look muddy.
4. Keep Rate low: the maximum is 400 per second per emitter (100 on mobile), and live particles roughly equal Rate times Lifetime. Why: the cap silently limits phones, and every live particle costs fill rate.
5. Keep burst Lifetime short (rule of thumb: 0.3 to 1 second for hit and pickup bursts); Lifetime is capped at 20 seconds. Why: short, snappy bursts read as feedback, long ones read as clutter.
6. Shape Size and Transparency over life with NumberSequences, usually growing fast then shrinking or fading to nothing. Why: particles that pop out of existence at full size look cheap.
7. Set LightEmission to 1 for glows, sparkles and magic, and leave it at 0 for smoke, dust and debris. Why: 1 is additive blending that makes particles glow, which looks wrong on solid materials.
8. Set LightInfluence to 0 on effects that must stay bright in any lighting, such as rewards and rarity auras. Why: they then ignore dark scenes and night time.
9. Use ZOffset to push an effect in front of or behind its parent part. Why: it changes draw order without changing on-screen size, so auras are not swallowed by the model.
10. Use flipbooks (Grid2x2, 4x4 or 8x8, up to 30 fps) for animated flames, smoke and impacts, and make the effect still read if flipbooks are dropped. Why: clients can disable flipbooks when memory is low, which is common on older phones.
11. Make particle textures small, white or greyscale PNGs with transparency, and colour them with the emitter's Color. Why: one texture then serves every colour variant, and reused textures cost less memory than unique ones.
12. Keep particles small and few on screen at once, and never cover the screen with stacked transparent layers. Why: large particles cost fill rate and overlapping transparency multiplies overdraw on mobile GPUs.
13. Pool effects and cap how many play at once, dropping the oldest or skipping new ones when the cap is hit. Why: a crowd of players all clicking can otherwise spawn hundreds of emitters in one frame.
14. Do not change emitter properties every frame. Why: changing ParticleEmitter properties has a noticeable performance cost.
15. Use a Beam between two attachments for objective pointers, links and flowing surfaces, with FaceCamera on for thin beams and a scrolling texture for motion. Why: one Beam replaces many parts or particles and reads clearly at any distance.
16. Put a Trail's two attachments at the base and tip of the moving object, keep Lifetime short, and enable it only during the swing or dash. Why: a short trail reads as speed, an always-on trail smears across the screen.
17. Check every effect at the lowest and highest graphics quality. Why: visuals vary with the player's quality level and many phone players run low settings.

## Checklist
- [ ] Effects spawn on clients from a server signal, not on the server.
- [ ] Templates live in ReplicatedStorage and are reused or pooled.
- [ ] Bursts use Clear() plus Emit(), ambience uses a low Rate.
- [ ] Glows use LightEmission 1; reward effects use LightInfluence 0.
- [ ] Textures are small, shared and tinted by Color.
- [ ] A cap limits simultaneous effects.
- [ ] Effects were viewed at lowest and highest quality.

## Examples
Client burst helper with a simple concurrency cap:

```lua
--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local templates = ReplicatedStorage:WaitForChild("VFX")
local MAX_ACTIVE = 12
local active = 0

local Vfx = {}

function Vfx.burst(name: string, at: Vector3, count: number)
	if active >= MAX_ACTIVE then
		return -- shortcut: drops effects under load, upgrade to a priority queue if key effects get dropped
	end
	local template = templates:FindFirstChild(name)
	if not template or not template:IsA("BasePart") then
		return
	end
	active += 1
	local holder = template:Clone()
	holder.Anchored = true
	holder.CanCollide = false
	holder.CanQuery = false
	holder.CanTouch = false
	holder.Transparency = 1
	holder.Position = at
	holder.Parent = workspace
	for _, child in holder:GetDescendants() do
		if child:IsA("ParticleEmitter") then
			child:Clear()
			child:Emit(count)
		end
	end
	task.delay(2, function()
		holder:Destroy()
		active -= 1
	end)
end

return Vfx
```

Recipe starting points (tune by eye):

| Effect | LightEmission | Lifetime | Notes |
|---|---|---|---|
| Coin sparkle burst | 1 | 0.3 to 0.6 s | Emit 8 to 15, size shrinks to 0 |
| Dust puff on landing | 0 | 0.4 to 0.8 s | Grey, upward drift, fades out |
| Legendary aura | 1 | 1 to 1.5 s | Low Rate, LightInfluence 0, ZOffset forward |
| Sword swing | n/a | Trail 0.15 to 0.25 s | Enabled only during the swing |

## Related
- [[Hit Reward And Rarity Effects]]
- [[Feedback And Juice]]
- [[Part Count And Performance Budgets]]
- [[Mesh And Texture Budgets]]
- [[Map Layout And Wayfinding]]

## Sources
- https://create.roblox.com/docs/effects/particle-emitters — Rate caps, Lifetime cap, LightEmission, LightInfluence, ZOffset, Squash, flipbooks, texture and fill-rate guidance, testing at quality levels.
- https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter — Emit, Clear, Rate times Lifetime, property list.
- https://create.roblox.com/docs/effects/beams — attachments, curves, width, FaceCamera, texture modes.
- https://create.roblox.com/docs/effects/trails — attachments, Lifetime, FaceCamera, typical uses.
- https://create.roblox.com/docs/performance-optimization/improve — particles batch poorly and property changes are costly.
