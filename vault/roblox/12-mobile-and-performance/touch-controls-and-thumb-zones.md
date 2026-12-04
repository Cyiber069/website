# Touch Controls And Thumb Zones

> Put every touch control where two thumbs can reach it without covering Roblox's own controls, and bind each action so it works on touch, keyboard and gamepad.

## When to use
- Adding a new action button (attack, sprint, sell, ability).
- Laying out the HUD for phone and tablet.
- Handling input switching when a phone player connects a controller.

## Rules
1. Assume two thumbs: the left on the movement thumbstick and the right on the jump button. Why: Roblox's layout guidance is built on this grip, and it defines what is reachable.
2. Keep your buttons and key information out of the bottom-left and bottom-right areas used by the default thumbstick and jump button. Why: a button under a default control either cannot be pressed or causes accidental jumps and camera drags.
3. Place frequent action buttons relative to the jump button, in an arc around it on the right side. Why: the right thumb already rests there, so the reach is short and predictable.
4. Size primary action buttons close to the jump button's size; Roblox's own sample uses 0.8 times the jump button size with a 20-pixel gap. Why: buttons much smaller than the jump button get missed under a thumb.
5. Remember reach changes with device size: a button 40% down from the top is easy on a phone but a stretch on a tablet. Why: tablet players hold the device differently, so test both.
6. Show context buttons only when relevant, for example a ProximityPrompt near a chest or door. Why: fewer permanent buttons means less clutter and fewer mis-taps.
7. Define actions with the Input Action System and give each a keyboard, gamepad and touch binding, using the UIButton binding for on-screen buttons. Why: one action with three bindings stays consistent across devices.
8. Use the Input Action Manager to find actions with missing or duplicate bindings before testing. Why: it flags missing bindings in yellow and duplicates in red.
9. Read PreferredInput and switch prompts and button visibility when it changes. Why: a phone player who connects a controller should see controller prompts, with touch still working as backup.
10. Show input-correct hints only: "Tap", a button icon or a key, never "Press E" to a touch player. Why: wrong hints are dead instructions.
11. Never rely on hover, right-click or multi-key combos for anything important. Why: touch has no hover and combos are hard with two thumbs.
12. Default to landscape and only lock orientation with StarterGui.ScreenOrientation if the game truly needs it; portrait upside-down is not supported. Why: most Roblox games and players expect landscape.
13. Keep swipe and pinch gestures for optional extras like camera zoom, not core actions. Why: gestures are invisible, conflict with camera drags, and young players do not discover them.
14. Use HapticEffect (for example UIClick or GameplayCollision) sparingly for confirmations and hits. Why: light haptics make taps feel solid, but constant buzzing annoys and drains battery.
15. Make tap targets forgiving: give small icons a larger invisible hit area and keep at least a finger's width between adjacent buttons (rule of thumb). Why: thumbs are imprecise and neighbouring buttons cause wrong purchases.

## Checklist
- [ ] No custom button overlaps the thumbstick area, jump button or top bar.
- [ ] Primary action buttons are near the jump button and about its size.
- [ ] Every action has touch, keyboard and gamepad bindings with no Input Action Manager warnings.
- [ ] Prompts change with PreferredInput.
- [ ] Nothing important needs hover, right-click or gestures.
- [ ] Layout checked on a small phone and a tablet in the Device Simulator.
- [ ] Adjacent buttons have spacing and generous hit areas.

## Examples
Place a sprint button just left of the jump button, sized from it:

```lua
--!strict
local Players = game:GetService("Players")
local player = Players.LocalPlayer
local gui = player:WaitForChild("PlayerGui")
local touchGui = gui:WaitForChild("TouchGui", 10)
if not touchGui then return end -- not a touch device
local jump = touchGui:FindFirstChild("JumpButton", true) :: ImageButton?
if not jump then return end

local sprint = script.Parent :: ImageButton -- in our own ScreenGui; match TouchGui IgnoreGuiInset or positions drift
local function place()
	local size = jump.AbsoluteSize * 0.8
	sprint.AnchorPoint = Vector2.new(1, 1)
	sprint.Size = UDim2.fromOffset(size.X, size.Y)
	sprint.Position = UDim2.fromOffset(jump.AbsolutePosition.X - 20, jump.AbsolutePosition.Y + jump.AbsoluteSize.Y)
end
place()
jump:GetPropertyChangedSignal("AbsolutePosition"):Connect(place)
```

The default TouchGui is an engine-made layout and can change; if it is missing, fall back to a fixed right-side position.

## Related
- [[Mobile-First HUD Zones]]
- [[UI Scaling And Constraints]]
- [[Console And Controller Basics]]
- [[Designing For The Phone-First Player Base]]
- [[Playtest Checklist For PC And Phone]]

## Sources
- https://create.roblox.com/docs/ui/position-and-size — two-thumb grip, reserved corners, phone vs tablet reach, jump-relative sample
- https://create.roblox.com/docs/input/input-action-system — actions, UIButton bindings, Input Action Manager warnings, reserved keys
- https://create.roblox.com/docs/input/mobile — PreferredInput, orientation modes, haptics, gestures
- https://create.roblox.com/docs/production/publishing/adaptive-design — prompts matching active input, collapsible menus on small screens
