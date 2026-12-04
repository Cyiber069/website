# Plus One Per Second Genre Playbook

> Makes you build a "+1 stat every second or step" game where the growing stat always has a course, race or escape to be spent on.

## When to use
- Building a "+1 speed every second", "+1 jump per step" or "+1 size per click" game.
- Turning a one-joke stat game into something with rebirths, worlds and wins.
- Tuning treadmills, multipliers and gates in a plus-one game.

## Rules
1. Put the promise in the title and make it literally true from the first second: the stat ticks up visibly on the HUD and on the character. Why: the genre is sold by its title, so a player who does not feel the stat grow in five seconds leaves.
2. Give the stat a place to be spent within the first minute: a course, runway, tower or escape that pays wins based on how far the stat takes you. Why: in +1 Speed Plane Escape, speed turns into distance and distance into wins, which is what turns a number into a game.
3. Make wins the real currency and the stat the fuel. Why: guide sites for these games describe wins as the main currency, banked only by finishing a stage or landing on a payout pad.
4. Pay wins at stage milestones along the course (pads or gates at increasing distances), not only at the end. Why: graded payouts let every run pay something, so weak players still progress.
5. Sell stat growth multipliers for wins: treadmills, floor pads, trails, foods, each tier a fixed multiplier. Why: +1 Skinny Per Step uses treadmill tiers from 1x up to 60x and +1 Speed Plane Escape sells x16 and higher pads for wins, so wins feed back into faster growth.
6. Reset the stat on rebirth for a permanent multiplier, and require a stat level rather than a currency for rebirth. Why: these games trigger rebirth at a level (for example Level 25 in one) so the reset happens right after a satisfying climb.
7. Gate worlds by level or rebirth count, and give each world a new course theme and harder hazards. Why: World 2 opening at a level milestone or after a set number of rebirths is the genre's long goal.
8. Show a notification the moment a new world or rebirth unlocks. Why: the stat grows passively, so players often miss that they crossed a gate.
9. Keep hazards readable and fair (lasers, lava, swinging hammers) and send the player back to the start or a checkpoint instead of punishing their stat. Why: the stat is the player's investment, so hazards should cost time, not progress.
10. Give a bonus for each friend in the server, shown on the HUD. Why: Every Second You Get Faster grants extra speed for each friend present, which turns the stat into an invite reason; see [[Friend Invites And Referrals]].
11. Sell stacking stat multipliers (2x, 4x and so on), a 2x wins pass, and a VIP treadmill; keep the best free multiplier reachable. Why: speed passes that stack are the genre's main revenue, but if free players cannot clear courses the server empties.
12. Clamp the stat's effect on physics: cap actual WalkSpeed or JumpPower at a tested maximum and turn the excess into a distance or score multiplier. Why: very high WalkSpeed breaks collision and camera on phones, and an uncapped stat breaks every course built before it.
13. Grow the stat on the server and replicate the value; never accept a client-reported step or distance. Why: plus-one games are a favourite target for speed exploits, and a server-owned stat makes a speed hack pointless for wins.
14. Add a short team or server event that multiplies wins, such as a timed team race where the winning team gets a bigger multiplier. Why: +1 Speed Keyboard Escape pays the winning team 10x and the losing team 2x, which gives a lonely loop a shared moment.
15. Add pets or trails only as multipliers, not as a separate economy. Why: the genre is popular because it is simple, so every extra system must feed the one stat.
16. Avoid launching a pure re-skin of an existing plus-one game; change what the stat does (fly, grow, swim, lift) and what it is spent on. Why: search lists for this genre are flooded with near-identical titles, so the twist is the only visible difference.

## Checklist
- [ ] The stat visibly ticks up within five seconds of spawning.
- [ ] A course or escape pays wins within the first minute.
- [ ] Wins are paid at milestones along the course.
- [ ] Physical speed or jump is capped and excess converts to score.
- [ ] Stat and wins are computed on the server.
- [ ] Rebirth and world gates show a notification when reached.
- [ ] Free players can reach World 2.

## Examples
Capping physical speed while the stat keeps growing:

```lua
--!strict
local MAX_WALKSPEED = 120 -- shortcut: tested cap for current courses, retest when adding a world

local function applyStat(humanoid: Humanoid, speedStat: number)
	humanoid.WalkSpeed = math.min(16 + speedStat, MAX_WALKSPEED)
end

local function winsForDistance(distance: number, statOverCap: number, winsMultiplier: number): number
	local overflowBonus = 1 + statOverCap / 1000
	return math.floor(distance / 50) * overflowBonus * winsMultiplier
end
```

| Layer | Example |
| --- | --- |
| Stat | +1 speed per second, times treadmill and rebirth multipliers |
| Spend | Runway or escape course paying wins at distance pads |
| Upgrade | Treadmills, trails, foods bought with wins |
| Reset | Rebirth at a level for a permanent multiplier |
| Long goal | Worlds gated by level or rebirths |

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Multipliers And Stacking]]
- [[Rebirth And Prestige Systems]]
- [[Friend Invites And Referrals]]
- [[Simulator Genre Playbook]]
- [[Server-Authoritative Remotes]]

## Sources
- https://allthings.how/1-speed-plane-escape-how-the-speed-and-wins-loop-works-roblox/ — +1 speed per step, wins from payout platforms, stacking speed passes, wins-priced pads, world gated by level
- https://allthings.how/1-skinny-per-step-progression-guide-roblox/ — treadmill multiplier tiers, level-gated wins, rebirth at Level 25, worlds gated by rebirth count
- https://www.roblox.com/games/13355910112/Every-Second-You-Get-Faster — speed per friend in server, premium bonus, obstacles for wins
- https://allthings.how/1-speed-keyboard-escape-how-to-get-trillions-of-trophies-and-wins/ — five-minute team battle paying 10x to winners and 2x to losers
