# Lighting And Readability

> Light the world so that interactables, hazards and paths stand out at a glance on a small, dim phone screen, and add sky, atmosphere and post-processing only where they help.

## When to use
- Setting up the Lighting service, sky and atmosphere for a new place.
- Adding post-processing or changing time of day.
- Fixing reports that players cannot see collectables, paths or hazards.

## Rules
1. Make four things instantly distinguishable before thinking about mood: walkable ground, usable objects, things that hurt, and backdrop. Why: a beautiful scene in which the collectable blends into the floor slows the loop.
2. Separate gameplay objects from their surroundings by brightness, not only hue, and verify with a greyscale check (temporary ColorCorrectionEffect, Saturation -1). Why: brightness contrast survives poor screens and colour-vision differences.
3. Keep one colour meaning per colour across the whole game (for example gold for collectable, red for danger, grey with a lock icon for locked). Why: a meaning learned once is read everywhere.
4. Light core areas with bright, clear daytime, and if a zone must be dark for mood, light its paths and interactables locally. Why: dark scenes are hard to read on phones, especially outdoors.
5. Choose LightingStyle deliberately: Soft for the classic, flat Roblox look and Realistic for detailed directional shadows, and record the choice. Why: the old Technology property is deprecated and was replaced by LightingStyle plus PrioritizeLightingQuality.
6. Leave PrioritizeLightingQuality off unless lighting is central to the game. Why: when off, lighting quality scales down first on weak devices, which protects draw distance and frame rate for phone players.
7. Set these Lighting properties in Studio, not from scripts, and test every change on a phone. Why: LightingStyle and PrioritizeLightingQuality cannot be set by scripts, so the place file is the source of truth.
8. Tune Ambient and OutdoorAmbient so shadowed areas are still readable, rather than raising Brightness. Why: raising Brightness also raises contrast and can wash out lit surfaces.
9. Add an Atmosphere with mild Density and Haze to separate near zones from distant ones, and tune it together with the sky. Why: slight haze gives depth and makes landmarks pop, while heavy density hides them and lets the skybox show through.
10. Keep the sky calm and on-palette, and rotate a skybox only slowly around Y if at all. Why: a busy or fast-moving backdrop competes with the foreground for attention.
11. Use few point, spot and surface lights, keep their range small, and turn off their Shadows unless the shadow matters. Why: many shadow-casting lights are expensive on mobile.
12. Do not put gameplay information in shadows, bloom or sun rays. Why: shadows are automatically disabled below graphics quality level 4, and low settings drop effects.
13. Keep BloomEffect, DepthOfFieldEffect and heavy ColorCorrection mild in the Lighting service. Why: bloom washes out bright UI text and depth of field blurs distant goals the player needs to see.
14. Put per-player effects (menu blur, low-health tint, reward flash) under the Camera from a client script, and global effects (sun rays, base grading) under Lighting. Why: effects under Lighting apply to everyone, effects under the Camera apply to one player.
15. Choose a ColorGradingEffect tonemapper preset once for the whole game rather than per zone. Why: the default is vivid with high contrast and Retro is flatter, and switching between zones looks like a bug.
16. Use Highlight on the current objective only, and change an existing Highlight's properties instead of creating and destroying them. Why: when everything glows nothing is emphasised, and adding or removing highlights causes rebuild spikes.
17. Review the game at the lowest graphics quality and on phone emulation with screen brightness lowered. Why: that is how a large share of the audience sees it.

## Checklist
- [ ] Interactables remain obvious in a greyscale check.
- [ ] Each colour meaning is used consistently across zones.
- [ ] LightingStyle and PrioritizeLightingQuality were chosen deliberately and noted.
- [ ] Atmosphere and sky are tuned together and the horizon is calm.
- [ ] Dynamic shadow-casting lights are few and justified.
- [ ] No gameplay information depends on shadows or post-processing.
- [ ] Per-player effects live under the Camera.
- [ ] The scene is readable at the lowest graphics quality.

## Examples
Mapping from the deprecated Technology values, useful when reading old guides:

| Old Technology | LightingStyle | PrioritizeLightingQuality |
|---|---|---|
| Future | Realistic | On |
| ShadowMap | Soft | On |
| Voxel | Soft | Off |

A typical bright simulator starting point: LightingStyle Soft, PrioritizeLightingQuality off, midday ClockTime, Atmosphere with low Density and a little Haze, a mild Bloom, and a plain stylized skybox in the palette's sky colour.

Client-side low-health tint (per-player, so under the Camera):

```lua
--!strict
local camera = workspace.CurrentCamera
local tint = Instance.new("ColorCorrectionEffect")
tint.TintColor = Color3.fromRGB(255, 200, 200)
tint.Enabled = false
tint.Parent = camera

local function setLowHealth(isLow: boolean)
	tint.Enabled = isLow
end

return setLowHealth
```

## Related
- [[Art Style And Material Palettes]]
- [[Map Layout And Wayfinding]]
- [[Part Count And Performance Budgets]]
- [[UI Scaling And Constraints]]
- [[Hit Reward And Rarity Effects]]

## Sources
- https://devforum.roblox.com/t/let-there-be-unified-light-unified-lighting-is-fully-live/3401512 — LightingStyle Soft and Realistic, PrioritizeLightingQuality trade-off, mapping from Technology, not scriptable.
- https://create.roblox.com/docs/reference/engine/classes/Lighting — Technology deprecated; LightingStyle and PrioritizeLightingQuality properties.
- https://create.roblox.com/docs/environment/lighting — Ambient, OutdoorAmbient, Brightness, ClockTime and exposure properties.
- https://create.roblox.com/docs/environment/atmosphere — Density, Offset, Haze, Glare, Decay and interaction with the skybox.
- https://create.roblox.com/docs/environment/skybox — six-face skybox, SkyboxOrientation and slow Y rotation.
- https://create.roblox.com/docs/environment/post-processing-effects — effects under Lighting versus Camera, ColorGradingEffect presets.
- https://create.roblox.com/docs/effects/highlighting — Highlight limits and spike cost of adding or removing.
- https://create.roblox.com/docs/performance-optimization/improve — shadows disabled below quality level 4, light shadows and range.
