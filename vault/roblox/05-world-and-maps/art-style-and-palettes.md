# Art Style And Material Palettes

> Pick one art style, one palette and one small set of materials before building, and hold every asset to them so the game looks deliberate at thumbnail size and on a phone.

## When to use
- Starting the visual side of a new game.
- Adding free or bought assets to an existing map.
- Reviewing why a map "looks cheap" or messy.

## Rules
1. Choose one style before placing the first detailed asset: classic stud/part style, flat low-poly, or stylized textured meshes. Why: mixing styles is the most common reason a Roblox game looks thrown together.
2. Write a one-page art bible with the style description, palette swatches, shape rules, material list and three to five reference screenshots. Why: every agent and contributor checks new assets against the same page.
3. Keep the level of detail consistent across the whole map. Why: one highly detailed object in a simple scene stands out for the wrong reason and draws the eye away from gameplay.
4. Limit the environment palette to a small set of colours (rule of thumb: five to eight) and reserve one or two saturated accent colours for interactables only. Why: a fixed palette makes every new asset fit automatically and keeps interactables the most saturated thing on screen.
5. Use shape language on purpose: round, soft shapes for pets, rewards and friendly NPCs, sharp, angular shapes for hazards and enemies. Why: players read danger and friendliness from silhouette before colour.
6. Pick a short material list (for stylized games often SmoothPlastic or Plastic plus two or three textured materials) and do not add new materials without a reason. Why: every extra texture set costs memory and breaks visual unity.
7. Define custom materials as MaterialVariants in MaterialService and refer to them by name. Why: swapping a variant with the same name restyles every part that uses it in one step.
8. Use Neon only for emphasis such as interactables, rarity glows and gate frames. Why: Neon glows, more so with bloom, and a scene full of it has no focal point.
9. Do not rely on Glass refraction for gameplay or looks. Why: glass refraction is not supported on mobile, so phone players see a different scene.
10. Run a silhouette test on characters, pets and key props: shown as a solid black shape, each must still be recognisable. Why: phone screens and fast play reduce objects to shapes.
11. Tint one shared texture with SurfaceAppearance.Color or part colour instead of uploading a separate texture per colour. Why: one texture in memory serves every colour variant.
12. Match genre expectations: bright, saturated and rounded for simulators and pet games, darker with strong local lights for horror. Why: the thumbnail and first view must tell players what kind of game it is.
13. Restyle or reject any free or bought asset that does not match the art bible. Why: a single off-style asset in the first view undermines the whole game's look.
14. Make UI icons, frames and fonts follow the same style and palette as the world. Why: a cartoon world with a sleek sci-fi HUD looks like two games.
15. Check the scene in greyscale (a temporary ColorCorrectionEffect with Saturation at -1) and fix any interactable that disappears. Why: value contrast, not hue, is what survives small screens and colour-vision differences.
16. Test the style at icon size by shrinking a screenshot to a small square. Why: the game is chosen from a thumbnail; see [[14 Thumbnails Icons and Store Page]].

## Checklist
- [ ] A one-page art bible exists with palette, shapes, materials and references.
- [ ] Every asset in the first view matches the style and detail level.
- [ ] Saturated accent colours are used only on interactables.
- [ ] Custom materials live in MaterialService as named MaterialVariants.
- [ ] Neon is used only for emphasis.
- [ ] Nothing important depends on glass refraction.
- [ ] The greyscale check keeps interactables visible.

## Examples
Choosing a style:

| Style | Looks like | Strengths | Costs |
|---|---|---|---|
| Classic parts | Blocky, studs or smooth plastic | Fast to build, very cheap to run | Can look dated without good lighting |
| Flat low-poly | Simple meshes, flat colours | Clean, reads well on phones, cheap textures | Needs a disciplined palette |
| Stylized textured | Hand-painted or trim-sheet meshes | Rich and premium | More art time and texture memory |

Low-poly means a low triangle count; the flat, untextured look is a separate choice. A low-poly scene can still use textures, and much of its charm comes from lighting and palette.

## Related
- [[Lighting And Readability]]
- [[Terrain Versus Parts And Modular Kits]]
- [[Mesh And Texture Budgets]]
- [[Hit Reward And Rarity Effects]]
- [[UI Scaling And Constraints]]
- [[14 Thumbnails Icons and Store Page]]

## Sources
- https://unity.com/blog/game-art-styles-guide — fixed palettes, shape language, consistent simplification, one-page art bible.
- https://devforum.roblox.com/t/why-the-low-poly-graphics-style-is-so-common/511551 — why low-poly suits Roblox devices and budgets; low-poly versus flat shading.
- https://create.roblox.com/docs/parts/materials — MaterialService, MaterialVariant by name, overrides, glass refraction not on mobile.
- https://create.roblox.com/docs/performance-optimization/improve — tinting one texture instead of many.
- https://create.roblox.com/docs/tutorials/curriculums/environmental-art/develop-polished-assets — define the art style first with a mood board.
