# Simulator UI Visual Style

> Give the UI the chunky, high-contrast, toy-like look that top Roblox simulators use, built from native UIStroke, UIGradient and UICorner so it stays sharp and cheap.

## When to use
- Choosing the look of a new game's HUD, buttons and panels.
- Restyling flat or "default Roblox" UI that looks unfinished.
- Matching UI colours to the game's theme and icon.

## Rules
1. Choose one style direction per game and write it down: corner radius, stroke thickness, font, and five to seven palette colours. Why: consistency is what makes UI look professional; mixed styles look like a free-model kit.
2. Use one display font for titles, buttons and numbers and at most one plainer font for small body text. Why: one font family reads as one product; bold rounded faces such as Fredoka One or Luckiest Guy suit the simulator look.
3. Give every button and panel a dark outline with `UIStroke` set to `ApplyStrokeMode = Border`, about 2 to 4 pixels at the reference resolution (rule of thumb). Why: a thick dark outline separates UI from any background and is the signature of the cartoon look.
4. Give display text its own `UIStroke` (Contextual) in a darker shade of the button colour or near-black. Why: outlined text stays legible over gradients, art and the 3D world.
5. Round corners with `UICorner`, using Scale (for example 0.2 to 0.3 of the short edge) so the rounding scales with the element. Why: soft corners read as friendly and toy-like; Scale keeps the look the same at every size.
6. Add a vertical `UIGradient` to buttons, lighter at the top and darker at the bottom, rotated 90 degrees. Why: the top-down light gradient gives a glossy, pressable look with no image assets.
7. Fake depth with a darker copy of the button offset a few pixels below it, and move the face down onto it when pressed. Why: the raised "stud" look makes buttons feel physical and gives a clear pressed state.
8. Colour-code buttons by meaning and keep it fixed across the game: green for buy and confirm, red for close and cancel, yellow or gold for premium and rewards, blue for neutral navigation. Why: players learn the code once and read every panel faster.
9. Make frequent menu buttons icon-first with a short label underneath or beside. Why: icons read at a glance on a phone and survive translation.
10. Use a neutral, slightly dark panel background and save saturated colour for buttons and rewards. Why: if everything is bright, nothing draws the eye.
11. Match UI colours to the game's icon and world palette. Why: the store page, the world and the UI should feel like one game; see [[Experience Icon Design Rules]].
12. Use the same rarity colours everywhere: cards, popups, nameplates, chat messages and the index. Why: rarity colour becomes instant information; see [[10 Rarity and RNG]].
13. Keep custom image assets few and small: prefer native modifiers over image-based buttons, and keep icon images at 256x256 or less unless they fill a large area. Why: texture memory depends on pixel count, and native modifiers stay sharp at every scale.
14. When you do use image art, export a large source, keep separate images for each animated part, and remove white edge fringes before upload. Why: fringes and blurry downscales are the most common signs of amateur UI art.
15. Credit any third-party icon packs where their licence requires it, and never copy another game's UI art. Why: licences and creator IP must be respected.
16. Do not tween `UIStroke.Thickness` on text objects. Why: Roblox warns it renders many glyph sizes per frame, causing performance problems and flicker.
17. Review the style on the darkest and brightest parts of your map. Why: a style that pops on a grass field can vanish on snow or in a cave.

## Checklist
- [ ] A style sheet (radius, stroke, font, palette) exists in the game's design notes.
- [ ] Every button has a border stroke and a pressed state.
- [ ] Display text has a text stroke and reads over bright and dark areas.
- [ ] Button colours follow one meaning code across all panels.
- [ ] Rarity colours match the shared rarity config.
- [ ] UI images are 256x256 or smaller unless they fill large areas.
- [ ] No stroke thickness tween runs on text.

## Examples

A style sheet entry the build agent can follow:

| Token | Value |
| --- | --- |
| Corner radius | `UDim.new(0.25, 0)` |
| Border stroke | 3 px, colour = button colour darkened about 40% |
| Text stroke | 2 px, near-black |
| Font | Fredoka One for display, Gotham-style sans for body |
| Buy | green gradient, light top |
| Close | red, square, top-right |
| Premium | gold gradient with a slow shine sweep |

Applying the look in code:

```lua
--!strict
local function styleButton(button: GuiButton, base: Color3)
	button.BackgroundColor3 = Color3.new(1, 1, 1)

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0.25, 0)
	corner.Parent = button

	local stroke = Instance.new("UIStroke")
	stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	stroke.Thickness = 3
	stroke.Color = base:Lerp(Color3.new(0, 0, 0), 0.4)
	stroke.Parent = button

	local gradient = Instance.new("UIGradient")
	gradient.Rotation = 90
	gradient.Color = ColorSequence.new(base:Lerp(Color3.new(1, 1, 1), 0.25), base)
	gradient.Parent = button
end
```

Top simulators such as Pet Simulator 99 build on this same vocabulary: a left-side stack of large rounded, outlined, gradient buttons with icons, gold accents for premium items and rarity-coloured card backings.

## Related
- [[Button Feel And UI Tweens]]
- [[Menus And Shop Screens]]
- [[UI Scaling And Constraints]]
- [[Lighting And Readability]]
- [[11 Characters VFX and Assets]]

## Sources
- https://create.roblox.com/docs/ui/appearance-modifiers — UIStroke modes, UIGradient types and rotation, UICorner scale radius, warning against tweening text stroke thickness.
- https://devforum.roblox.com/t/how-to-make-ui-styled-for-simulator-detailed-tutorial/2895762 — outside stroke widths, contrasting border colours, large export canvas, edge-fringe cleanup, icon crediting.
- https://devforum.roblox.com/t/ui-design-guide/2975811 — single font family, stroked colourful buttons, neutral base with friendly accent colours.
- https://devforum.roblox.com/t/how-to-make-semi-skeumorphic-ui/1943325 — translucent stroke as fake shadow and subtle button gradients.
- https://create.roblox.com/docs/performance-optimization/improve — texture memory scales with pixels; most minor images under 256x256.
