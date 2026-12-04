# Mobile-First HUD Zones

> Lay out the HUD on a landscape phone first so nothing you add sits under the top bar, thumbstick, jump button or a notch.

## When to use
- Placing any always-visible HUD element: currency counters, menu buttons, action buttons, hotbars, objective text.
- Reviewing a HUD that "looks fine on PC" before it ships to phones.
- Deciding which elements to show for touch, keyboard or gamepad players.

## Rules
1. Sketch the HUD on a landscape phone rectangle before you build anything, and mark the reserved zones on it first. Why: most Roblox sessions are on phones, and a desktop-first layout almost always collides with touch controls.
2. Put nothing interactive in the top strip that the Roblox top bar uses; read `GuiService.TopbarInset` if you need its exact rectangle. Why: buttons under the menu and chat icons cannot be pressed reliably and players blame the game.
3. Keep the lower-left quarter free of buttons. Why: the dynamic thumbstick reacts across a wide lower-left area, so a button there gets pressed when the player tries to move.
4. Leave at least a thumb's width of empty space around the jump button in the lower right. Why: action buttons crammed against jump cause accidental jumps mid-combat or mid-obby.
5. Put currency counters and the current objective at top centre, just below the top bar. Why: the eye checks there without a thumb ever covering it.
6. Stack shop, inventory and settings buttons vertically on the left edge, middle height, above the thumbstick zone. Why: the left thumb reaches them without leaving the movement area for long, and this is the layout players already know from top simulators.
7. Put game-specific action buttons (sprint, ability, interact) on the right edge above the jump button, in an arc the right thumb can sweep. Why: the right thumb already rests near jump, so actions there need the least travel.
8. Keep a hotbar or progress bar at bottom centre and keep it narrow. Why: bottom centre is the only bottom space not claimed by a thumb.
9. Keep the centre of the screen clear during play, except for brief reward pops that fade within about a second. Why: the character and the world are the game; covering them costs more than any panel gains.
10. Limit the always-visible HUD to about five to seven elements on a phone (rule of thumb), and reveal more as systems unlock. Why: a crowded HUD hides the one button the player needs next; see [[Tutorial-Less Onboarding]].
11. Keep interactive HUD inside a ScreenGui whose `ScreenInsets` is `CoreUISafeInsets`, and use a separate ScreenGui with `ScreenInsets = None` only for full-screen fades and backgrounds. Why: buttons must avoid notches and core UI, while fades must cover the whole screen.
12. Pick which buttons to show from `UserInputService.PreferredInput` (Touch, Gamepad, KeyboardAndMouse) and listen to its changed signal. Why: it replaces guessing with `TouchEnabled`, and it flips correctly when a phone player connects a controller.
13. Hide on-screen action buttons when `PreferredInput` is not Touch, and show key or button hints instead. Why: touch buttons are clutter on PC, and key hints mean nothing on a phone.
14. Size every touch target comfortably larger than a fingertip, roughly 44 to 48 points or more on a phone (rule of thumb from mobile platform guidelines), with visible gaps between targets. Why: small adjacent buttons cause mis-taps, which feel like lag.
15. Check the HUD in the Studio device emulator on a small phone, a tablet and a desktop size, plus one notched device preset, before handing off. Why: a layout that works at one aspect ratio often clips or overlaps at another.
16. Never let a panel or popup cover the thumbstick and jump area without being modal and dismissible in one tap. Why: a player who cannot move and cannot close a panel will leave.

## Checklist
- [ ] On a small phone preset, no HUD element overlaps the top bar, thumbstick area or jump button.
- [ ] Interactive HUD lives in a ScreenGui using core UI safe insets; fades live in a separate full-bleed ScreenGui.
- [ ] The centre of the screen is clear during normal play.
- [ ] Touch-only buttons hide when `PreferredInput` changes to keyboard or gamepad.
- [ ] Always-visible HUD has no more than about seven elements at first join.
- [ ] Every touch target is thumb-sized with gaps between neighbours.
- [ ] Checked at phone, tablet, desktop and notched presets.

## Examples

Zone map for a landscape phone:

| Zone | Owner | What you may put there |
| --- | --- | --- |
| Top strip | Roblox top bar | Nothing interactive |
| Top centre, below top bar | You | Currency, objective, timers |
| Left edge, middle | You | Vertical menu stack (shop, pets, settings) |
| Lower left | Thumbstick | Nothing |
| Bottom centre | You | Narrow hotbar or progress bar |
| Lower right | Jump button | Nothing within a thumb's width |
| Right edge, middle | You | Action buttons in an arc |
| Centre | The world | Short reward pops only |

Input-aware visibility:

```lua
--!strict
local UserInputService = game:GetService("UserInputService")

local touchButtons = script.Parent:WaitForChild("TouchActions") :: Frame

local function refresh()
	touchButtons.Visible = UserInputService.PreferredInput == Enum.PreferredInput.Touch
end

UserInputService:GetPropertyChangedSignal("PreferredInput"):Connect(refresh)
refresh()
```

## Related
- [[UI Scaling And Constraints]]
- [[UI Accessibility And Controller Support]]
- [[Simulator UI Visual Style]]
- [[Tutorial-Less Onboarding]]
- [[Playtest Checklist For PC And Phone]]
- [[12 Mobile and Performance]]

## Sources
- https://create.roblox.com/docs/input — PreferredInput values, changed-signal pattern, touch as backup input, reserved inputs.
- https://create.roblox.com/docs/reference/engine/classes/GuiService — TopbarInset and ViewportDisplaySize properties.
