# Terrain Versus Parts And Modular Kits

> Use terrain where the ground should be organic, parts and meshes where gameplay needs exact surfaces, and build everything repeatable from snapping kits and packages so a map goes up in hours, not days.

## When to use
- Deciding how to build the ground, water and landscape of a map.
- Setting up a reusable kit of walls, floors, paths and props.
- Speeding up map building for a new game or new zone.

## Rules
1. Use terrain for large organic surfaces (hills, beaches, caves, swimmable water) and parts or meshes for gameplay surfaces that need exact edges (obby platforms, stairs, plots, arenas). Why: terrain is built from 4-stud voxels and cannot hold sharp, precise geometry.
2. Keep plots, build grids and obby routes on parts, not terrain. Why: placement and jump timing need flat, predictable collision.
3. Use terrain water when players should swim and a transparent part or mesh when the water is only decoration. Why: terrain water changes character movement, which surprises players in a pond meant to be scenery.
4. Rough out large landscapes with the terrain Generate or Import tools, then sculpt by hand. Why: a heightmap import (one pixel per 4 studs, up to 4096 by 4096) gives a full landscape in minutes.
5. Recolour terrain materials with Terrain.MaterialColors to match the art bible palette. Why: default terrain colours rarely match a stylized palette and clash with part-built areas.
6. Turn on grass Decoration only if a phone test shows the cost is acceptable. Why: animated grass across a large area adds rendering cost on weak devices.
7. Greybox every zone first with simple placeholder blocks, ideally as packages, and swap in detailed pieces later. Why: layout and pacing get fixed while changes are still cheap, and package copies update everywhere once the detailed version is published.
8. Build a modular kit on a fixed grid: snap at 5-stud increments, make pieces at least 5 studs, and make every larger size a multiple of the smallest piece. Why: pieces that share a grid click together without gaps or overlaps.
9. Give every kit piece the same pivot convention (for example the forward lower corner). Why: inconsistent pivots are the main cause of clipping and offset seams when rotating pieces.
10. Texture a whole kit from one trim sheet (square, at most 1024 by 1024). Why: one shared texture keeps the kit visually consistent and saves memory.
11. Upload each mesh once and duplicate it in Studio rather than importing whole pre-assembled scenes. Why: identical meshes with the same textures render together in one draw call, while re-uploaded copies count as different meshes.
12. Turn repeated objects (lamps, shop stalls, gates, trees) into packages with AutoUpdate on, and never delete or move the PackageLink. Why: one edit then updates every copy across every place.
13. Split large kit pieces into child parts under a Model (for example trim, wall, floor) so collision and rendering can be set per child. Why: the decorative trim can drop collision and shadows while the wall keeps them.
14. Set Studio's move snap and rotation snap before building (for example 1 stud and 15 or 90 degrees) and keep them for the whole kit. Why: free-hand placement produces tiny gaps and z-fighting that phones show as flicker.
15. Assemble zones from tagged prefab chunks (a path segment, a resource cluster, a gate) rather than placing single parts. Why: chunks are fast to repeat and easy to swap during tuning.
16. Vet any kit taken from the Creator Store before it goes into the game. Why: models can contain scripts; see [[Creator Store Asset Vetting]].

## Checklist
- [ ] Every gameplay surface that needs precision is built from parts or meshes.
- [ ] Terrain colours match the palette.
- [ ] Kit pieces share a grid, a pivot convention and one trim sheet.
- [ ] Repeated objects are packages and their PackageLinks are intact.
- [ ] Meshes are uploaded once and duplicated.
- [ ] Grass decoration was tested on a phone or turned off.
- [ ] Third-party kits were vetted.

## Examples
Terrain or parts:

| Need | Use | Reason |
|---|---|---|
| Rolling hills, cliffs, beach | Terrain | Organic shapes, quick to sculpt |
| Swimmable lake | Terrain water | Built-in swimming |
| Obby platforms, stairs | Parts or meshes | Exact edges and collision |
| Tycoon plot floor | Parts | Flat, predictable placement |
| Decorative pond in a hub | Part or mesh | No surprise swimming |

A small starter kit: floor tile 10 by 10, wall 10 by 10 and 5 by 10, corner piece, doorway, path tile, fence, lamp, tree, rock cluster, all on a 5-stud grid and textured from one trim sheet.

## Related
- [[Art Style And Material Palettes]]
- [[Part Count And Performance Budgets]]
- [[Mesh And Texture Budgets]]
- [[Creator Store Asset Vetting]]
- [[Map Layout And Wayfinding]]

## Sources
- https://create.roblox.com/docs/parts/terrain — 4-stud voxels, Generate and Import tools, heightmap limits, MaterialColors, water and grass properties.
- https://create.roblox.com/docs/tutorials/curriculums/environmental-art/develop-polished-assets — trim sheets up to 1024, 5-stud snapping, minimum piece size, consistent pivots, splitting pieces into children.
- https://create.roblox.com/docs/projects/assets/packages — packages, AutoUpdate, PackageLink, greybox placeholder packages.
- https://create.roblox.com/docs/performance-optimization/improve — instancing of identical meshes, upload once and duplicate.
