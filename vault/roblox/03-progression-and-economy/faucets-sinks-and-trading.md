# Faucets Sinks And Trading Inflation

> Balance every way value enters the game against a way it leaves, and keep traded items worth something after months of play and every admin event.

## When to use
- Planning the economy of any game with currencies, collectibles or crafted items.
- Adding trading, a trading plaza, booths or gifting.
- Investigating rising prices, piles of unspent currency or crashing item values.

## Rules
1. List every faucet (currency or item entering) and every sink (currency or item leaving) in one sheet, per currency and per rarity tier. Why: inflation comes from an imbalance you did not write down.
2. Count items as faucets too, not only cash: every egg hatch, drop and event reward adds supply. Why: in trading games the real inflation is in items, as MMO economists have long pointed out.
3. Make sinks feel like gains: upgrades, unlocks, cosmetics, crafting, fusing and slots. Why: fees and repair costs feel like paying to stand still.
4. Add item sinks that destroy copies, such as fusing five of a pet into a stronger one, crafting, or sacrificing for a chance at a better variant. Why: removing copies is what keeps rare items rare in a game that hatches millions.
5. Model currency flow over 30, 60 and 90 days for casual, engaged and near-maximum players before launch. Why: a spreadsheet catches runaway faucets far cheaper than a live rebalance.
6. Start the economy slightly tight and loosen it after launch. Why: giving players more later feels generous; taking value away feels like a nerf and breaks trust.
7. Track sink-to-faucet ratio, currency held per active player and median item trade prices weekly after launch. Why: these numbers show inflation before players complain; see [[Launch Metrics To Measure]].
8. Use fixed-price shop items as price floors and ceilings for tradeable goods where you can. Why: if a shop always sells an item for a set amount, the player market cannot price it above that.
9. Gate trading on the server with `PolicyService` and block trading of paid items or random outcomes for players whose `IsPaidItemTradingAllowed` is false. Why: Roblox requires it for users whose local laws restrict paid item trading.
10. Never allow trades for Robux outside Roblox's own systems, and never design for off-platform sales. Why: buying or selling Robux or virtual items through third parties breaks the Community Standards.
11. Give every tradeable item a unique ID (GUID) when created and check both trade offers for duplicate IDs. Why: unique IDs make duplicated copies detectable and stop one item being traded twice.
12. Run each trade as one server transaction: lock both inventories, re-validate both sides, swap, then save both profiles. Why: a trade split across yields or saves is the classic duplication bug.
13. Show both offers on a confirm screen with a short countdown (rule of thumb: 3 to 5 seconds) that restarts whenever either side changes. Why: last-second swaps are the most common trade scam.
14. Consider a small trade tax or booth fee in soft currency as a sink, and show it before confirming. Why: high-volume trading is a faucet of value moving around, and a visible fee removes some currency without punishing play.
15. Treat admin events and server-wide luck events as large faucets and budget them in the sheet. Why: events that hand out rare items flood supply, crash trade values and make the normal grind feel pointless afterwards; see [[Luck Boosts Potions And Server Events]].
16. Release limited items with a known supply and stop the faucet when the supply is reached. Why: a stated limit is what makes a limited item hold value.

## Checklist
- [ ] A faucet and sink sheet exists for each currency and each item rarity tier.
- [ ] At least one item sink destroys copies.
- [ ] A 30/60/90-day model exists for three player types.
- [ ] Trading checks `IsPaidItemTradingAllowed` on the server.
- [ ] Every tradeable item has a unique ID, and trades reject duplicate IDs.
- [ ] Trades run as one locked server transaction followed by a save of both profiles.
- [ ] The confirm screen restarts its countdown on any change.
- [ ] Planned events are included in the faucet budget.

## Examples
Faucet and sink sheet (one row per flow):

| Flow | Type | Currency or item | Amount per hour (engaged) | Notes |
| --- | --- | --- | --- | --- |
| Core action | Faucet | Cash | from pacing table | inflates by design |
| Daily reward | Faucet | Gems | fixed | |
| Egg hatch | Faucet | Rare pets | odds x hatches | biggest item faucet |
| Upgrades | Sink | Cash | from pacing table | |
| Fuse 5 to 1 | Sink | Rare pets | 4 copies destroyed per fuse | |
| Booth fee | Sink | Cash | small % of listing | |

```lua
--!strict
-- Trade swap after both sides confirmed; runs with no yields between check and swap.
local function swap(a: { [string]: any }, b: { [string]: any }, offerA: { string }, offerB: { string }): boolean
	local seen: { [string]: boolean } = {}
	for _, id in offerA do
		if seen[id] or not a.Items[id] then return false end
		seen[id] = true
	end
	for _, id in offerB do
		if seen[id] or not b.Items[id] then return false end
		seen[id] = true
	end
	for _, id in offerA do
		b.Items[id], a.Items[id] = a.Items[id], nil
	end
	for _, id in offerB do
		a.Items[id], b.Items[id] = b.Items[id], nil
	end
	return true -- caller saves both profiles now
end
```

## Related
- [[Soft And Hard Currencies]]
- [[Multipliers And Stacking]]
- [[DataStore Save Patterns]]
- [[Server-Authoritative Remotes]]
- [[RNG Exploits To Prevent]]
- [[13 Retention and Social]]

## Sources
- https://www.gamedeveloper.com/design/the-f-words-of-mmos-faucets — item faucets outweighing cash faucets, fixed vendor prices as floors and ceilings.
- https://unity.com/resources/game-economy-design-guide — sink-to-faucet tracking, 30/60/90-day models, tight-then-loosen advice.
- https://create.roblox.com/docs/production/monetization/paid-random-items — IsPaidItemTradingAllowed requirement.
- https://about.roblox.com/community-standards — no third-party Robux or item sales, PolicyService restrictions on paid item trading.
- https://devforum.roblox.com/t/preventing-duplication-glitches-in-your-game/288916 — unique item IDs and duplicate checks in trades.
- https://beebom.com/admin-abuse-might-save-dying-roblox-games-but-hurts-them-in-the-long-run — admin events spike players but devalue normal progression.
