# Arena Shooter Playbook

> Makes you build a Rivals-style arena shooter with fast queues, fair hit registration, a loadout that unlocks by play, and a cosmetic economy that never sells damage.

## When to use
- Building a duel or arena PvP shooter (1v1 to 5v5, free-for-all, gun game).
- Writing gun code: raycasts, hit validation, recoil, ammo.
- Planning loadouts, ranked play and a cosmetic shop for a PvP game.

## Rules
1. Make the core format short duels with equal teams and a kill target, from 1v1 up to 5v5, as Rivals does. Why: short rounds with a clear score fit phone sessions, and equal teams keep outcomes feeling earned.
2. Put matchmaking pads or a Play button in the lobby that start a match within seconds, and add a beginner queue (Rivals has a Beginner 2v2). Why: a shooter lives or dies on time-to-first-fight, and new players need a pool where veterans do not farm them.
3. Use four loadout slots (primary, secondary, melee, utility) with one item per slot, and start everyone with a usable free kit (Rivals gives Assault Rifle, Handgun, Fists and Grenade). Why: a fixed slot count keeps balance tractable, and a strong free kit keeps the game from feeling pay-to-win.
4. Unlock further weapons with a currency earned by play (Rivals' Keys from tasks, weapon contracts and dailies), keeping most guns cheap and a few expensive novelty guns. Why: Rivals' guide notes most primaries cost under 100 Keys and pricier ones bring no major advantage, so progression adds variety, not power.
5. Give every weapon a clear role with readable trade-offs (damage, fire cooldown, crit multiplier, ammo, movement speed penalty). Why: Rivals' stat sheet slows heavy guns (the Minigun moves 25% slower) so strength always has a cost, and players can compare guns at a glance.
6. Fire on the client for instant feedback (muzzle flash, tracer, hit marker), and decide damage on the server. Why: waiting for a round-trip before showing a shot feels broken, while trusting client damage invites instant-kill exploits.
7. On the server, validate each shot: weapon equipped, ammo left, fire cooldown passed, origin near the shooter's head, and a server raycast from that origin toward the claimed hit that is not blocked by walls. Why: these checks stop the common exploits (rapid fire, shooting through walls, firing from a teleported position) at low cost.
8. Allow a small latency tolerance on hit position rather than rejecting near-misses. Why: moving targets are a few studs from where the shooter saw them at 100+ ms ping, and strict rejection makes honest players' hits vanish.
9. Rate-limit the fire remote per weapon at its real cooldown plus a small margin. Why: one remote fired 100 times a second is how speed-hackers empty a server; see [[Rate Limiting Client Requests]].
10. Give mobile players aim assist or a slightly larger hit tolerance and a tap-to-fire button inside the thumb zone. Why: most Roblox players are on touch devices, and pure mouse-aim balance leaves them unable to compete.
11. Rotate arcade and limited-time modes (gun game, team deathmatch, free-for-all, mirror loadouts) around the permanent duels. Why: Rivals keeps duels as the core and uses rotating modes as the update hook that brings players back each week.
12. Gate ranked behind real play and anti-alt checks (Rivals asks for level 100, 10 duels, 50 tasks and account checks) and seed starting rank from placement matches. Why: exploiters on fresh alt accounts ruin ranked first, and placements stop new accounts landing in the wrong tier.
13. End each ranked season with rewards tied to wins and top ranks (Rivals gives a free skin at 200 ranked wins and a unique skin for the top rank). Why: seasonal rewards turn rank into a collectible and reset the chase.
14. Sell cosmetics only: skins, wraps, charms, finishers and emotes, as Rivals does. Why: players accept paying for looks in a competitive game, but any paid damage or recoil edge kills the competitive community.
15. If skins come from cases or boxes, show each item's odds before purchase, honour PolicyService.ArePaidRandomItemsRestricted, and offer a direct-buy route for specific items (Rivals' daily shop sells named skins outright). Why: paid random items must show odds, and a direct route respects players who want one specific skin.
16. Add weapon contracts or mastery that reward kills with guns the player already owns. Why: contracts keep owned weapons in use and give daily play a currency trickle without new content.
17. Add a kill-cam or finisher animation and a clear end-of-round scoreboard. Why: the moment after a kill is the shooter's reward beat, and finishers double as a cosmetic product.

## Checklist
- [ ] A free starter loadout can win matches.
- [ ] Every weapon has a damage, cooldown, ammo and move-speed trade-off.
- [ ] Shots render on the client and are validated on the server (ammo, cooldown, origin, line of sight).
- [ ] The fire remote is rate-limited per weapon.
- [ ] Touch players have a fire button in the thumb zone and aim help.
- [ ] Ranked has an entry gate and placement matches.
- [ ] Nothing sold changes stats; random cosmetic packs show odds.
- [ ] Queue time to first fight is under a minute in a normal server.

## Examples
Server shot validation:

```lua
--!strict
local MAX_ORIGIN_OFFSET = 6 -- studs from head, allows for latency
local HIT_SLACK = 5

local function validateShot(player: Player, weapon: any, origin: Vector3, hitPos: Vector3, target: Model?): boolean
	local char = player.Character
	local head = char and char:FindFirstChild("Head") :: BasePart?
	if not head or weapon.ammo <= 0 then return false end
	if os.clock() - weapon.lastShot < weapon.cooldown * 0.9 then return false end
	if (origin - head.Position).Magnitude > MAX_ORIGIN_OFFSET then return false end
	local params = RaycastParams.new()
	params.FilterDescendantsInstances = { char }
	local dir = hitPos - origin
	local result = workspace:Raycast(origin, dir.Unit * (dir.Magnitude + HIT_SLACK), params)
	weapon.ammo -= 1
	weapon.lastShot = os.clock()
	return result ~= nil and target ~= nil and result.Instance:IsDescendantOf(target)
end
```

| Rivals-style item | Bought with | Random? |
| --- | --- | --- |
| Weapons | Keys (earned) | No |
| Skin case | Robux or Skin Tickets | Yes, odds shown |
| Wrap box, charm capsule | Keys | Yes, odds shown |
| Daily shop skin | Robux or tickets | No |
| Glorious ranked skin | Glory from ranked | No |

## Related
- [[Battlegrounds And Fighting Playbook]]
- [[Server-Authoritative Remotes]]
- [[Rate Limiting Client Requests]]
- [[Paid Random Items Compliance]]
- [[Touch Controls And Thumb Zones]]
- [[Leaderboards Clans And Social Status]]

## Sources
- https://www.sportskeeda.com/roblox-news/rivals-game-modes-guide — duel sizes 1v1 to 5v5, Beginner 2v2, arcade modes, rotating limited-time modes.
- https://progameguides.com/roblox/all-weapons-and-how-to-get-them-in-roblox-rivals/ — four slots, free starter weapons, Key costs and weapon stats, keys from quests and contracts.
- https://rivalswiki.com/wiki/shop/ — skin cases, wrap boxes, charm capsules, daily shop, ranked shop.
- https://rivalswiki.com/wiki/ranked/ — ranked entry requirements, placements, season rewards.
- https://rivalswiki.com/wiki/keys/ — Key uses, sources and Robux bundles.
- https://secretblox.com/rivals — contracts on owned guns, Skin Tickets as free case opens, cosmetic-only spending.
- https://create.roblox.com/docs/reference/engine/classes/PolicyService — ArePaidRandomItemsRestricted.
- https://devforum.roblox.com/t/combat-hitbox-server-or-client/4535993 — client detection with server validation and line-of-sight raycasts.
