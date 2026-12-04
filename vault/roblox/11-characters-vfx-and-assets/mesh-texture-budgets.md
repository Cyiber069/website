# Mesh And Texture Budgets

> Hold every imported mesh and texture to clear triangle, resolution and collision budgets, and reuse assets wherever you can, so the game loads fast and fits in a low-end phone's memory.

## When to use
- Importing meshes, textures or SurfaceAppearances from Blender or another tool.
- Reviewing art from a contractor or the Creator Store.
- Investigating high client memory or long load times.

## Rules
1. Keep every mesh under the hard limit of 20,000 triangles and set a much lower budget per asset type in the project notes (rule of thumb: small props in the hundreds, hero pieces a few thousand). Why: the hard limit is a ceiling, not a target, and phones pay for every triangle repeated across the map.
2. Upload each mesh once and duplicate it in Studio. Why: identical meshes with the same textures are drawn in one call, while each re-upload is treated as a different mesh.
3. Cap textures at 1024 by 1024, keep major textures around 512 or smaller and minor ones at 256 or smaller. Why: texture memory depends on pixel count, so a 1024 texture costs four times a 512 one.
4. Share one texture across colour variants and tint it with SurfaceAppearance.Color or part colour. Why: one texture in memory instead of one per colour.
5. Use trim sheets for environment kits and sprite sheets for UI. Why: many objects then sample one texture, which saves memory and keeps style consistent.
6. Export clean meshes: watertight, no zero-thickness faces, quads or triangles rather than n-gons, frozen transforms, and a sensible pivot. Why: messy exports import with holes, wrong shading or offset pivots.
7. Set RenderFidelity to Automatic or Performance unless close-up detail is essential. Why: distant copies then use lower detail.
8. Use Box CollisionFidelity for small or non-interactive meshes, Box or Hull for medium ones, and an invisible simple part as the collider for large complex meshes. Why: precise collision decomposition is expensive and stays in memory.
9. Turn off CanCollide, CanTouch and CanQuery on meshes that are only decoration. Why: their collision data and query cost then disappear.
10. Keep decals and SurfaceGuis on world objects to a minimum. Why: decals batch poorly and add draw calls.
11. Make rarity and colour variants of pets and items from the same mesh rather than new meshes. Why: catalogue size then grows without memory growing with it.
12. Run a script that lists MeshPart names with their MeshIds and fix names that have many different IDs. Why: that pattern reveals the same model uploaded several times.
13. Preload only loading-screen images, key menu images and spawn-area assets with ContentProvider. Why: preloading everything lengthens joining and the rest loads on demand anyway.
14. Watch client memory by category in the Developer Console after each art batch. Why: it shows whether textures, meshes or something else grew.
15. Name and tag imported assets consistently (for example Zone_Asset_Variant) and keep originals in a source folder outside the place. Why: art gets replaced and re-exported often, and naming makes that safe.

## Checklist
- [ ] No mesh exceeds its budget and none approaches 20,000 triangles without reason.
- [ ] No texture exceeds 1024, and most are 512 or smaller.
- [ ] Colour variants share one texture.
- [ ] Decorative meshes use simple collision with collision, touch and query off.
- [ ] A duplicate-MeshId check was run.
- [ ] Preloading covers only the spawn and menus.

## Examples
Duplicate upload finder for the command bar:

```lua
local byName: { [string]: { [string]: number } } = {}
for _, d in workspace:GetDescendants() do
	if d:IsA("MeshPart") then
		local ids = byName[d.Name] or {}
		ids[d.MeshId] = (ids[d.MeshId] or 0) + 1
		byName[d.Name] = ids
	end
end
for name, ids in byName do
	local unique = 0
	for _ in ids do unique += 1 end
	if unique > 1 then
		print(name, "has", unique, "different MeshIds")
	end
end
```

Starting budgets to adapt (rule of thumb, confirm on your target phone):

| Asset | Triangles | Texture |
|---|---|---|
| Small prop (coin, rock) | Hundreds | Shared trim or 256 |
| Pet | Low thousands | 256 to 512 |
| Building kit piece | Hundreds to low thousands | Trim sheet |
| Hero landmark | A few thousand | 512 to 1024 |

## Related
- [[Part Count And Performance Budgets]]
- [[Terrain Versus Parts And Modular Kits]]
- [[Art Style And Material Palettes]]
- [[Pets And Followers]]
- [[Creator Store Asset Vetting]]
- [[12 Mobile and Performance]]

## Sources
- https://create.roblox.com/docs/art/modeling/specifications — 20,000-triangle limit, watertight geometry, frozen transforms, bone influences.
- https://create.roblox.com/docs/performance-optimization/improve — instancing, duplicate MeshId check, texture memory by pixel count, 512 and 256 guidance, tinting, trim and sprite sheets, collision fidelity, decals, preloading.
- https://create.roblox.com/docs/tutorials/curriculums/environmental-art/develop-polished-assets — trim sheets up to 1024 and square.
