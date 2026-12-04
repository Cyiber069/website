# Building Maps Fast In Studio

> Get a playable, good-looking map in hours by blocking out with kits, generating terrain, reusing vetted assets and only then polishing what players actually see.

## When to use
- Starting the map of a new simulator, tycoon, obby or tower defense game.
- Choosing between terrain tools, part kits, the Creator Store, procedural models and AI generation.
- An agent has to place many objects quickly through Studio or MCP.

## Rules
1. Block out the whole play space in grey parts before any art, timing a walk from spawn to the first goal. Why: layout changes are free in greybox and expensive after detailing; see [[Map Layout And Wayfinding]].
2. Use the Terrain Editor's Generate tool for a large natural base (pick biomes, turn caves off for most simulators, keep the seed you liked), then refine with Edit tools. Why: generation gives a whole landscape in one pass and the seed lets you rebuild it.
3. Import a heightmap (with an optional colormap) when you have a planned island or valley shape. Why: a drawn heightmap gives exact control over where zones and paths sit.
4. Lay paths, plots and arenas with Flatten in Fixed plane mode at one Y level, then Smooth the edges. Why: gameplay floors must be level and terrain bumps break placement grids.
5. Use Sea Level for oceans and lakes instead of painting water by hand. Why: it gives one consistent water height across a region in a single action.
6. Turn off Live Edit when transforming big terrain regions and apply once from the wireframe preview. Why: live updates on a large region make Studio crawl.
7. Keep brush work in the documented ranges (size 1 to 64, strength 0.1 to 1) and use Shift for temporary smoothing while drawing. Why: one-handed shortcuts (B to resize, Alt-click for material) roughly halve sculpting time.
8. Use Fill with Replace mode to swap one terrain material for another across a selection. Why: re-theming a zone (grass to snow for world 2) takes seconds instead of repainting.
9. Build structures from one modular kit on a fixed snap grid and pivot convention, as set out in [[Terrain Versus Parts And Modular Kits]]. Why: snapped kits assemble at the speed of copy-paste without seams.
10. Make each repeated structure (gate, shop stall, egg stand, conveyor) a package from day one. Why: one later art pass updates every copy; see [[Packages For Reusing Systems Across Games]].
11. Reuse whole zone templates across worlds by duplicating and re-theming them (materials, colours, props), rule of thumb: build world 1 well, then reskin for worlds 2 and 3. Why: players read new colour and props as a new world while layout testing carries over.
12. Filter Creator Store searches by verified creators and check triangle, vertex and script counts on the details page before inserting. Why: those stats show lag bombs and hidden code before they reach the game.
13. Use Disable Scripts on any decoration model you insert, then delete the scripts. Why: scenery never needs code and removed code cannot run.
14. Never sell or redistribute edited models that contain others' Restricted assets, and only use Restricted assets with the owner's explicit permission. Why: Restricted assets will not load without permission and breaching rights can get the game moderated.
15. Import your own meshes with the 3D Importer with Anchored on for static props and Upload to Roblox off while testing a design. Why: test imports otherwise pile up as extra assets in the inventory.
16. Turn on Import as Package for props you will reuse, and avoid Merge Meshes on anything that needs separate collision or colours. Why: merged meshes cannot be recoloured or have collision set per piece.
17. Use procedural models for parametric props (fences, stairs, bridges) so changing Size or an attribute regenerates them. Why: one model then covers every length; note they cannot be made into packages and do not run inside Actors.
18. Organise the Asset Manager into folders per game and per zone (it allows 100 child folders per folder and 20 levels of nesting). Why: agents and the owner find the right mesh ID fast instead of re-uploading duplicates.
19. Place bulk props with an Edit-mode Luau script (for example scatter trees on tagged spawn parts) rather than by hand, and report the count placed. Why: scripted placement is repeatable and easy to undo by tag.
20. Stop detailing anything players do not see from the spawn, the main path or thumbnails until after the first playtest. Why: most of a simulator map is seen for seconds, so polish there has little return.

## Checklist
- [ ] Greybox walk from spawn to first goal timed and acceptable.
- [ ] Gameplay floors are flat parts or flattened terrain at one Y level.
- [ ] Repeated structures are packages.
- [ ] Every inserted Store model was checked for scripts, triangles and creator.
- [ ] No Restricted asset is used without permission.
- [ ] Scatter scripts were run in Edit mode and the placed count reported.
- [ ] Asset Manager folders exist for this game.

## Examples
Edit-mode scatter, run once with execute_luau (Edit) or the command bar:

```lua
--!strict
local CollectionService = game:GetService("CollectionService")
local template = game:GetService("ServerStorage"):WaitForChild("Props"):WaitForChild("PineTree") :: Model
local rng = Random.new(42) -- fixed seed so the scatter is reproducible
local placed = 0
for _, area in CollectionService:GetTagged("TreeArea") do
	local part = area :: BasePart
	for _ = 1, 12 do
		local x = rng:NextNumber(-0.5, 0.5) * part.Size.X
		local z = rng:NextNumber(-0.5, 0.5) * part.Size.Z
		local tree = template:Clone()
		tree:PivotTo(part.CFrame * CFrame.new(x, part.Size.Y / 2, z) * CFrame.Angles(0, rng:NextNumber(0, math.pi * 2), 0))
		CollectionService:AddTag(tree, "ScatteredTree")
		tree.Parent = workspace.Map.Trees
		placed += 1
	end
end
print("placed", placed) -- undo: destroy everything tagged ScatteredTree
```

| Map need | Fastest tool |
| --- | --- |
| Rolling island | Generate or heightmap Import, then Flatten paths |
| Obby course | Part kit on a snap grid |
| World 2 reskin | Duplicate zone, Fill Replace terrain, swap package props |
| 30 fences of different lengths | One procedural model |

## Related
- [[Terrain Versus Parts And Modular Kits]]
- [[Creator Store Asset Vetting]]
- [[Map Layout And Wayfinding]]
- [[Part Count And Performance Budgets]]
- [[Packages For Reusing Systems Across Games]]
- [[Studio MCP Server Capabilities And Limits]]

## Sources
- https://create.roblox.com/docs/studio/terrain-editor — Generate, Import, Flatten, Sea Level, Fill Replace, Live Edit, brush ranges and shortcuts
- https://create.roblox.com/docs/production/creator-store — filters, details page stats, Disable Scripts, Restricted asset rules
- https://create.roblox.com/docs/studio/importer — importer settings and defaults
- https://create.roblox.com/docs/parts/procedural-models — parameter regeneration, no packages, no Actors
- https://create.roblox.com/docs/projects/assets/manager — folder limits and organisation
- https://create.roblox.com/docs/projects/assets/packages — packages for greybox swaps
