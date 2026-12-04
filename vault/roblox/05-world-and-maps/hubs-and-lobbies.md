# Lobby And Spawn Hubs

> Build the hub or lobby so that every player who spawns sees the services, the first goal and other players within seconds, and the busiest area of the map still runs smoothly.

## When to use
- Designing the central hub of a simulator, tycoon or collection game.
- Designing a pre-round lobby for obbies, horror, battlegrounds or party games.
- Fixing a crowded, laggy or confusing spawn area.

## Rules
1. Decide early whether the game has a persistent hub (simulators, tycoons, collection games) or a round lobby (horror runs, battle rounds, party games). Why: a hub is part of the loop, a lobby is a waiting room, and they are laid out differently.
2. Point every SpawnLocation so the first view faces the first action, not a wall or the shop. Why: the first view is the first instruction; see [[Spawn Area And First View]].
3. Ring the core services (shop, eggs or gacha, upgrades, rebirth, leaderboards) around the spawn within a short walk of each other. Why: players return to the hub many times per session and every extra step is repeated.
4. Spread several SpawnLocations across the hub instead of one pad. Why: a full server joining or respawning on one spot stacks characters and blocks the view.
5. Make the hub a safe zone with no damage, PvP or stealing. Why: dying or being robbed at spawn is the fastest way to lose a new player.
6. Put leaderboards, top-player displays and other players' showcase items in the hub. Why: visible social proof of what is possible motivates the next goal.
7. Keep paid offers visible from the hub but never on the walking path or in front of the first goal. Why: offers that block movement feel like a toll and hurt first-session trust.
8. In round games, show queue pads or elevators with a live player count and countdown on each one. Why: players can see when the next round starts and choose a full group, which keeps the lobby moving.
9. Send round players to the match in a few seconds and return them straight to the lobby queue afterwards. Why: idle time between rounds is where round games lose players.
10. Respawn players at their last checkpoint or zone, not the hub, when progress is spatial (obbies, zone-based maps), using Player.RespawnLocation. Why: losing a long walk on death punishes the player for playing.
11. Add one-tap teleport pads from the hub to every zone the player has unlocked. Why: the hub stays central without making distant zones a chore.
12. Reserve an empty, visible spot in the hub for limited events and new-update content. Why: live updates need a place every player walks past; see [[Update Cadence]].
13. Budget the hub tighter than other zones and measure it with a full server. Why: it is the one area where every player, every pet and every effect gather at once.
14. Keep the hub inside the area that streams in first and make scripted hub models Atomic. Why: players should never spawn into a half-loaded hub; see [[StreamingEnabled Setup]].
15. Tag hub services with CollectionService and let scripts find them by tag. Why: hub layouts move often and hard-coded paths break silently.
16. Float icon BillboardGuis over each service with a MaxDistance so labels disappear when far away. Why: labels help orientation near the hub but clutter the screen from across the map.

## Checklist
- [ ] Spawn faces the first action and the first zone is visible.
- [ ] Multiple SpawnLocations exist and nobody stacks on a full server.
- [ ] The hub is a safe zone.
- [ ] All core services are within a short walk of spawn and labelled with icons.
- [ ] Offers are visible but do not block the walking path.
- [ ] Respawn returns players to their checkpoint or zone where progress is spatial.
- [ ] Frame rate in the hub was measured with a full server.

## Examples
Persistent hub versus round lobby:

| Element | Persistent hub (simulator) | Round lobby (horror/party) |
|---|---|---|
| Centre | Spawn plus egg and shop ring | Queue pads or elevators |
| Main signal | Next zone gate in view | Countdown and player count |
| Return point | Last zone or plot | Back to queue pads |
| Liveops slot | Event stand by spawn | Featured mode pad |

Horror runs often use a lift or train car as the queue: players step in, a countdown runs, the doors close and the group is sent to the match together. The waiting space doubles as the group-forming moment.

## Related
- [[Spawn Area And First View]]
- [[Map Layout And Wayfinding]]
- [[StreamingEnabled Setup]]
- [[Menus And Shop Screens]]
- [[Part Count And Performance Budgets]]
- [[13 Retention and Social]]

## Sources
- https://create.roblox.com/docs/workspace/streaming — StreamingMinRadius loads first and never streams out; Atomic model behaviour; predictive streaming of respawn points.
- https://create.roblox.com/docs/performance-optimization/improve — dense areas cause frame drops; preload only spawn-area assets.
