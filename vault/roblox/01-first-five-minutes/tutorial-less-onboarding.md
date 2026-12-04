# Tutorial-Less Onboarding

> Makes you teach the game through layout, one-line goals and just-in-time hints instead of text walls, so players learn by doing.

## When to use
- Designing how a new player learns the core loop.
- Replacing a dialogue-heavy tutorial that players skip.
- Adding a new feature that needs explaining to existing players.

## Rules
1. Teach by doing: every lesson is an action the player performs, never a page they read. Why: many players are young, on phones or reading a second language, and tap past text without absorbing it.
2. Funnel with geometry, such as a short path, a fenced starter area or a single lit doorway, toward the first interactable. Why: direction is communicated without words.
3. Show exactly one objective line with a progress count, such as "Collect 10 coins (3/10)", and replace it when done. Why: one instruction gets followed; three get ignored.
4. Advance onboarding by action, not by time: the next step appears when the server confirms the previous one. Why: fast players are not held back and slow players are not rushed.
5. Use `ProximityPrompt` for first interactions. Why: it shows the right input for keyboard, touch and gamepad automatically, so you never write "Press E" to a phone player.
6. Point at targets with beams, arrows and highlights rather than describing where they are. Why: a pointer works in every language; see [[Guidance Arrows Beams And Highlights]].
7. Teach the essential loop (earn, spend, upgrade) up front and hold every other system for a contextual tutorial. Why: Roblox's onboarding techniques guide recommends just-in-time tutorials triggered by play to cut cognitive load.
8. Trigger each contextual tutorial at the moment it becomes relevant, such as the first time inventory is full or the first time two identical items are owned. Why: a lesson is remembered when the player needs it right now.
9. Add timed hints only for players who are stuck: measure when most players finish a step in playtests, then show the hint just after that time. Why: Roblox's Plant example shows most players pressing a button within 10 seconds, so a highlight at 11 seconds helps only the rest.
10. Show each timed hint once and only to players who have not done the step. Why: guidance that never leaves feels patronising.
11. Hide trading, crafting, clans and settings-heavy menus until the player reaches the point where each matters; show long goals like rebirth as a locked button with its requirement. Why: a HUD full of unknown buttons intimidates, while a visible locked goal motivates; see [[Rebirth And Prestige Systems]].
12. Keep text for irreversible actions and Robux, in one short plain sentence. Why: rebirth resets and purchases are the places where a misunderstanding costs the player something.
13. Store the onboarding step in saved data, advance it only on the server, and let the client render only the current step's hint. Why: the sequence survives a rejoin and cannot be skipped by exploiters to claim rewards.
14. Let players who clearly know the game (they complete steps out of order) skip ahead without being dragged back. Why: forcing experienced players through steps they already did is the fastest way to annoy them.
15. A/B test onboarding variants, such as an arrow versus a short dialogue, with Roblox Experiments rather than guessing. Why: Roblox's onboarding guide recommends experiments on individual tutorial steps because intuition about what players read is often wrong.

## Checklist
- [ ] A tester told nothing completes the first loop without asking a question.
- [ ] No screen shows more than one objective.
- [ ] Hints use prompts or pointers that work on touch, keyboard and gamepad.
- [ ] Non-essential systems are hidden or locked until relevant.
- [ ] Onboarding step is saved and advanced only by the server.
- [ ] Each timed hint fires once and only for stuck players.

## Examples
Contextual tutorial triggers in a pet simulator:

| Trigger | Lesson | Format |
| --- | --- | --- |
| First egg affordable | Hatch an egg | Beam to egg, prompt on egg |
| Pets owned reaches equip limit | Equip best | Pulse on "Equip Best" button |
| Two identical pets owned | Fuse or upgrade | One-line tip plus highlight on machine |
| First time near a trading booth | Trading exists | Small sign; nothing forced |

Server-driven step with a timed hint:

```lua
--!strict
local HINT_DELAY = 11 -- seconds; set from playtest data, not guesses

local function startStep(player: Player, profile: any, step: number, showHint: (Player, number) -> ())
	profile.OnboardingStep = step
	task.delay(HINT_DELAY, function()
		if player.Parent and profile.OnboardingStep == step then
			showHint(player, step) -- fires a RemoteEvent; client draws the arrow once
		end
	end)
end
```

## Related
- [[Guidance Arrows Beams And Highlights]]
- [[First Reward Inside Thirty Seconds]]
- [[Mobile-First HUD Zones]]
- [[Watching New Players Play]]
- [[Rebirth And Prestige Systems]]

## Sources
- https://create.roblox.com/docs/production/game-design/onboarding-techniques — visual elements, contextual tutorials, timed hints and the Plant 10-second example.
- https://create.roblox.com/docs/production/game-design/onboarding — teaching essentials, experiments on tutorial steps.
- https://devforum.roblox.com/t/learn-more-about-first-time-user-experience-onboarding/2621940 — Roblox staff announcement framing FTUE techniques.
