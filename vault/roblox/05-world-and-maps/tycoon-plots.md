# Tycoon Plots And Player Bases

> Give every player their own plot that is assigned instantly, rebuilt from saved data on any server, and protected by server checks, so tycoon and base games feel personal and fair.

## When to use
- Building a tycoon, base-builder, farm or "steal and defend" game.
- Writing plot assignment, saving or rebuilding code.
- Adding purchase buttons, droppers or a placement grid.

## Rules
1. Build exactly as many plots as the server's max player count, all cloned from one template model. Why: one template means one place to fix bugs, and nobody can join to find no free plot.
2. Assign a free plot automatically on join (or on touching a claim pad in the first seconds), and free it when the player leaves. Why: a player without a plot has nothing to do.
3. Give every plot an origin part and position all plot contents relative to it, moving models with PivotTo. Why: the same layout must work on whichever plot the player gets.
4. Save placed items as an item id plus a CFrame relative to the plot origin, never as world positions. Why: the player will get a different plot on the next server, and world positions would put their base in someone else's.
5. Check ownership on the server for every plot interaction (buttons, collectors, doors, placement). Why: plot buttons are just parts and any client can fire touch or remotes on them.
6. Show only the next one to three purchase buttons, each with its price, and reveal the next ones when one is bought. Why: a short visible list is a clear next goal, a wall of buttons is noise.
7. Cap physical dropper output: give each dropped part a short lifetime and a per-plot limit, or simulate the value and show a cosmetic part on the client. Why: hundreds of unanchored parts per plot multiplied by a full server destroys physics time.
8. Add income to a collector pad that the player walks to, and cap offline or idle earnings. Why: the walk to collect is a small loop that keeps players at their base, and uncapped idle income breaks the economy.
9. Validate every placement on the server: inside plot bounds, snapped to the grid, not overlapping, owned item. Why: client placement data is untrusted.
10. Rebuild a returning player's plot in batches across a few frames (for example a set number of items per task.wait()) rather than all at once. Why: spawning a large base in one frame causes a visible hitch for everyone.
11. Clear the plot completely when its owner leaves: destroy models, disconnect connections, reset signs. Why: leftover parts and connections leak memory over a long server life.
12. Set the owner's respawn point to their plot. Why: in plot games the base, not the hub, is home.
13. Put a sign on each plot with the owner's name and avatar thumbnail. Why: it makes the base feel owned and lets others find a friend's base.
14. Space plots so neighbours are visible but far enough apart that streaming can drop distant plots. Why: seeing richer bases nearby is motivating, but every plot in view costs memory.
15. In steal-and-defend games, give each base a lock or shield that the owner can close for a visible countdown, and protect new or offline players more. Why: theft without a defensive window feels unfair and drives newcomers away.
16. Prevent griefing with owner-only doors or collision groups on base interiors where the genre does not involve stealing. Why: other players blocking or trapping the owner ruins the core loop.

## Checklist
- [ ] Plot count equals max players and all plots come from one template.
- [ ] A plot is assigned within seconds of joining and released on leave.
- [ ] Saves store item ids with plot-relative CFrames.
- [ ] Every plot action is ownership-checked on the server.
- [ ] Droppers are capped in part count or simulated.
- [ ] Rebuilding a large base causes no visible hitch.
- [ ] Leaving fully clears the plot.

## Examples
Plot assignment and plot-relative placement on the server:

```lua
--!strict
local Players = game:GetService("Players")

local plotsFolder = workspace:WaitForChild("Plots")
local owners: { [Model]: Player } = {}

local function claimPlot(player: Player): Model?
	for _, plot in plotsFolder:GetChildren() do
		if plot:IsA("Model") and owners[plot] == nil then
			owners[plot] = player
			plot:SetAttribute("OwnerId", player.UserId)
			return plot
		end
	end
	return nil
end

local function placeSaved(plot: Model, template: Model, relative: CFrame)
	local origin = plot:GetPivot()
	local item = template:Clone()
	item:PivotTo(origin * relative)
	item.Parent = plot
end

Players.PlayerAdded:Connect(function(player)
	local plot = claimPlot(player)
	if plot == nil then
		player:Kick("Server full, please rejoin")
	end
end)

Players.PlayerRemoving:Connect(function(player)
	for plot, owner in owners do
		if owner == player then
			owners[plot] = nil
			plot:SetAttribute("OwnerId", nil)
		end
	end
end)
```

Saving: store `origin:ToObjectSpace(item:GetPivot())` as the relative CFrame, with the item id, using the patterns in [[DataStore Save Patterns]].

## Related
- [[DataStore Save Patterns]]
- [[Server-Authoritative Remotes]]
- [[Cost Curves And Tuning]]
- [[Map Layout And Wayfinding]]
- [[Part Count And Performance Budgets]]
- [[Lobby And Spawn Hubs]]

## Sources
- https://devforum.roblox.com/t/tycoon-frameworksystem/426073 — per-player plot slots on join, save-based plots, auto-saving, plot module and snap placement.
- https://create.roblox.com/docs/performance-optimization/improve — unanchored parts cost physics, pooling instead of destroy and respawn.
- https://create.roblox.com/docs/workspace/streaming — distant content can stream out to save memory.
