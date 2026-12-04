# Guidance Arrows Beams And Highlights

> Makes you point players at the next target with world beams, bouncing arrows and highlights that are cheap, readable on phones and disappear when no longer needed.

## When to use
- Onboarding needs to lead the player to an object, zone or button.
- A quest or goal needs a "where do I go" pointer.
- Playtesters wander or ask where something is.

## Rules
1. Use a pointer instead of words whenever the instruction is "go there" or "tap this". Why: Roblox's onboarding techniques guide calls an arrow straight at the target better than making players search, and pointers need no translation.
2. Draw a world path with a `Beam` between an attachment on the character's root part and an attachment at the target. Why: a beam follows the player and the target with no per-frame code.
3. Set `FaceCamera` to true on guide beams. Why: a flat beam seen edge-on vanishes, and the camera angle changes constantly.
4. Use a chevron or arrow texture with `TextureMode` Wrap or Static and a positive `TextureSpeed` so the texture flows toward the target. Why: motion along the line shows direction, which a static line does not.
5. Create the beam on the client for the local player only. Why: guide lines are personal; replicated beams for every player clutter everyone's screen.
6. Add a bouncing arrow (a `BillboardGui` or small part above the target) for the final few studs. Why: a beam shows the route, an arrow shows the exact object among many similar ones.
7. Use a `Highlight` outline on the target object when it sits among look-alikes, such as the one egg the player can afford. Why: an outline separates the target without changing its art.
8. Use `DepthMode` AlwaysOnTop for targets behind walls and Occluded for targets already in view. Why: always-on-top through walls reads as "go around to it", while in view it adds noise.
9. Reuse one `Highlight` and change its `Adornee` and colours instead of creating and destroying highlights. Why: Roblox's highlighting docs say adding or removing highlights causes performance spikes while property changes are lightweight.
10. Stay well under the client limit of simultaneous highlights (the docs state 255, and disabled ones still count), and destroy highlights you will never use again. Why: extra highlights are silently ignored, so a guide can vanish without an error.
11. For UI targets, pulse the button (scale tween) and dim the rest of the screen only for a single critical step. Why: a spotlight works once, but repeated full-screen dimming feels like a forced tutorial.
12. Remove the pointer the moment the step is done, and never show two guide beams at once. Why: two lines split attention and a stale line points at nothing.
13. Fade a pointer out after the player has completed its step a few times, and give quests a toggle to re-enable it. Why: veterans do not want a line on screen; lost players want it back.
14. Point at shops and sell pads only when the player has something to buy or sell. Why: guidance that leads to an empty action teaches that the arrow lies.
15. Check every pointer on a phone-sized screen with the thumbsticks and buttons visible. Why: arrows placed near screen edges hide under touch controls; see [[Mobile-First HUD Zones]].

## Checklist
- [ ] Every "go here" step has a pointer and no text paragraph.
- [ ] Guide beams face the camera and animate toward the target.
- [ ] Beams and arrows exist only on the local client.
- [ ] Highlights are reused, not created per step.
- [ ] Only one guide is visible at a time and it disappears when the step completes.
- [ ] Pointers were checked on phone emulation with touch controls visible.

## Examples
Client guide beam to a target, reusing one beam:

```lua
--!strict
local Players = game:GetService("Players")
local player = Players.LocalPlayer

local beam = Instance.new("Beam")
beam.FaceCamera = true
beam.TextureMode = Enum.TextureMode.Static
beam.TextureLength = 2
beam.TextureSpeed = 1.5
beam.Width0, beam.Width1 = 1, 1
beam.Texture = "rbxassetid://0" -- replace with your chevron texture id

local targetAttachment = Instance.new("Attachment")
targetAttachment.Parent = workspace.Terrain

local function guideTo(position: Vector3?)
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not position or not root then
		beam.Parent = nil
		return
	end
	local from = root:FindFirstChild("GuideAttachment") or Instance.new("Attachment")
	from.Name = "GuideAttachment"
	from.Parent = root
	targetAttachment.WorldPosition = position
	beam.Attachment0 = from :: Attachment
	beam.Attachment1 = targetAttachment
	beam.Parent = workspace.Terrain
end
```

Which pointer for which job:

| Need | Tool |
| --- | --- |
| Route across the map | Beam from player to target |
| Exact object among similar ones | Highlight plus bouncing arrow |
| Button on the HUD | Pulse plus small arrow image |
| Target behind a wall | Highlight with AlwaysOnTop |

## Related
- [[Tutorial-Less Onboarding]]
- [[Map Layout And Wayfinding]]
- [[Mobile-First HUD Zones]]
- [[Spawn Area And First View]]
- [[11 Characters VFX and Assets]]

## Sources
- https://create.roblox.com/docs/reference/engine/classes/Beam — Attachment0/1, FaceCamera, TextureMode, TextureSpeed, Segments, CurveSize.
- https://create.roblox.com/docs/effects/highlighting — 255 highlight limit, DepthMode values, reuse over add/remove, first highlight GPU cost.
- https://create.roblox.com/docs/production/game-design/onboarding-techniques — arrows, highlights, trails and spotlight dimming as onboarding visuals.
