# Spawn Area And First View

> Makes you compose the spawn point and first camera frame so a new player instantly sees what to do, where to go and what they could become.

## When to use
- Placing `SpawnLocation` objects or a plot-assignment system.
- Building the hub, lobby or starter zone.
- Players report "I didn't know where to go" or spawn feels crowded.

## Rules
1. Stand a test character on spawn and judge the default camera frame without touching the mouse. Why: that untouched frame is the real first impression.
2. Rotate each `SpawnLocation` so the character faces the first interactable. Why: the default camera sits behind the character, so facing decides what is seen.
3. Put a near goal and a far goal in the same frame: the first thing to use up close and something impressive in the distance, such as a locked zone or a giant late-game item. Why: the near goal starts the loop and the far goal promises depth.
4. Keep the first frame readable with strong contrast between ground, interactables and backdrop. Why: a busy frame hides the one thing the player must touch; see [[Lighting And Readability]].
5. Use several spawn points or spread them across a pad. Why: a pile of avatars hides the world and blocks the first interactable.
6. In plot games (tycoons, gardens, steal games), assign a plot on the server at join and spawn or teleport the player onto it. Why: ownership is felt in the first second and the player's own base is the loop's centre.
7. Label the player's own plot clearly with their name or avatar and a colour. Why: in a server of eight identical bases, the player must know which is theirs without asking.
8. In combat games, protect spawn with the `SpawnLocation` ForceField duration or a no-damage zone. Why: dying before understanding the controls reads as unfair.
9. Keep shops, sell pads and upgrade stations one short walk from spawn, or add teleport buttons like Grow a Garden's Seeds and Sell buttons. Why: the loop's spend step must be as quick as the earn step.
10. Enable instance streaming and make sure spawn's neighbourhood streams in first. Why: the client only needs the nearby area before control; see [[StreamingEnabled Setup]].
11. Write client scripts so they never assume distant instances exist, waiting with `WaitForChild` and timeouts or reacting to streaming events. Why: with streaming on, far parts may not be on the client yet.
12. Keep the spawn area cheap: few unique meshes, textures and sounds. Why: fewer assets to fetch means a shorter wait before control; see [[Part Count And Performance Budgets]].
13. Start ambient audio at a modest volume with no loud sting on join. Why: many players join in shared rooms, and a harsh start prompts muting or leaving.
14. Show other players' progress near spawn, such as a leaderboard, a top player's base or a rare pet showcase. Why: seeing what others earned is free advertising for the long goal.
15. Keep spawn free of walls of signs; allow one short sign at most, inside the line of sight. Why: Roblox's onboarding techniques guide favours in-world signs in view over popups, but players still skim.

## Checklist
- [ ] From spawn, untouched, the first interactable and one far goal are visible.
- [ ] Several players joining at once do not stack on one spot.
- [ ] Plot games assign and mark the player's plot on the server at join.
- [ ] Combat games protect fresh spawns.
- [ ] Shop and sell points are reachable in a few seconds or by a button.
- [ ] No client errors when distant parts are not streamed in.
- [ ] Join-to-control time was measured on phone emulation and noted.

## Examples
- Steal-style games: the player spawns on their own base, facing the central conveyor where units for sale scroll past; other players' bases with expensive units sit in view, which shows both the buy loop and the steal temptation in one frame.
- Garden games: the player spawns beside their empty plot with the seed shop and sell stall visible and one tap away.

Plot assignment sketch:

```lua
--!strict
local Players = game:GetService("Players")
local plots: { Model } = workspace.Plots:GetChildren() :: any
local owner: { [Model]: Player } = {}

local function claimPlot(player: Player): Model?
	for _, plot in plots do
		if not owner[plot] then
			owner[plot] = player
			return plot
		end
	end
	return nil
end

Players.PlayerAdded:Connect(function(player)
	local plot = claimPlot(player)
	if not plot then return end
	player.RespawnLocation = plot:FindFirstChildWhichIsA("SpawnLocation", true)
	player:LoadCharacter() -- assumes Players.CharacterAutoLoads = false
end)
Players.PlayerRemoving:Connect(function(player)
	for plot, p in owner do
		if p == player then owner[plot] = nil end
	end
end)
```

## Related
- [[First Reward Inside Thirty Seconds]]
- [[Map Layout And Wayfinding]]
- [[StreamingEnabled Setup]]
- [[Lighting And Readability]]
- [[Guidance Arrows Beams And Highlights]]

## Sources
- https://create.roblox.com/docs/reference/engine/classes/SpawnLocation — Duration, Neutral, TeamColor properties.
- https://create.roblox.com/docs/production/game-design/onboarding-techniques — in-world signs in the line of sight over popups.
- https://www.gamezebo.com/walkthroughs/grow-a-garden-beginners-guide/ — Grow a Garden's teleport buttons to the seed shop and sell stall.
