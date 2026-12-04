# Social And Server Loops

> Makes you design loops where other players in the server matter, stealing, trading, raids, co-op and showing off, while keeping them fair, safe and server-authoritative.

## When to use
- Adding stealing, raids, PvP, trading or co-op to a loop.
- The game feels like single-player in a shared server.
- Reviewing exploit and scam risks in player-to-player systems.

## Rules
1. Give every server at least one way other players change your loop: competition for shared spawns, stealing, trading, co-op goals or simply seeing their progress. Why: Roblox is played with friends, and shared servers are the platform's advantage over single-player games.
2. Make progress visible to others: rare pets following players, big bases, overhead titles, leaderboards near spawn. Why: seeing others' progress shows newcomers what is possible and rewards the owner with status.
3. For steal mechanics, give the thief a cost and the owner a counter: slow movement and no items while carrying, an alert to the owner, one hit returns the item. Why: Steal a Brainrot works because both theft and defence take skill and attention.
4. Give every base a timed lock or safe window and let it grow with progress, like Steal a Brainrot's lock that lengthens per rebirth. Why: owners need breaks from defending or the game becomes a chore.
5. Protect new players from theft or attack until they finish the core loop several times. Why: early losses to veterans drive new players away; see [[First Minute Retention And Failure Points]].
6. Never let stealing destroy the only copy of progress for an offline player; steal from present players or from replaceable stock. Why: losing progress while away punishes absence, which stops players returning.
7. Validate every steal, raid hit and trade on the server: distance, ownership, cooldown and state. Why: player-to-player systems are the first target for exploiters.
8. Build trades as a two-step confirm: both sides lock offers, a short countdown runs, any change resets confirmation, then the server swaps items atomically. Why: last-second swaps are the classic trade scam.
9. Save both players' inventories in the same operation after a trade, or use a trade log that can be replayed on failure. Why: a crash between two saves duplicates or deletes items.
10. Check PolicyService before allowing paid item trading for a player and hide trading if not allowed. Why: some players' policies restrict trading of items bought with Robux.
11. Use co-op goals with shared fail states for survival or raid games, such as a shared campfire or base health. Why: a shared stake makes strangers cooperate, as in 99 Nights in the Forest.
12. Announce rare events server-wide (rare hatch, big steal, boss spawn) with the player's name. Why: public moments create envy and status, which drive both play and invites.
13. Add a reason to stay in a full server with friends, such as small boosts for playing with friends or shared events. Why: friend groups that stay together keep each other playing longer.
14. Match by progress or give separate zones when one player can trivially defeat another. Why: unwinnable encounters end sessions; Roblox's onboarding guide suggests testing FTUE matchmaking with experiments.
15. Filter all player-written text with TextService and give block and report options in any social feature. Why: Roblox Community Standards apply to every player interaction, and young players need protection.

## Checklist
- [ ] Other players affect or at least visibly reflect the loop.
- [ ] Steal or attack systems have a cost, a counter and a safe window.
- [ ] New players are protected early.
- [ ] Trades use lock, countdown and atomic server swap with safe saving.
- [ ] Paid item trading respects PolicyService.
- [ ] All player text is filtered; block and report are reachable.

## Examples
Trade state machine (server):

| State | Allowed | Exit |
| --- | --- | --- |
| Editing | Add/remove items | Both press Ready |
| Ready | Nothing | Any change returns to Editing |
| Countdown | Cancel only | Timer ends |
| Swapping | Nothing | Server swaps and saves both, then closes |

```lua
--!strict
local MAX_STEAL_DISTANCE = 12

local function canSteal(thief: Player, unit: Model, ownerOf: (Model) -> Player?, baseLocked: (Player) -> boolean): boolean
	local owner = ownerOf(unit)
	if not owner or owner == thief or baseLocked(owner) then return false end
	local root = thief.Character and thief.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
	return root ~= nil and (root.Position - unit:GetPivot().Position).Magnitude <= MAX_STEAL_DISTANCE
end
```

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Returning Players And Friend Joins]]
- [[Server-Authoritative Remotes]]
- [[Rate Limiting Client Requests]]
- [[13 Retention and Social]]

## Sources
- https://allthings.how/steal-a-brainrot-roblox-efficient-stealing-events-and-rebirths — thief slowdown, owner alert, one hit returns, base lock growing per rebirth.
- https://create.roblox.com/docs/reference/engine/classes/PolicyService — policy checks per player.
- https://create.roblox.com/docs/production/monetization — PolicyService eligibility for paid item trading and other features.
- https://create.roblox.com/docs/production/game-design/onboarding — experiments on FTUE matchmaking for social games.
