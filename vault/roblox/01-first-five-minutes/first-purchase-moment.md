# First Purchase Moment

> Makes you design the first in-game purchase and the first Robux offer so they land after the player has had fun, feel fair, and stay within Roblox policy.

## When to use
- Deciding when the shop, starter pack or first game pass prompt appears.
- Pricing the first soft-currency upgrade.
- Reviewing popup timing in the first session.

## Rules
1. Make the first soft-currency purchase happen within the first minute and make it a clear improvement. Why: buying with earned currency teaches the spend half of the loop and that spending makes the game better.
2. Price the first upgrade so it is affordable after one or two core actions (rule of thumb), and the second a little later. Why: early purchases close together build the habit before costs stretch; see [[Cost Curves And Tuning]].
3. Let the player choose between at least two first purchases once the first is done, such as speed versus income. Why: a choice is the first moment the player feels ownership of their strategy.
4. Show no Robux offer before the first soft-currency upgrade and the first celebration moment. Why: asking for money before any fun converts nobody and makes the game feel like an ad.
5. Present any starter pack (Roblox defines it as an initial offer shown in the first few minutes) only after the core loop has been completed several times. Why: the player can judge value only once they know what the items do.
6. Show every paid item in context with a plain statement of what it does, like "2x coins from every rock". Why: Roblox's monetization foundations say players should see an item's relevance immediately and descriptions must be accurate.
7. Make paid boosts accelerate the free loop, never unlock the only path forward. Why: a free player who hits a pay wall in the first session leaves and never becomes a payer.
8. Use calm wording on offers: "View item" or "Open shop", not "BUY NOW" or "LAST CHANCE". Why: Roblox's monetization guidance asks creators to avoid pushy or urgent language aimed at minors.
9. Never use a fake or restarting countdown on a first-session offer. Why: Roblox's guidance names inaccurate or auto-restarting countdowns as unfair, and they break trust.
10. Show odds before purchase on any paid random item, including eggs or lucky blocks bought with Robux. Why: Roblox requires paid random items to disclose odds; see [[Paid Random Items Compliance]].
11. Check `PolicyService:GetPolicyInfoForPlayerAsync` before showing paid random items and hide them when `ArePaidRandomItemsRestricted` is true. Why: some players may not interact with paid random item generators.
12. Close a declined offer with one tap and do not show the same offer again in that session. Why: repeat prompts after a "no" read as nagging and push players out.
13. Place the shop button in a stable HUD spot and let the player open it themselves before any auto-popup. Why: self-discovered shops feel like a menu, auto-popups feel like ads; see [[Menus And Shop Screens]].
14. Grant purchases through `ProcessReceipt` idempotently and show the effect immediately in the world. Why: a paid item that appears late or twice destroys trust in the first purchase; see [[ProcessReceipt Idempotency]].
15. Track the first-session offer funnel (shown, opened, bought) separately from onboarding. Why: you need to see whether an offer is hurting retention before tuning its price.

## Checklist
- [ ] First soft-currency purchase lands within the first minute.
- [ ] No Robux prompt or popup before the first upgrade and first celebration.
- [ ] Every offer states its effect in plain words.
- [ ] No fake timers or urgent wording.
- [ ] Paid random items show odds and respect PolicyService.
- [ ] Declined offers do not reappear that session.
- [ ] Receipts are processed idempotently.

## Examples
First-session offer timing for a simulator:

| Moment | What appears |
| --- | --- |
| 0:00-0:30 | Nothing but the loop |
| ~0:20 | First soft-currency upgrade |
| ~2:00 | Second upgrade choice (speed or income) |
| ~4:00 | Zone 2 unlocked, celebration |
| After celebration | Shop button gains a small "new" dot; no popup |
| Later in session | One contextual offer, e.g. a 2x boost shown next to the zone gate |

```lua
--!strict
local PolicyService = game:GetService("PolicyService")

local function canSeePaidRandomItems(player: Player): boolean
	local ok, info = pcall(PolicyService.GetPolicyInfoForPlayerAsync, PolicyService, player)
	if not ok then return false end -- fail closed
	return not info.ArePaidRandomItemsRestricted
end
```

## Related
- [[Fair Offer Design]]
- [[Game Passes Versus Developer Products]]
- [[Paid Random Items Compliance]]
- [[ProcessReceipt Idempotency]]
- [[Menus And Shop Screens]]

## Sources
- https://create.roblox.com/docs/production/game-design/monetization-foundations — starter pack definition, showing items in context, accurate descriptions.
- https://create.roblox.com/docs/production/monetization — no pushy wording for minors, no inaccurate countdowns, PolicyService eligibility.
- https://create.roblox.com/docs/reference/engine/classes/PolicyService — ArePaidRandomItemsRestricted and IsEligibleToPurchaseCommerceProduct.
