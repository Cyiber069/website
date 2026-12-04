# UI Scaling And Constraints

> Size UI with Scale, keep shapes with constraints, and drive one UIScale per screen so the same layout reads well from a small phone to a 4K monitor.

## When to use
- Building any new ScreenGui, panel or HUD element.
- Fixing UI that is tiny on phones, huge on monitors, stretched, or clipped.
- Choosing between `TextScaled` and fixed text sizes.

## Rules
1. Size and position containers with the Scale part of `UDim2`, not Offset. Why: a 300-pixel panel is tiny on a 4K monitor and covers half a small phone.
2. Use Offset only for small fixed details such as padding, corner radius and stroke thickness, and expect a `UIScale` to multiply them. Why: those details should stay proportionate to the design, not to the screen.
3. Set `AnchorPoint` to the edge or corner an element hugs, for example (1, 0.5) for a right-edge button at position (1, 0, 0.5, 0). Why: the element stays pinned to its edge at every resolution.
4. Put a `UIAspectRatioConstraint` on every square button, icon and card sized by Scale. Why: Scale on both axes stretches squares into rectangles when the screen shape changes.
5. Add a `UISizeConstraint` to large panels with a sensible minimum and maximum pixel size. Why: it stops panels from becoming unusable on phones or absurd on ultrawide monitors.
6. Lay out children with `UIListLayout`, `UIGridLayout` and `UIPadding` instead of hand-placed positions. Why: hand-placed layouts break when one item is added, hidden or translated to a longer word.
7. Design every screen at one reference resolution (1280x720 is a good default) and drive one `UIScale` per ScreenGui from the viewport size. Why: designers think in one size, and one multiplier keeps every detail in proportion.
8. Compute the UIScale from the smaller of the width and height ratios, and clamp it (for example 0.6 to 1.5). Why: the smaller ratio guarantees the design fits the short side, which is height on a landscape phone, and the clamp keeps text legible.
9. Recompute the scale on `ViewportSize` changes, not just once. Why: phones rotate, windows resize and Studio's emulator switches devices mid-session.
10. Use fixed `TextSize` with `AutomaticSize` for body text, labels and descriptions. Why: the player's text size setting (`GuiService.PreferredTextSize`) only enlarges text that is not `TextScaled` and not limited by a `UITextSizeConstraint`.
11. Reserve `TextScaled` for large display text such as titles, big counters and button captions, and always pair it with a `UITextSizeConstraint`. Why: scaled text fills its box nicely but ignores the accessibility setting, and unconstrained it becomes microscopic or giant.
12. Size each label for the longest value it can ever show, such as an abbreviated currency like "999.9Qd" or the longest translation. Why: overflow that never appears in testing appears at rebirth 50 or in German.
13. Give text that sits over the 3D world a `UIStroke` or a solid backing. Why: world colours change behind it; see [[Lighting And Readability]].
14. Keep one ScreenGui per major surface (HUD, menus, popups, fades) rather than one giant ScreenGui or dozens of tiny ones. Why: separate layer collectors make it easy to enable or disable whole surfaces, and Roblox staff have said UI caching works per layer collector.
15. Set `ResetOnSpawn = false` on ScreenGuis that hold persistent UI. Why: otherwise every death rebuilds the UI, losing open tabs, scroll positions and connected state.

## Checklist
- [ ] No container uses pixel Offset for its main size or position.
- [ ] Every square element has a `UIAspectRatioConstraint`.
- [ ] Each ScreenGui has a `UIScale` that updates on viewport changes.
- [ ] Body text uses fixed `TextSize`; `TextScaled` text has a `UITextSizeConstraint`.
- [ ] Longest possible values and translations fit their labels.
- [ ] Persistent ScreenGuis have `ResetOnSpawn` off.
- [ ] Screens viewed at small phone, tablet and wide desktop with no clipping.

## Examples

One UIScale per screen, reference 1280x720:

```lua
--!strict
local REFERENCE = Vector2.new(1280, 720)
local uiScale = script.Parent:WaitForChild("UIScale") :: UIScale

local function updateScale()
	local camera = workspace.CurrentCamera
	if not camera then
		return
	end
	local size = camera.ViewportSize
	local ratio = math.min(size.X / REFERENCE.X, size.Y / REFERENCE.Y)
	uiScale.Scale = math.clamp(ratio, 0.6, 1.5)
end

local connection: RBXScriptConnection? = nil
local function watchCamera()
	if connection then
		connection:Disconnect()
	end
	local camera = workspace.CurrentCamera
	if camera then
		connection = camera:GetPropertyChangedSignal("ViewportSize"):Connect(updateScale)
	end
	updateScale()
end

workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(watchCamera)
watchCamera()
```

Which text mode to use:

| Text | Mode | Why |
| --- | --- | --- |
| Item descriptions, settings labels | Fixed `TextSize` + `AutomaticSize` | Respects the player's text size setting |
| Big currency counter | `TextScaled` + `UITextSizeConstraint` | Fills its pill at any scale |
| Panel title | `TextScaled` + `UITextSizeConstraint` | Decorative, always large |

## Related
- [[Mobile-First HUD Zones]]
- [[UI Accessibility And Controller Support]]
- [[Simulator UI Visual Style]]
- [[Inventory Index And UI Performance]]
- [[Studio Test Modes]]

## Sources
- https://create.roblox.com/docs/production/publishing/accessibility — PreferredTextSize does not scale TextScaled text or text limited by UITextSizeConstraint.
- https://create.roblox.com/docs/ui/animation — scale-based UDim2 targets and AnchorPoint for resolution-independent placement.
- https://devforum.roblox.com/t/optimizing-ui-performance/2747469 — community view on splitting ScreenGuis (organisation benefit, no measured gain).
