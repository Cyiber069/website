# Feedback And Juice

> Makes every core action answer the player through sound, motion, numbers and HUD within a fraction of a second, cheaply enough for phones.

## When to use
- After the grey-box loop works and before adding content.
- Testers say the game feels flat or "nothing happens".
- Adding a rare drop, level-up or other milestone.

## Rules
1. Apply at least three feedback layers to the core action: sound, motion on the target, a floating number, a HUD bump or particles. Why: the data change is invisible; what the player feels is the response.
2. Play a short, pleasant sound per action and vary its pitch slightly each time. Why: audio confirms the action when the thumb covers the screen, and pitch variation stops repetition from grating.
3. Squash, shake or pop the target with `TweenService`. Why: the world acknowledging the touch is what makes an action feel physical.
4. Spawn a floating number at the source that rises and fades. Why: it ties the reward to the place it came from.
5. Bump and count up the HUD counter when the value changes. Why: it teaches where the total lives and makes the number feel alive.
6. Burst particles with `ParticleEmitter:Emit(count)` rather than toggling `Enabled`. Why: a burst is precise, scales with reward size and stops itself.
7. Scale the response with the reward: common drops get a small pop, rare drops get screen effects, a sound sting and a server-wide message. Why: contrast makes important moments memorable and makes rarity readable at a glance.
8. Give every failure clear feedback too: a hit flash, a "too heavy" shake, a red number. Why: Roblox's onboarding guidance notes that without feedback players assume the game is buggy.
9. Play effects locally the instant the player acts, and let the server confirm the reward. Why: waiting for a round trip before any response feels sluggish on mobile networks.
10. If the server rejects an action, just do not change the total; never show a fake reward that then disappears. Why: a vanishing reward feels like a bug or theft.
11. Make upgrades visible in the feedback itself: a bigger pickaxe makes a bigger hit sound and bigger chunks. Why: the player feels the upgrade every action, not only when reading stats.
12. Pool effect instances and reuse them instead of creating and destroying them each action. Why: instance churn causes frame hitches on phones.
13. Cap simultaneous floating numbers and merge rapid gains into one updating number. Why: readability and frame rate both collapse when an auto-clicker fires dozens per second.
14. Offer a reduced-effects setting and respect it for shake and flashes. Why: low-end devices and motion-sensitive players both benefit; see [[12 Mobile and Performance]].
15. Re-check feel after every balance change. Why: a tuning pass that halves rewards can make the same effects feel overblown or the counter barely move.

## Checklist
- [ ] Core action triggers at least three feedback layers.
- [ ] Feedback starts on input, before the server reply.
- [ ] Sounds vary in pitch and are not painful when spammed.
- [ ] Rare rewards look and sound clearly bigger than common ones.
- [ ] Failures have feedback.
- [ ] Effects are pooled or capped; frame rate holds on phone emulation during rapid actions.
- [ ] A reduced-effects setting exists.

## Examples
| Reward size | Layers |
| --- | --- |
| Common | Pitch-varied tick, small "+5", counter bump |
| Uncommon | Above plus particle burst |
| Rare | Above plus short camera shake and sting |
| Legendary | Above plus slow-motion beat and server announcement |

```lua
--!strict
local TweenService = game:GetService("TweenService")
local info = TweenInfo.new(0.12, Enum.EasingStyle.Back, Enum.EasingDirection.Out)

local function bump(scale: UIScale)
	scale.Scale = 1.25
	TweenService:Create(scale, info, { Scale = 1 }):Play()
end

local function playTick(sound: Sound)
	sound.PlaybackSpeed = 0.95 + math.random() * 0.1
	sound:Play()
end
```

## Related
- [[Defining The Core Loop]]
- [[First Reward Inside Thirty Seconds]]
- [[Part Count And Performance Budgets]]
- [[11 Characters VFX and Assets]]
- [[10 Rarity and RNG]]

## Sources
- https://create.roblox.com/docs/production/game-design/onboarding-techniques — feedback for every action (hit flashes, damage numbers, reward coins) so players do not think the game is buggy.
- https://create.roblox.com/docs/production/analytics/retention — rewarding loop completion with feedback, currency, items or achievements.
