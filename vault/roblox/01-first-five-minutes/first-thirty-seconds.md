# First Reward Inside Thirty Seconds

> Makes you stage the opening so a brand-new player performs the core action and sees a reward within thirty seconds of getting control.

## When to use
- Building or reworking the opening of any new game.
- Onboarding funnel shows a large drop between "spawned" and "first action".
- Adding a loading screen, intro cutscene or popup that runs at join.

## Rules
1. Start the thirty-second clock when the character can move, and get the player through "see the interactable, use it, watch a number go up" inside that window. Why: before the first reward the player is judging the game; after it they are playing it.
2. Place the first interactable within a few seconds' walk of spawn and inside the default camera frame. Why: a player who does not yet know what to look for will not search.
3. Make the first action free, cooldown-free and impossible to fail. Why: failing before understanding reads as a broken game, not a challenge.
4. Size the first reward so one or two actions afford the first upgrade (rule of thumb). Why: the first purchase teaches the spend half of the loop while attention is highest.
5. Make the first upgrade change something visible, such as a bigger tool, faster walk or a new pet following the player. Why: a stat change in a menu is not noticed in the first minute.
6. Stack at least three feedback layers on the first reward: sound, a floating number at the source, and the HUD counter animating. Why: the first reward must be unmistakable; see [[Feedback And Juice]].
7. Give a starter amount of currency or a free starter item when it shortens the path to the first purchase, as Steal a Brainrot does by starting players with enough cash for the first cheap unit on the conveyor. Why: Roblox's own onboarding guide recommends enough starter currency for players to enjoy the game.
8. Delay daily rewards, codes, group prompts, shop popups and update logs until after the first upgrade. Why: every modal before the first reward is a chance to leave.
9. Skip intro cutscenes, or make them skippable on first tap and shorter than a few seconds. Why: the player chose your game to play it, not to watch it.
10. Do not block control behind a preload of the whole game; remove any custom loading screen as soon as the character and nearby world exist. Why: loading time converts directly into quits; see [[Spawn Area And First View]].
11. Grant the first reward on the server, but play its effects on the client instantly. Why: the round trip on a phone network makes server-only feedback feel laggy.
12. Show the next goal the moment the first reward lands. Why: a reward with no successor is a stopping point; see [[First Session Goal Ladder]].
13. Put returning players with saved progress straight into their loop and skip every staged step. Why: replaying the opening wastes their time and tells them progress was not recognised; see [[Returning Players And Friend Joins]].
14. Log "spawned", "first action" and "first upgrade" as onboarding funnel steps from the server. Why: the gap between these steps is the first thing to fix after launch; see [[First Minute Retention And Failure Points]].
15. Time the opening by hand with a fresh data profile on phone emulation before every hand-off that touches it. Why: the opening breaks silently when other systems add popups or cost changes.

## Checklist
- [ ] With a brand-new profile, the first reward lands within thirty seconds on phone emulation.
- [ ] The first interactable is visible from spawn without turning the camera.
- [ ] The first action cannot fail and costs nothing.
- [ ] One or two actions afford the first upgrade, and the upgrade is visible.
- [ ] No modal, offer or prompt appears before the first upgrade.
- [ ] Returning players skip staged steps.
- [ ] Funnel steps for spawn, first action and first upgrade are logged on the server.

## Examples
Opening timeline for a mining simulator:

| Second | Player does | Player gets |
| --- | --- | --- |
| 0 | Gains control facing a glowing rock | Pickaxe already equipped |
| 4 | Taps the rock | Rock cracks, "+5" pops, counter bumps |
| 10 | Taps two more rocks | 15 ore, upgrade button pulses |
| 15 | Buys Pickaxe II for 15 | Bigger pickaxe model, louder hit sound |
| 20 | Sees goal "Mine 50 ore to open the Cave" | Progress bar 0 / 50 |

Server funnel logging, once per new player:

```lua
--!strict
local AnalyticsService = game:GetService("AnalyticsService")

local STEPS = { Spawned = 1, FirstAction = 2, FirstUpgrade = 3 }

local function markStep(player: Player, onboarding: { [string]: boolean }, name: string)
	local step = STEPS[name]
	if not step or onboarding[name] then return end
	onboarding[name] = true
	AnalyticsService:LogOnboardingFunnelStepEvent(player, step, name)
end
```

## Related
- [[Spawn Area And First View]]
- [[Tutorial-Less Onboarding]]
- [[First Session Goal Ladder]]
- [[Feedback And Juice]]
- [[First Minute Retention And Failure Points]]
- [[Launch Metrics To Measure]]

## Sources
- https://create.roblox.com/docs/production/game-design/onboarding — get to the fun quickly, starter items and currency, low early thresholds.
- https://create.roblox.com/docs/production/analytics/funnel-events — LogOnboardingFunnelStepEvent, server-only logging, step behaviour.
- https://allthings.how/how-the-money-loop-works-in-steal-a-brainrot-belt-base-and-tool-shop/ — Steal a Brainrot starting cash and cheap first conveyor buy.
