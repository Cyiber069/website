# Racing And Driving Playbook

> Makes you build a driving or racing game whose cars respond instantly, whose races rank players correctly and resist speed cheats, and whose garage is the long-term goal.

## When to use
- Building an open-world driving game (Driving Empire style), a track racer or a road-trip survival drive.
- Writing vehicle physics, race checkpoints and position tracking.
- Planning a car dealership, upgrades and limited cars.

## Rules
1. Pick the loop first: open-world cruise-and-earn (drive, earn cash, buy cars, race for more), structured racing (queue, grid, laps, results) or a hybrid with race pads in the open world, as Driving Empire does. Why: open world needs a big map and passive earning, while structured racing needs tracks and matchmaking, and the build effort differs.
2. Give the driver network ownership of the whole vehicle when they sit in the VehicleSeat and hand it back to automatic when they leave. Why: Roblox's docs show that without this a passenger who sat first owns the car and the driver gets laggy input.
3. Choose a chassis deliberately: the basic VehicleSeat or constraint chassis for stable arcade handling and simple collisions, or a community chassis like A-Chassis for realism. Why: DevForum racers report A-Chassis drives well but car-to-car collisions look wrong because each driver simulates their own car, so many leagues turn car-to-car collision off.
4. Put cars in a collision group that does not collide with other cars in races unless contact is the point of the game. Why: client-owned cars colliding produce "vision lag" hits from cars that look far away, which feels unfair in a race.
5. Make the first car fun: decent speed, forgiving handling and drift on a short key or button. Why: the first drive is the first-session reward, and a sluggish starter car makes the whole game feel slow.
6. Map touch controls to separate steer and throttle controls (or a tilt option) rather than one thumbstick for both. Why: DevForum drivers point out that steering and throttle on one stick is hard to control on phones.
7. Track race progress on the server with ordered checkpoints, and rank racers by lap, then checkpoint index, then distance to the next checkpoint. Why: checkpoint count alone ties most racers, and distance to the next checkpoint breaks the tie.
8. Reject skipped checkpoints and impossible speed on the server: each checkpoint must be the next in order and the time between checkpoints cannot beat a minimum computed from the fastest car's top speed. Why: client-owned cars can be speed-hacked or teleported, and these checks are cheap, as DevForum racers recommend velocity checks on the server.
9. Pay soft currency for just driving (per distance or time) plus more for races and events, as Driving Empire pays for driving, speed traps and race wins. Why: passive driving income lets casual players progress while racing pays the dedicated ones.
10. Make the dealership the long goal: dozens of cars across price bands, sortable by speed and handling, with resale value so players can trade up. Why: Driving Empire's 350-plus vehicles with resale make each purchase a step on a ladder rather than a dead end.
11. Separate looks from performance: paint, wraps, rims and plates are cosmetic, while engine, brakes and drivetrain upgrades cost soft currency and add speed. Why: cosmetic customisation is pure self-expression players happily pay for, and performance on soft currency keeps racing fair.
12. Release limited-time cars for one to two weeks with serial numbers, as Driving Empire does. Why: scarcity and serials make a car a status object and give regular reasons to return.
13. Add set collection rewards (owning a group of cars at once grants a bonus car or cash) and lock sale of cars once a set is claimed. Why: Driving Empire's collections give purpose to buying cheaper cars and act as a sink.
14. Add light cops-and-robbers or job roles in open-world games (Driving Empire's outlaws rob ATMs, security arrests them for their bounty). Why: chases give the open world player-made events without designing missions.
15. Offer solo time trials with split times and a quick restart alongside multiplayer races, plus cross-server racing lobbies if the player base is spread thin. Why: Driving Empire added solo, multiplayer and global multiplayer modes so players never wait for a full grid.
16. Monetize with a VIP cash multiplier, cheap utility passes and cash packs, not with exclusive faster cars in ranked races. Why: Driving Empire's VIP gives +50% driving cash and its passes start at 15 Robux, while pay-only speed in competitive races drives racers away.
17. Budget performance for many moving cars: low-poly collision boxes, CanTouch off on body parts, StreamingEnabled for big maps, and turn off tyre collision where the chassis allows. Why: ten physics cars near each other is the genre's main lag source on phones.

## Checklist
- [ ] Network ownership goes to the driver on sit and back to auto on leave.
- [ ] Car-to-car collision in races is a deliberate choice.
- [ ] Touch controls separate steering and throttle.
- [ ] Race positions use lap, checkpoint index and distance to next.
- [ ] Server rejects skipped checkpoints and impossible split times.
- [ ] Driving pays a small passive income.
- [ ] Performance upgrades cost soft currency only.
- [ ] Limited cars carry serials and a clear end date.

## Examples
Driver ownership and race position:

```lua
--!strict
local Players = game:GetService("Players")

local function bindSeat(seat: VehicleSeat)
	seat:GetPropertyChangedSignal("Occupant"):Connect(function()
		local hum = seat.Occupant
		local player = hum and Players:GetPlayerFromCharacter(hum.Parent)
		if player then
			seat:SetNetworkOwner(player)
		else
			seat:SetNetworkOwnershipAuto()
		end
	end)
end

type Racer = { lap: number, cp: number, distToNext: number }
local function ahead(a: Racer, b: Racer): boolean
	if a.lap ~= b.lap then return a.lap > b.lap end
	if a.cp ~= b.cp then return a.cp > b.cp end
	return a.distToNext < b.distToNext
end
```

| Earning source | Who it serves | Rule of thumb share of income |
| --- | --- | --- |
| Driving distance | Casual cruisers | Small, steady |
| Races and time trials | Competitive players | Largest per minute |
| Events and collections | Returning players | Burst rewards |

## Related
- [[Server-Authoritative Remotes]]
- [[Touch Controls And Thumb Zones]]
- [[StreamingEnabled Setup]]
- [[Part Count And Performance Budgets]]
- [[Live Events And Limited-Time Content]]
- [[Obby And Tower Obby Playbook]]

## Sources
- https://create.roblox.com/docs/physics/network-ownership — vehicle seat ownership example, SetNetworkOwner and SetNetworkOwnershipAuto.
- https://create.roblox.com/docs/workspace/collisions — collision groups, CanTouch for performance.
- https://devforum.roblox.com/t/optimal-way-to-script-a-vehicle-chassis/234902 — client control via network ownership plus server velocity checks.
- https://devforum.roblox.com/t/a-chassis-car-collisions-lag/1443583 — A-Chassis runs on the client, collision lag, leagues disabling car-to-car collision.
- https://devforum.roblox.com/t/how-do-you-make-a-car/1675381 — tank chassis versus constraint chassis versus A-Chassis, separate steer and throttle on mobile.
- https://devforum.roblox.com/t/what-is-the-best-way-for-me-to-make-racing-a-thing-in-my-driving-game/638353 — checkpoints plus distance to next for race position.
- https://devforum.roblox.com/t/new-studio-racing-template/2805745?page=6 — driver-only physics and occupant network ownership in the racing template.
- https://roblox.fandom.com/wiki/Driving_Empire_by_Voldex/Driving_Empire — 350+ vehicles, limited cars with serials, race modes, solo and global multiplayer, jobs.
- https://drivingempire.fandom.com/wiki/Currencies — cash from driving, speed traps and races, VIP +50%, cash packs, bounty.
- https://www.obbydesk.com/blog/driving-empire-guide — collections lock car sales, job roles.
- https://earnaldo.com/blog/car-dealership-tycoon-vs-driving-empire — Driving Empire pass prices.
