# Console And Controller Basics

> Make every screen reachable with a stick and two buttons, readable from the sofa, and correctly labelled for Xbox and PlayStation pads.

## When to use
- Deciding whether to support console and gamepad.
- Building menus, shops and prompts that controller players must use.
- Checking a game before enabling console devices in its settings.

## Rules
1. Support gamepad for every core action even if console is a small share (about 3% of daily users in 2024). Why: PC and phone players also connect controllers, and console players cannot play at all without it.
2. Define actions with the Input Action System and give each a gamepad binding alongside touch and keyboard. Why: one action with all bindings stays consistent and testable.
3. Follow common button roles: A confirms or jumps, B cancels or backs out, left stick moves, right stick turns the camera, triggers do primary actions. Why: players expect these from every other game.
4. Make every UI element reachable with only four directions, select and back. Why: that is the baseline controller input Roblox's console guidance assumes.
5. Keep key actions within a few directional moves of where selection starts, and set the first selection when a menu opens with GuiService:Select or GuiService.SelectedObject. Why: navigation is sequential and an unselected menu leaves the player lost.
6. Make sure B always closes the current menu and returns selection to gameplay. Why: a menu that cannot be closed by controller traps the player.
7. Show button icons from InputActionLabel or UserInputService:GetImageForKeyCode instead of drawing your own. Why: they show the correct Xbox or PlayStation glyph automatically.
8. Design for 8 to 10 feet of viewing distance: larger text and icons, fewer items per screen. Why: console players sit far from the TV.
9. Use relative sizing with UISizeConstraint and check GuiService.ViewportDisplaySize, where Large means most TVs. Why: UI that scales by percentage alone becomes huge or tiny on TVs.
10. Keep important UI away from screen edges. Why: some TVs crop the edges of the image.
11. Move advanced features to secondary screens rather than cramming one screen. Why: switching screens is faster with a controller than hunting through a dense one.
12. Add sounds for selection changes and confirms, and use HapticEffect for hits and notifications without overusing it. Why: controller navigation is otherwise silent and vague.
13. Disable the chat window for console play and provide content ratings before release, as Roblox's console guidance asks. Why: these are listed console requirements.
14. Test with the Controller Emulator in Studio and with a real controller before enabling console devices. Why: emulation finds navigation gaps fast, and a real pad finds feel and dead-zone problems.

## Checklist
- [ ] Every action has a gamepad binding.
- [ ] Every menu opens with a selected element and closes with B.
- [ ] All UI is reachable with directions, select and back.
- [ ] Button glyphs come from InputActionLabel or GetImageForKeyCode.
- [ ] Text is readable on a TV-sized layout and nothing important sits at the screen edges.
- [ ] Selection and confirm sounds exist.
- [ ] Tested in the Controller Emulator and with a real pad.

## Examples
Select the first shop button when the shop opens for a gamepad player:

```lua
--!strict
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")

local function openShop(shopFrame: Frame, firstButton: GuiButton)
	shopFrame.Visible = true
	if UserInputService.PreferredInput == Enum.PreferredInput.Gamepad then
		GuiService.SelectedObject = firstButton
	end
end

local function closeShop(shopFrame: Frame)
	shopFrame.Visible = false
	GuiService.SelectedObject = nil -- give the stick back to the character
end
```

## Related
- [[Touch Controls And Thumb Zones]]
- [[Menus And Shop Screens]]
- [[UI Scaling And Constraints]]
- [[Studio Test Modes]]
- [[Designing For The Phone-First Player Base]]

## Sources
- https://create.roblox.com/docs/production/publishing/console-guidelines — viewing distance, TV-safe area, four-direction navigation, glyph APIs, haptics, audio, chat and ratings
- https://create.roblox.com/docs/input/gamepad — button conventions, PreferredInput, haptics, Controller Emulator
- https://create.roblox.com/docs/input/input-action-system — gamepad bindings and InputActionLabel
- https://create.roblox.com/docs/reference/engine/classes/GuiService — SelectedObject, Select, ViewportDisplaySize
- http://www.pocketgamer.biz/80-of-roblox-users-are-on-mobile-contributing-46-of-robux-revenue/ — console share of 2024 DAU
