# Inventory Index And UI Performance

> Build inventory and collection screens that stay fast with hundreds of items, and keep the whole UI cheap on low-end phones.

## When to use
- Building a pet, tool, brainrot or plant inventory with equip, lock and delete.
- Building an index or collection book that rewards completing sets.
- Profiling UI that stutters on phones or uses too much memory.

## Rules
1. Lay inventory out as a `ScrollingFrame` grid with `UIGridLayout`, square cells with an aspect constraint, and `AutomaticCanvasSize` on the scroll axis. Why: the grid adapts to any count and any screen without manual math.
2. Show on each cell: icon, rarity backing colour, a short stat number, and badges for equipped, locked and new. Why: players manage dozens of items by scanning, not by opening each one.
3. Sort by default with equipped items first, then by rarity and power descending, and offer one sort toggle and one search or filter. Why: the best items should be one glance away, and large collections need filtering.
4. Show the inventory cap as "used / max" at the top and warn before it fills. Why: a silently full inventory loses drops and feels like theft.
5. Provide "Equip Best" and multi-select delete, and require a lock or a confirm before deleting anything rare. Why: tidying a big inventory one item at a time is tedious, and losing a rare item by mis-tap is a ragequit moment.
6. Keep all inventory actions as requests to the server, which validates ownership, and redraw from the replicated result. Why: equip, delete and trade are exploit targets; see [[Server-Authoritative Remotes]].
7. Update only the cells that changed when the inventory changes instead of destroying and rebuilding the whole grid. Why: full rebuilds on every pickup cause frame spikes and reset scroll position.
8. Pool cells, or only create cells near the visible area, once a list can exceed roughly 200 items (rule of thumb). Why: thousands of live GuiObjects cost memory and layout time even when off screen.
9. Use pre-rendered 2D icon images for grid cells and keep live `ViewportFrame` 3D previews for the one selected item. Why: each ViewportFrame is its own small 3D scene, and dozens of them add up quickly on phones.
10. Build the index as pages per zone or egg, show undiscovered entries as dark silhouettes with "???", and show completion as "found / total" per page. Why: silhouettes turn gaps into goals, the core pull of collection games.
11. Reward completing an index page with something visible and lasting, such as a permanent boost or a badge. Why: a set reward gives players a reason to chase the last few entries; see [[13 Retention and Social]].
12. Show each index entry's rarity or odds where you have them. Why: knowing a pet is 1 in 10,000 makes finding it a story; paid sources must show odds anyway.
13. Keep UI images at the pixels they need: most small icons under 256x256 and rarely above 512x512, and pack many small icons into a sprite sheet with `ImageRectOffset` and `ImageRectSize`. Why: texture memory grows with pixel count, not file size.
14. Use `CanvasGroup` only while a group fade or tint is actually animating, and parent content back to a plain Frame afterwards. Why: each CanvasGroup allocates an extra texture the size of the group and can blur or downgrade under memory pressure.
15. Do not update UI text or layout every frame from `RenderStepped` or `Heartbeat` unless the value changes every frame. Why: per-frame property writes force re-layout and text work for nothing; update on change events instead.
16. Disable whole ScreenGuis or set panels `Visible = false` when closed, and disconnect their per-item connections when cells are destroyed. Why: hidden-but-active UI and leaked connections both keep costing time and memory.
17. Preload only the images the first screen and main menus need. Why: preloading everything lengthens the loading screen for no gain.
18. Profile UI on a real low-end phone with the MicroProfiler or the Developer Console before shipping a big inventory. Why: UI that is smooth in Studio on a PC can stutter on a cheap phone.

## Checklist
- [ ] Grid uses UIGridLayout, square cells and automatic canvas size.
- [ ] Cells show icon, rarity colour, stat and equipped/locked/new badges.
- [ ] Inventory shows "used / max" and warns before full.
- [ ] Rare items cannot be deleted without a lock or confirm.
- [ ] Changes update individual cells; large lists pool cells.
- [ ] Grid cells use 2D icons; at most one live ViewportFrame.
- [ ] No CanvasGroup stays active when not animating.
- [ ] Tested on a low-end phone with the profiler open.

## Examples

Updating one cell instead of the whole grid:

```lua
--!strict
local cells: { [string]: Frame } = {}

local function upsertCell(grid: ScrollingFrame, template: Frame, id: string, data: { icon: string, label: string })
	local cell = cells[id]
	if not cell then
		local newCell = template:Clone()
		newCell.Name = id
		newCell.Parent = grid
		cells[id] = newCell
		cell = newCell
	end
	local icon = (cell :: Frame):FindFirstChild("Icon") :: ImageLabel
	local label = (cell :: Frame):FindFirstChild("Label") :: TextLabel
	icon.Image = data.icon
	label.Text = data.label
end

local function removeCell(id: string)
	local cell = cells[id]
	if cell then
		cell:Destroy()
		cells[id] = nil
	end
end
```

Index page layout:

| Element | Content |
| --- | --- |
| Header | "Forest Egg — 7 / 12 found" with a progress bar |
| Grid | Found pets in colour, missing ones as silhouettes "???" |
| Footer | Page reward: "+10% Coins when complete" |

## Related
- [[Menus And Shop Screens]]
- [[UI Scaling And Constraints]]
- [[Notifications And Reward Popups]]
- [[10 Rarity and RNG]]
- [[12 Mobile and Performance]]
- [[DataStore Save Patterns]]

## Sources
- https://create.roblox.com/docs/performance-optimization/improve — texture memory by pixel count, image size guidance, sprite sheets, selective preloading, connection cleanup.
- https://devforum.roblox.com/t/canvasgroup-beta-group-transparency-on-ui-groups/1797885 — CanvasGroup extra texture per group, down-res under memory pressure, low graphics level downscaling.
- https://create.roblox.com/docs/reference/engine/classes/CanvasGroup — GroupTransparency and GroupColor3 properties.
- https://create.roblox.com/docs/ui/viewport-frames — ViewportFrame setup for 3D item previews in inventories.
- https://create.roblox.com/docs/reference/engine/classes/ViewportFrame — CurrentCamera is local, lighting properties.
- https://devforum.roblox.com/t/optimizing-ui-performance/2747469 — community discussion of ScreenGui structure and profiling.
