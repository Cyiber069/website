# Monetization Policy Rules

> Apply Roblox's monetization rules beyond basic odds display: exact disclosure formats, restricted-player treatments, paid trading, honest discounts and the things you may never sell.

## When to use
- Designing a shop, eggs, spins, luck boosts, bundles, trading or limited offers.
- Reviewing a monetized build for policy issues before launch.
- Changing or removing something players already paid for.

## Rules
1. Count enhancement, combination and probability-modifier items as paid random items too: random-duration potions, chance-based upgrades, fusing eggs, luck boosts, pity systems and rate-up items. Why: Roblox's policy lists all of these, not just eggs and crates.
2. Show odds as percentages that sum to exactly 100%, or round long decimals and show a note that rounded totals may not equal 100%. Why: that is the documented format, and the rounding note is required when sums drift.
3. When the full list does not fit, put it behind a button labelled with a word such as "Details" or "Info", visible before purchase; a bare (i) icon is not enough. Why: the policy says a standalone symbol without a word is not sufficient.
4. If a player can only get an outcome once, recalculate and show that player's remaining odds after they own it. Why: Roblox requires up-to-date remaining odds for one-time outcomes.
5. Explain numerically what a paid luck boost does before purchase, and show the boosted odds while it is active. Why: odds-changing items must be explained in numbers and the odds display must update dynamically.
6. Make every possible outcome of a paid random item worth something to the player. Why: the Community Standards require that all outcomes provide some benefit, so "nothing" or "try again" slots are not allowed.
7. Treat a bundle containing a random item as a paid random item. Why: the Community Standards say bundles with random items count.
8. For players where `ArePaidRandomItemsRestricted` is true, pick one documented treatment: a free earnable path, a disclosed fixed order, a direct purchase priced on expected value, removing or hiding the item, a clear "unavailable in your region" message, or keeping them out of that area. Why: these are the treatments Roblox lists, and one is required.
9. Price the direct-purchase alternative from expected value: if a 10 Robux roll has a 5% chance at an item, the direct price is 200 Robux. Why: that is Roblox's own example and it keeps both paths fair.
10. Check `IsPaidItemTradingAllowed` on the server and block trading of paid items, including outcomes of paid random items, when it is false. Why: some players cannot legally trade paid items, and the policy requires the restriction.
11. Do not need odds for random rewards earned only through play with no Robux or Robux-bought currency involved. Why: Roblox states free randomized rewards do not require disclosure, though showing them still builds trust.
12. Make every discount genuine and fair: no item that is permanently "on sale" and no tiny windows designed to rush a purchase. Why: Roblox defines both as non-genuine or unfair discounts.
13. Never fake scarcity: no false "almost sold out", no countdown that resets for the same item, no "deal of the day" that never ends. Why: Roblox names these as practices to avoid at all times.
14. Use calm shop button text with young players: "View Item", "See Price", "Open Shop" rather than "GET IT NOW" or "BUY BEFORE IT'S GONE!". Why: Roblox recommends avoiding pushy or urgent language with minors.
15. Never remove or weaken what a pass or product does without proper notice to buyers. Why: removing functionality for buyers without notice is listed as fraud in the Community Standards.
16. Do not run playable gambling or contests with Robux or real-money prizes, and do not sell or buy Robux or items off-platform. Why: simulated gambling, unofficial contests and real-money trading are prohibited.
17. Do not ask for donations for a cause; a voluntary "tip jar" that gives nothing back is allowed. Why: soliciting donations is prohibited while tip jars are explicitly allowed.
18. Never offer cash-convertible rewards or NFTs. Why: Roblox systems do not support them at any rating.
19. Save every purchase grant in your own DataStore records. Why: Roblox does not record your product or purchase information for you, and lost grants are the top refund complaint.

## Checklist
- [ ] All paid randomness, including boosts, fusing and pity, is treated as a paid random item.
- [ ] Odds sum to 100% or carry the rounding note; full list behind a worded "Details" button.
- [ ] No zero-value outcomes.
- [ ] Restricted players get one documented treatment.
- [ ] Paid-item trading checks `IsPaidItemTradingAllowed`.
- [ ] No fake discounts, resetting timers or pushy button text.
- [ ] Buyers are notified before any paid feature changes.

## Examples
```lua
--!strict
local PolicyService = game:GetService("PolicyService")

-- Server: can this player trade items bought with Robux or Robux-bought currency?
local function canTradePaidItems(player: Player): boolean
	local ok, info = pcall(PolicyService.GetPolicyInfoForPlayerAsync, PolicyService, player)
	if not ok or type(info) ~= "table" then
		return false -- fail closed
	end
	return info.IsPaidItemTradingAllowed == true
end
```

| Restricted-player treatment | Factory example |
| --- | --- |
| Free earnable path | One free egg every 10 rebirths |
| Disclosed fixed order | Spin 1 = 5 gems, spin 2 = 10, spin 3 = 20, shown first |
| Direct purchase at expected value | Mythic pet sold at 200 Robux |
| Hide or remove | Wheel replaced by a direct shop for that player |
| Block with message | "Sorry, this item is unavailable in your region" |

## Related
- [[Paid Random Items Compliance]]
- [[Showing Odds To Players]]
- [[Fair Offer Design]]
- [[Trading Systems]]
- [[ProcessReceipt Idempotency]]
- [[Shop Placement And Limited-Time Offers]]

## Sources
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/monetization/paid-random-items.md — item types, disclosure format, rounding, one-instance odds, boosts, treatments, trading flag
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/monetization/index.md — genuine discounts, false urgency, language to avoid, PolicyService requirement, storing purchase data
- https://about.roblox.com/community-standards — every outcome must benefit, bundles, fraud by removing functionality, donations, contests, real-money trading
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/promotion/content-ratings.md — no cash-convertible rewards or NFTs
