# Steal And Carry Genre Playbook

> Makes you build a Steal a Brainrot-style game where buying, earning, stealing and defending stay tense, fair and exploit-proof.

## When to use
- Building a game where units earn on your base and other players can carry them away.
- Adding a steal or raid layer to a tycoon or collection game.
- Balancing lock timers, thief penalties and defence tools.

## Rules
1. Build the loop in this order: shared conveyor of priced units, base slots that earn per second, collect pads, then stealing, then defence tools, then rebirth. Why: Steal a Brainrot's money loop works without stealing, and stealing only matters once units have value.
2. Show each unit on the conveyor with its name, rarity, income per second and price in a floating tag readable on a phone. Why: the buy decision happens while the unit moves, so the tag is the shop UI.
3. Price units so the payback time (price divided by income per second) grows with rarity, from about a minute for commons to tens of minutes for top tiers (rule of thumb). Why: Steal a Brainrot's early units range from $25 for $1/s to $10K for $75/s, so better units earn more but take longer to pay back, which makes stealing them attractive.
4. Run guaranteed rare spawns on visible countdowns (for example a Legendary every few minutes and a Mythic less often) in addition to random spawns. Why: guide sites report guaranteed Legendary and Mythic timers above the belt, which gives every player a moment to gather around and fight over.
5. Store earnings per slot until collected and make collecting a walk to the slot or a pad. Why: collection keeps owners at their base, which is what makes defence possible.
6. Lock every base for about 30 seconds on join, then let the owner re-lock on a cooldown, and add lock time per rebirth. Why: guides describe a 30-second join lock and a 60-second re-lock growing 10 seconds per rebirth, which protects new players and rewards progression.
7. Make carrying slow the thief, disable their tools and alert the owner, and return the unit to its slot on a single hit. Why: these four costs make stealing a dash under pressure instead of a free transfer.
8. Validate every steal on the server: the base is unlocked, the thief is inside the owner's base, the unit is on a slot, and the thief carries nothing else. Why: a carry game whose steal or return logic trusts the client is wiped out by exploiters in days; see [[Server-Authoritative Remotes]].
9. Transfer ownership only when the thief reaches their own base alive, and write both players' saves in the same server step. Why: a unit that exists in two saves or none after a disconnect destroys trust in the whole game.
10. Sell defence tools for cash and gate stronger ones by rebirth: a knockback slap, speed and jump coils, timed traps. Why: Steal a Brainrot gates tool rows behind rebirth counts, so rebirth unlocks both offence and defence.
11. Reset cash and units on rebirth, and in return give an income multiplier, more lock time, more slots or a second floor, and new tools. Why: rebirth must cost what makes stealing tempting, otherwise there is nothing at risk.
12. Add a sink that consumes units for something better, such as fusing several units into one that cannot spawn on the belt. Why: Steal a Brainrot's fuse machine takes four units, which keeps old units useful and removes surplus from the economy.
13. Track a collection index per rarity and mutation and pay a permanent income bonus for completing sections. Why: index bonuses give players a reason to buy and steal units they would otherwise skip.
14. Run server-wide events that add mutations or traits multiplying unit income, and announce them to every player. Why: events put the whole server on the belt at the same time, which creates the crowds the genre runs on.
15. Never sell units themselves for Robux unless the same units can be earned; sell lock time, convenience, tools, and event triggers clearly described. Why: paying to take power away from other children feels unfair to them and invites refund disputes.
16. Protect new and small players with matchmaking-free tools: longer lock for low-value bases, no steals during the join lock, and a free respawn unit if the base is empty. Why: being robbed to zero in the first minute is the genre's biggest churn moment.
17. Forbid and actively detect forcing players out of servers, flinging and teleport steals, and log every steal with positions. Why: guides warn players about scripts used to grief in this genre, so the game must treat abuse reports as expected.
18. Keep eight or fewer bases per server and size the map so a run from any base to the belt takes a few seconds. Why: Steal a Brainrot uses eight bases per server, which keeps every base close enough to raid and defend.

## Checklist
- [ ] Every unit tag shows name, rarity, income per second and price.
- [ ] Guaranteed spawn countdowns are visible to the whole server.
- [ ] Join lock, re-lock cooldown and per-rebirth lock growth exist.
- [ ] Carrying slows, disables tools and alerts the owner; one hit returns the unit.
- [ ] Every steal is validated on the server and logged.
- [ ] Ownership moves only on arrival, with both saves written together.
- [ ] Robux does not buy units that cannot be earned.
- [ ] New players have extra protection in their first minutes.

## Examples
Steal validation on the server:

```lua
--!strict
type Base = { OwnerId: number, LockedUntil: number, Region: BasePart, Slots: { [number]: string? } }

local function canStartSteal(thief: Player, base: Base, slotIndex: number, carrying: { [Player]: string? }): boolean
	if base.OwnerId == thief.UserId then
		return false
	end
	if os.clock() < base.LockedUntil then
		return false
	end
	if carrying[thief] ~= nil or base.Slots[slotIndex] == nil then
		return false
	end
	local root = thief.Character and thief.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return false
	end
	local offset = base.Region.CFrame:PointToObjectSpace(root.Position)
	local half = base.Region.Size / 2
	return math.abs(offset.X) <= half.X and math.abs(offset.Z) <= half.Z
end
```

| Thief cost | Owner tool | Effect |
| --- | --- | --- |
| Slowed while carrying | Slap or bat | One hit returns the unit |
| Tools disabled | Trap | Freezes thieves for a few seconds |
| Owner alerted | Lock button | Blocks entry on a cooldown |

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Social And Server Loops]]
- [[Tycoon Plots And Player Bases]]
- [[Mutations And Variants]]
- [[Server-Authoritative Remotes]]
- [[Tycoon Genre Playbook]]

## Sources
- https://allthings.how/how-the-money-loop-works-in-steal-a-brainrot-belt-base-and-tool-shop/ — conveyor tags with price and income, collect labels, guaranteed spawn boards, tool prices, rebirth-locked tools, index bonus
- https://allthings.how/steal-a-brainrot-roblox-efficient-stealing-events-and-rebirths — 30-second join lock, re-lock plus 10 seconds per rebirth, carry penalties, fuse machine, rebirth costs and rewards, eight bases per server
- http://www.pocketgamer.biz/robloxs-steal-a-brainrot-becomes-first-game-to-surpass-25m-concurrent-players/ — Steal a Brainrot's 25.4M concurrent record in October 2025 and developer
- https://create.roblox.com/docs/production/monetization/paid-random-items — rules if any random outcome is sold
