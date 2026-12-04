# Trading Systems

> Build trading that keeps rare items valuable and players talking, while making duplication, scams and real-money abuse as hard as possible.

## When to use
- Deciding whether a game should have trading at all.
- Building or reviewing a trade window, a trading hub or gifting between players.
- Investigating a duplication report.

## Rules
1. Add trading only when the game has collectible items with real rarity and enough players to trade with. Why: trading turns rare pets, fruits or units into social currency that keeps players returning, but in a small or flat economy it only creates a scam surface.
2. Run every trade on the server: both players' inventories are read and changed only by server code, and the client sends nothing but item IDs to offer. Why: any trade logic on the client can be faked; see [[Server-Authoritative Remotes]].
3. Use session-locked player data so only one server can load a player's profile at a time. Why: two servers holding the same profile is the most common duplication path, and community anti-dupe advice starts here; see [[DataStore Save Patterns]].
4. Make each trade all-or-nothing: remove the items from both players, save both profiles, and only then credit the received items. Why: if one half succeeds and the other fails, items can be duplicated or lost.
5. Write a trade record with a unique trade ID before moving items, and use it on join to finish or roll back any trade that did not complete. Why: a log lets you repair data after a crash instead of guessing.
6. Re-check at the moment of execution that both players are still in the server and still own every offered item. Why: items can be sold, equipped elsewhere or traded away between offer and accept.
7. Clear both players' accept status whenever either offer changes. Why: swapping an item after the other player accepted is the classic trade-window scam.
8. Add a short countdown after both accept, as a rule of thumb 5 to 10 seconds, during which either player can cancel. Why: it gives a last look at the final offer and defeats last-second swaps.
9. Show both offers in full in the trade window with item name, rarity, quantity, mutations and icon, and repeat the final contents on the confirmation step. Why: young players get scammed by look-alike items and hidden quantities.
10. Mark items granted by a game pass as untradable, and sell anything you want tradable as a developer product. Why: Roblox's pass docs warn that a traded item stays with the other account even after the pass owner's trial ends or a refund removes the pass.
11. Before enabling regional pricing on products that can be traded, protect trades with `GetUsersPriceLevelsAsync`. Why: Roblox's managed pricing docs name trades and gifts as the arbitrage risk of regional prices.
12. Add trade cooldowns and a minimum playtime or account age before trading, as a rule of thumb. Why: they slow alt-account farming and stolen-account dumping.
13. Never let players attach Robux prices or real-money terms to in-game trades, and filter any custom trade text with Roblox text filtering. Why: Roblox prohibits trading for real money, and unfiltered text is a safety risk.
14. Keep one-way gifts behind the same two-step confirm as trades, with a daily limit. Why: "give me your pet and I will give you mine after" scams use one-way transfers.
15. Put trading in a dedicated hub or trading plaza area or place, with booths or a trade board. Why: a central place makes finding partners easy, and keeps trade spam out of the main loop.
16. Log trade volume and the most traded items, and watch for sudden item-count jumps. Why: a spike in a rare item is often the first sign of a duplication exploit.

## Checklist
- [ ] All trade logic runs on the server with session-locked data.
- [ ] Trades are atomic and logged with a trade ID that is replayed or rolled back on join.
- [ ] Ownership is re-checked at execution.
- [ ] Changing an offer clears both accepts, and a countdown follows the double accept.
- [ ] Pass-granted items are untradable.
- [ ] No Robux or real-money terms appear in trades; any custom text is filtered.
- [ ] Item counts are monitored for duplication spikes.

## Examples
Trade execution order on the server:

- Lock: mark both players `inTrade`, reject other trade requests.
- Validate: both present, both still own every offered item, neither profile is mid-save.
- Log: write `trade[tradeId] = {a = offerA, b = offerB, state = "pending"}` to both profiles.
- Remove: take offered items out of both inventories; save both; abort and restore if either save fails.
- Credit: add the received items; set state to `"done"`; save both.
- On join: any profile with a `"pending"` trade is finished or rolled back from the log.

- Pet trading games keep a separate trading plaza where booths show what each player offers, so the main world stays focused on hatching.
- A farming game lets players trade harvested fruit with mutations, which keeps rare weather mutations valuable long after the event.

## Related
- [[Leaderboards Clans And Social Status]]
- [[DataStore Save Patterns]]
- [[Game Passes Versus Developer Products]]
- [[Price Points And Pass Catalog]]
- [[10 Rarity and RNG]]

## Sources
- https://devforum.roblox.com/t/preventing-duping-methods-in-trading/2688896 — session locking, all-or-nothing trades, transaction logs, repair on join
- https://create.roblox.com/docs/production/monetization/passes.md — traded items outlive pass ownership; sell tradable items as products
- https://create.roblox.com/docs/production/monetization/managed-pricing — GetUsersPriceLevelsAsync to protect trades and gifts
- https://create.roblox.com/docs/production/analytics/retention — trading listed among D30 social mechanics
