# Map Layout And Wayfinding

> Arrange the world as a compact hub with clearly gated zones and tall landmarks, so players always know where they are and where the next unlock is.

## When to use
- Blocking out a new simulator, tycoon, obby or collection map.
- Adding a new zone or world to a live game.
- Fixing reports that players "don't know where to go" or quit before the second zone.

## Rules
1. Block out the whole map with plain, untextured parts and walk it on phone emulation before detailing anything. Why: moving a grey box costs seconds, moving a finished zone costs a day.
2. Use a hub-and-spoke layout: spawn, shops, eggs and the rebirth station in a central hub, gameplay zones branching off it. Why: every trip starts and ends somewhere familiar, and players pass the services on every trip.
3. Put the first zone right next to spawn, so the first reward needs almost no walking (rule of thumb: under ten seconds). Why: travel before the first reward spends the budget in [[First Reward Inside Thirty Seconds]].
4. Order zones along one visible path and make the next zone's gate visible from inside the current zone. Why: a gate the player can see while grinding is a goal, as described in [[First Session Goal Ladder]].
5. Gate zones with a physical barrier that shows the price or requirement on a SurfaceGui or BillboardGui in a dedicated "locked" colour. Why: an invisible wall reads as a bug, a priced gate reads as a target.
6. Enforce zone access on the server: check the player's unlocks before granting rewards from a zone and return trespassers to their highest unlocked zone. Why: barriers are client-visible geometry and exploiters walk through them; see [[Server-Authoritative Remotes]].
7. Make each new zone visibly richer than the last (new palette, bigger landmark, larger reward models). Why: unlocking should feel like arriving somewhere, which is what makes the next gate worth saving for.
8. Shorten travel as the map grows with teleport pads, speed upgrades or shortcuts, and time the longest routine trip in seconds. Why: walking is dead time in the loop and grows with every zone you add.
9. Keep the map compact and fill it, rather than spreading content over a large empty area. Why: empty space costs memory and attention and spreads players so thin the server feels deserted.
10. Give every zone one tall landmark with a unique silhouette that is visible over other geometry from the hub. Why: players navigate by silhouette long before they read signs.
11. Give every zone one dominant palette that no other zone uses. Why: a single glance tells the player where they are, which also makes screenshots and thumbnails readable.
12. Lead the eye along the intended route with brighter ground, rails, lamps or particles. Why: people follow light and contrast without thinking; see [[Lighting And Readability]].
13. Label services with icons (coin over the shop, egg over the hatchery) rather than words. Why: icons work across languages and reading ages, and much of the audience is young.
14. Point at the current objective with a Beam or arrow when it is out of view, and remove the pointer once the player reaches it. Why: a persistent pointer replaces a tutorial, as in [[Tutorial-Less Onboarding]].
15. Make main walkways wide and jumps forgiving (rule of thumb: main paths at least four character-widths, gaps on the critical path that a first-time phone player clears). Why: thumbstick movement is far less precise than a keyboard.
16. Avoid tight interiors and low ceilings on routes players walk often. Why: the camera clips into walls and touch players correct the camera slowly.
17. Space ProximityPrompts and interact points so two prompts never appear at once from one standing position. Why: overlapping prompts make players trigger the wrong action.
18. Size the play area and the server's max players together, and give each player their own resource nodes or plot if resources are contested. Why: seeing others play is motivating, fighting over scarce nodes is frustrating.
19. Catch falls: put an invisible reset floor or a check under the map that returns the player to their last zone instead of letting them die and respawn at the hub. Why: a fall that costs a long walk back feels like a punishment for exploring.

## Checklist
- [ ] From spawn, the first zone and the hub services are visible without turning the camera far.
- [ ] Every zone has a landmark and a palette no other zone uses.
- [ ] Every locked gate shows its requirement, and the server rejects activity in locked zones.
- [ ] The longest routine trip was timed and has a shortcut, teleport or speed option.
- [ ] The map was walked on phone emulation without camera clipping or missed critical jumps.
- [ ] No two ProximityPrompts overlap from a single standing spot.
- [ ] Falling off the map returns the player near where they fell.

## Examples
Typical simulator layout, described in our own words:

| Area | Position | Purpose |
|---|---|---|
| Hub | Centre | Spawn, shop, eggs, rebirth, leaderboards |
| Zone 1 | Touching hub | First reward within seconds |
| Zone 2 gate | Visible from Zone 1 | Priced barrier, first saving goal |
| Zones 3 to N | Along one curving path | Each with new palette and landmark |
| Teleport pads | Hub edge | One pad per unlocked zone |

Server-side zone check before granting a reward:

```lua
--!strict
local ZoneService = {}

local unlocked: { [Player]: { [string]: boolean } } = {}

function ZoneService.canEarnIn(player: Player, zoneName: string): boolean
	local zones = unlocked[player]
	return zones ~= nil and zones[zoneName] == true
end

return ZoneService
```

## Related
- [[Lobby And Spawn Hubs]]
- [[Spawn Area And First View]]
- [[First Session Goal Ladder]]
- [[Lighting And Readability]]
- [[StreamingEnabled Setup]]
- [[Tycoon Plots And Player Bases]]

## Sources
- https://create.roblox.com/docs/effects/beams — Beam needs two attachments, FaceCamera, used for pathways.
- https://create.roblox.com/docs/tutorials/curriculums/environmental-art/develop-polished-assets — greybox-first workflow and keeping sight lines when detailing.
