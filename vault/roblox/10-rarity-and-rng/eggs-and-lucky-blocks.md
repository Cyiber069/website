# Eggs Hatching And Lucky Blocks

> Build hatching and lucky-block opening as a fast, server-owned transaction with a satisfying reveal, multi-open options and no way to lose or duplicate the result.

## When to use
- Building eggs, capsules, crates, seed packs or lucky blocks in a pet, brainrot or "+1" game.
- Adding auto-hatch, triple hatch or skip-animation features.
- Placing lucky blocks in a battlegrounds or obby-style game.

## Rules
1. Run each open as one server step: check the player is near the egg, check the cost and inventory space, deduct the cost, roll, add the item, update pity, then reply. Why: any gap between checking and deducting can be raced into free or duplicate opens.
2. Do not yield (no `task.wait`, no data store call) between the affordability check and the deduction. Why: a yield lets a second request pass the same check before the first one pays.
3. Check inventory space before charging and tell the player to make room. Why: charging and then failing to give the item is a lost purchase.
4. Rate limit open requests on the server to the fastest legitimate speed, including auto-hatch. Why: remote spam is the easiest way to abuse an open loop; see [[Rate Limiting Client Requests]].
5. Validate distance to the egg or block on the server using the character position. Why: otherwise exploiters open eggs from anywhere in the map.
6. Offer 1x and 3x opens, with larger batches (rule of thumb: 8x or 10x) as a game pass or late unlock. Why: multi-open saves taps and is a common convenience purchase in pet games.
7. Offer auto-hatch as a toggle that the server repeats while the player stays in range. Why: it respects the player's time and keeps the open loop server-controlled.
8. Keep the base reveal under about 2 to 3 seconds and let players skip or speed it (rule of thumb). Why: a long animation repeated hundreds of times becomes the thing players hate most.
9. Play the reveal on the client from the result the server already saved. Why: the animation is decoration; the item is already the player's if they leave.
10. Show the egg's odds on its billboard or one tap away, generated from the server table. Why: players compare eggs by odds, and paid eggs must disclose odds before purchase; see [[Showing Odds To Players]].
11. Let players set auto-delete or auto-sell for chosen tiers. Why: high-volume hatching fills inventories with commons, and manual cleanup drives players away.
12. Spawn world lucky blocks from server-controlled spawn points on a timer and roll their contents only when broken or opened. Why: rolling at spawn time lets exploiters read the result and target only good blocks.
13. Give lucky blocks tiered visuals (for example a different colour per block rarity) and roll from that block's table. Why: players chase the rarer-looking block, which creates movement and contests on the map.
14. Keep harmful lucky-block outcomes (traps, spawned enemies) in free, non-paid blocks only. Why: every outcome of a paid random item must give the player some benefit.
15. Add a "best pull" or recent-hatch feed to the egg area showing other players' rare results. Why: social proof of rare items keeps the area busy and gives players a target.

## Checklist
- [ ] Opens run as one server step with no yields between check and deduct.
- [ ] Inventory space is checked before charging.
- [ ] Open requests are rate limited and distance-checked on the server.
- [ ] Multi-open, auto-hatch and skip or speed-up exist.
- [ ] The result is saved before the reveal plays.
- [ ] Odds are visible at the egg or block.
- [ ] Paid blocks have no harmful or empty outcomes.
- [ ] Lucky-block contents are rolled at open time, not spawn time.

## Examples
```lua
--!strict
local MAX_DISTANCE = 12
local MIN_INTERVAL = 0.25 -- seconds between opens per player
local lastOpen: { [Player]: number } = {}

local function tryOpen(player: Player, egg: BasePart, cost: number, profile: any, roll: () -> string): string?
	local now = os.clock()
	if now - (lastOpen[player] or 0) < MIN_INTERVAL then
		return nil
	end
	lastOpen[player] = now
	local character = player.Character
	local root = if character then character:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
	if not root or (root.Position - egg.Position).Magnitude > MAX_DISTANCE then
		return nil
	end
	if profile.Cash < cost or #profile.Pets >= profile.PetSlots then
		return nil
	end
	profile.Cash -= cost -- no yield between check and deduct
	local id = roll()
	table.insert(profile.Pets, id)
	return id -- client plays the reveal for this id
end

return tryOpen
```

## Related
- [[Weighted Drop Tables On The Server]]
- [[Pity And Bad Luck Protection]]
- [[Rarity Tiers And Colours]]
- [[RNG Exploits To Prevent]]
- [[Feedback And Juice]]
- [[Paid Random Items Compliance]]

## Sources
- https://about.roblox.com/community-standards — paid random outcomes must all provide some benefit; odds disclosed before purchase.
- https://create.roblox.com/docs/production/monetization/paid-random-items — capsule items such as eggs and chests count as paid random items when bought with Robux or Robux currency.
- https://devforum.roblox.com/t/protect-your-remotes-utf8-nan-exploits/3444712 — server validation of remote input.
