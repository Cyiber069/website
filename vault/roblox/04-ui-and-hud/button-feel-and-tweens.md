# Button Feel And UI Tweens

> Make every press feel instant and physical with short, consistent tweens, sounds and states, while respecting reduced motion.

## When to use
- Wiring any button, toggle or tab.
- Animating panels, counters and highlights with TweenService.
- Making a game feel "juicy" without making menus slow.

## Rules
1. Connect buttons to `Activated`, not `MouseButton1Click` or raw input. Why: `Activated` fires for mouse, touch and gamepad selection alike.
2. Give every button visible hover, pressed and disabled states. Why: a button with no reaction feels broken even when it worked.
3. Animate presses through a `UIScale` child, shrinking to about 0.9 on press and springing back past 1 on release (rule of thumb). Why: scaling a UIScale leaves layout untouched, while tweening `Size` can shove siblings in a list layout.
4. Keep press feedback at about 0.05 to 0.12 seconds and panel open or close at about 0.15 to 0.3 seconds (rule of thumb). Why: anything slower makes frequent actions feel laggy.
5. Use `EasingStyle.Back` or `Quad` with `EasingDirection.Out` for pops and opens, and `Quad` `In` for closes. Why: out-easing arrives fast and settles, which reads as responsive; Back adds a playful overshoot.
6. Play a short, quiet click sound on every press, routed through one UI sound group with its own volume. Why: audio confirms the press on phones where the thumb hides the button, and players need to be able to turn it down.
7. Respond on the client immediately for cosmetic feedback, then show the real result when the server replies. Why: the press must feel instant, but the outcome must stay server-authoritative; see [[Server-Authoritative Remotes]].
8. Disable a purchase or claim button while its request is in flight. Why: double taps otherwise send duplicate requests and the second shows a confusing error.
9. Cancel the previous tween on an element before starting a new one on the same property. Why: overlapping tweens fight each other and leave elements at odd sizes.
10. Store tweens or TweenInfos in a small shared module instead of creating new TweenInfo settings in every script. Why: one place to tune durations gives the whole game one rhythm.
11. Sequence multi-step animations with the `Completed` event or `task.delay`, never with `wait`. Why: the task library is the supported scheduler and keeps timing predictable.
12. Tween counters numerically toward the new value over about 0.3 to 0.6 seconds and pop the counter's scale at the end (rule of thumb). Why: a rolling number makes gains feel bigger than a snap; see [[Feedback And Juice]].
13. Use a slow, looping `UIGradient` offset or rotation tween to make one premium or "free reward ready" button shine. Why: one moving element draws the eye; many moving elements become noise.
14. Check `GuiService.ReducedMotionEnabled` and, when it is on, set tween time to 0 or replace movement with a fade. Why: Roblox exposes the player's reduce-motion setting so you can honour it.
15. Use `GuiButton.Active` and an `ImageButton` or `TextButton` backing on panels so touches do not fall through to the world. Why: a tap that passes through a panel can trigger a world click or camera drag.
16. Fire haptics only for meaningful moments such as a rare reward, not for every tap. Why: constant vibration annoys and drains the effect of the important ones.

## Checklist
- [ ] Every button uses `Activated` and has hover, pressed and disabled states.
- [ ] Press feedback scales a `UIScale`, not `Size`.
- [ ] Press feedback is under about 0.12 s; panel transitions under about 0.3 s.
- [ ] Purchase and claim buttons lock while a request is pending.
- [ ] Reduced motion zeroes or fades animations.
- [ ] UI sounds route through a sound group with a volume setting.
- [ ] Only one element at a time uses a looping attention animation.

## Examples

Shared press feedback with reduced-motion support:

```lua
--!strict
local TweenService = game:GetService("TweenService")
local GuiService = game:GetService("GuiService")

local Press = {}

local function info(seconds: number, style: Enum.EasingStyle): TweenInfo
	local t = if GuiService.ReducedMotionEnabled then 0 else seconds
	return TweenInfo.new(t, style, Enum.EasingDirection.Out)
end

function Press.attach(button: GuiButton, onActivated: () -> ())
	local scale = button:FindFirstChildOfClass("UIScale") or Instance.new("UIScale")
	scale.Parent = button
	local busy = false

	button.Activated:Connect(function()
		if busy then
			return
		end
		busy = true
		TweenService:Create(scale, info(0.06, Enum.EasingStyle.Quad), { Scale = 0.9 }):Play()
		task.delay(0.06, function()
			TweenService:Create(scale, info(0.18, Enum.EasingStyle.Back), { Scale = 1 }):Play()
			busy = false
		end)
		onActivated()
	end)
end

return Press
```

Timing table (rule of thumb):

| Motion | Duration | Easing |
| --- | --- | --- |
| Button press | 0.05–0.12 s | Quad Out |
| Button release | 0.15–0.2 s | Back Out |
| Panel open | 0.15–0.3 s | Back or Quad Out |
| Panel close | 0.1–0.2 s | Quad In |
| Counter roll | 0.3–0.6 s | Quad Out |

## Related
- [[Feedback And Juice]]
- [[Simulator UI Visual Style]]
- [[Notifications And Reward Popups]]
- [[UI Accessibility And Controller Support]]
- [[Strict Typing And The Task Library]]

## Sources
- https://create.roblox.com/docs/ui/animation — TweenService workflow, default easing (Quad, Out), easing styles, chaining with Completed, tweenable UIStroke properties.
- https://create.roblox.com/docs/ui/buttons — Activated and SecondaryActivated events, hover and pressed images.
- https://create.roblox.com/docs/production/publishing/accessibility — ReducedMotionEnabled pattern of zero-duration tweens or fades.
- https://create.roblox.com/docs/reference/engine/classes/GuiButton — haptic effect properties on buttons.
- https://devforum.roblox.com/t/how-to-make-semi-skeumorphic-ui/1943325 — using button instances so touches do not pass through panels.
