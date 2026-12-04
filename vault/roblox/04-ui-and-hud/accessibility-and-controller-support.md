# UI Accessibility And Controller Support

> Make every screen readable at the player's chosen text size and fully usable with a gamepad, so no player is locked out by their device or eyesight.

## When to use
- Building or reviewing any screen before release.
- Adding console (Xbox, PlayStation) support or making PC gamepad play work.
- Choosing colours, text sizes and motion for UI.

## Rules
1. Respect `GuiService.PreferredTextSize` by using fixed `TextSize` with `AutomaticSize` for readable text. Why: the player's larger text setting does not apply to `TextScaled` text or text capped by `UITextSizeConstraint`.
2. Keep body text at a size readable at arm's length on a small phone, about 14 pixels or more at a 1280x720 reference before UIScale (rule of thumb). Why: Roblox's audience skews young and many play on small phones.
3. Use high contrast between text and its background and give text over art or the world a stroke or backing. Why: low-contrast text disappears on bright maps and outdoor phone screens.
4. Never carry meaning by colour alone: pair rarity colours with a word, buy states with text, and status with an icon. Why: over 5% of people have some form of colour blindness.
5. Multiply panel `BackgroundTransparency` by `GuiService.PreferredTransparency` for translucent backgrounds. Why: players who need opaque backgrounds can set it, and Roblox exposes it for this purpose.
6. Honour `GuiService.ReducedMotionEnabled`: zero tween times or swap slides for fades, and stop screen shake and looping shines. Why: motion can cause discomfort, and the setting exists so games can respect it.
7. Pair every important sound cue with a visual cue, and provide separate volume sliders for music and effects. Why: many players play muted, and some cannot hear.
8. Make every button reachable by gamepad selection; test the whole game with only a controller. Why: console players have no pointer, and an unreachable "Claim" button blocks progress.
9. When a panel opens on gamepad, call `GuiService:Select(panel)` and set `SelectionOrder` so the main action is selected first. Why: the player should be able to press A immediately without hunting for focus.
10. Set `SelectionGroup = true` on popups and set their `SelectionBehavior` directions to `Stop` for dialogs. Why: focus stays inside the dialog instead of wandering to HUD buttons behind it.
11. Set `NextSelectionUp/Down/Left/Right` where automatic navigation jumps somewhere odd, especially between a tab bar and a grid. Why: automatic neighbour-finding fails on irregular layouts.
12. Clear `GuiService.SelectedObject` (set it to nil) when a panel closes and control returns to the character. Why: a lingering selection makes the A button press UI instead of jumping.
13. When the selected cell is destroyed (an item deleted), call `GuiService:Select` on its container again. Why: otherwise gamepad focus is lost and the player is stuck.
14. Show controller button glyphs instead of keyboard keys when `PreferredInput` is Gamepad, using `UserInputService:GetImageForKeyCode` where available. Why: "Press E" is meaningless to a console player.
15. Map gamepad shortcuts for the main menus (for example shoulder buttons to switch tabs, ButtonB to close) through the Input Action System or ContextActionService, and never try to override reserved inputs. Why: Start, Esc and other reserved inputs cannot be overridden and attempts fail silently.
16. Show readable highlight on the selected element by styling it (thicker stroke, scale bump) via the container's `SelectionChanged` event or a custom `SelectionImageObject`. Why: the default highlight can be hard to see against chunky stylised UI.
17. Check text, contrast and navigation at the console "ten-foot" distance by playing from across the room once. Why: TV players sit far back, and small text that works on a monitor fails there.

## Checklist
- [ ] Body text grows when Preferred Text Size is set to Largest.
- [ ] No information is carried by colour alone.
- [ ] Reduced motion removes slides, shakes and looping shines.
- [ ] Every screen is fully usable with only a gamepad.
- [ ] Opening a panel selects its main action; closing clears the selection.
- [ ] Dialogs keep focus with SelectionGroup and Stop behaviour.
- [ ] Key hints switch to controller glyphs when the gamepad is in use.

## Examples

Selecting into a popup and releasing focus on close:

```lua
--!strict
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")

local function openPopup(popup: Frame)
	popup.Visible = true
	popup.SelectionGroup = true
	popup.SelectionBehaviorLeft = Enum.SelectionBehavior.Stop
	popup.SelectionBehaviorRight = Enum.SelectionBehavior.Stop
	popup.SelectionBehaviorUp = Enum.SelectionBehavior.Stop
	popup.SelectionBehaviorDown = Enum.SelectionBehavior.Stop
	if UserInputService.PreferredInput == Enum.PreferredInput.Gamepad then
		GuiService:Select(popup) -- picks the child with the lowest SelectionOrder
	end
end

local function closePopup(popup: Frame)
	popup.Visible = false
	GuiService.SelectedObject = nil
end
```

Accessibility settings to read:

| Setting | API | What to do |
| --- | --- | --- |
| Text size | `GuiService.PreferredTextSize` | Fixed TextSize + AutomaticSize text grows automatically |
| Reduce motion | `GuiService.ReducedMotionEnabled` | Tween time 0 or fade instead of slide |
| Background transparency | `GuiService.PreferredTransparency` | Multiply BackgroundTransparency by it |
| Input | `UserInputService.PreferredInput` | Swap button hints and touch buttons |

## Related
- [[UI Scaling And Constraints]]
- [[Mobile-First HUD Zones]]
- [[Button Feel And UI Tweens]]
- [[Menus And Shop Screens]]
- [[Playtest Checklist For PC And Phone]]

## Sources
- https://create.roblox.com/docs/production/publishing/accessibility — PreferredTextSize behaviour, colour blindness figure, PreferredTransparency multiply pattern, ReducedMotionEnabled patterns, separate volume controls, sound non-reliance.
- https://create.roblox.com/docs/reference/engine/classes/GuiService — SelectedObject, PreferredTextSize, ReducedMotionEnabled, PreferredTransparency, GuiNavigationEnabled properties.
- https://devforum.roblox.com/t/new-gamepad-ui-selection-apis/1791278 — GuiService:Select, SelectionGroup, SelectionBehavior Stop/Escape, SelectionOrder, SelectionChanged, reselecting after a destroyed selection.
- https://create.roblox.com/docs/input — PreferredInput, Input Action System, reserved inputs that cannot be overridden.
