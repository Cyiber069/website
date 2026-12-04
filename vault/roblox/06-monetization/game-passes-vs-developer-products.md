# Game Passes Versus Developer Products

> Pick the right purchase type for every item, apply pass perks from a live ownership check, and grant everything on the server so purchases survive refunds, free trials and exploits.

## When to use
- Deciding whether a new item is a game pass or a developer product.
- Writing or reviewing the code that checks pass ownership or applies a perk.
- Adding a purchase button, a price label or a personalised shop order.
- Turning on pass free trials or selling items outside the experience.

## Rules
1. Sell a permanent perk that is applied while the player plays (2x coins, VIP door, auto-collect, extra equip slots) as a game pass, and sell anything consumed, stacked, saved or traded (currency, boosts, skips, pets that can be traded) as a developer product. Why: pass ownership can end through a refund, a trial ending or the player deleting the pass, so anything written into save data from a pass outlives the ownership that paid for it.
2. Check pass access with `MarketplaceService:UserOwnsGamePassAsync(userId, passId)` every time access matters (on join, on spawn, when the perk is used), and never read ownership from a saved flag or a session table. Why: Roblox caches the result internally so repeat calls are cheap, and a cached `true` lets a free-trial player keep the perk after the trial ends.
3. Wrap every ownership call in `pcall` and deny access when it fails, then try again at the next check. Why: it is a web call that can error, and failing closed for one check is better than handing out a paid perk for free.
4. Apply every perk inside server logic, for example by reading ownership in the server function that calculates the reward. Why: a multiplier applied on the client can be edited by an exploiter.
5. Never write a pass benefit into saved data; rebuild it from the live ownership check each session. Why: the official pass docs call this the most common way trial and refunded players keep benefits they no longer own.
6. Listen to `PromptGamePassPurchaseFinished` on the server and, when it reports success, apply the same runtime benefits you apply on join so the player never has to rejoin. Why: making a buyer rejoin to receive their purchase feels broken and generates refund requests.
7. Before granting any one-time bonus tied to a pass (a free pet with the VIP pass, a lump of coins), call `GetPassOwnershipAsync` and require its `Owned` field to be true. Why: `PromptGamePassPurchaseFinished` also fires when a free trial starts, and `Active` is true during a trial while `Owned` is not.
8. Turn on pass free trials only after auditing the code against rules 2, 5 and 7, because since December 2, 2026 any pass with trials enabled lets each player try it for one session. Why: trials are off by default for new passes, and code written for permanent ownership leaks benefits once trials are on.
9. Prompt developer products from the client with `PromptProductPurchase` and grant them only in the server's `ProcessReceipt` callback, never in `PromptProductPurchaseFinished`. Why: the docs state that event does not confirm a purchase happened; see [[ProcessReceipt Idempotency]].
10. Keep every pass ID and product ID, with what it grants, in one server ModuleScript. Why: one table is the single place to audit what each purchase gives and to keep shop UI and grant logic in sync.
11. Read display prices from the platform with `GetProductInfoAsync` (with `Enum.InfoType.GamePass` or `Enum.InfoType.Product`) or `GetDeveloperProductsAsync`, called on the client and cached, never from constants. Why: regional pricing, price tests and Roblox Plus discounts mean different players see different prices, and the docs say the client must fetch them to show the personalised one.
12. Mark passes and products Listed and give every product a custom icon, so they can sell from the experience's Store tab. Why: products bought there are delivered through `ProcessReceipt` when the player next joins, and Roblox stops showing listed products off-site if your receipt handler looks broken.
13. Make passes survive rebirth, prestige and data resets. Why: a paid perk that disappears on rebirth is the fastest way to lose a buyer's trust; see [[Rebirth And Prestige Systems]].
14. Load personalised shop ordering once at join with `RankProductsAsync` or `RecommendTopProductsAsync`, inside `task.spawn`. Why: both are rate limited or can be slow, and recommendations need at least one sale in the past 28 days, so the shop must still work with an empty result.
15. Launch with a short catalogue, as a rule of thumb four to eight passes and four to six products, and add more only when data shows demand. Why: every extra item dilutes the shop and is one more grant path to test.
16. Expect to keep 70% of the Robux spent on your own passes, and note that a pass from another creator sold in your game pays you a 10% affiliate fee. Why: these are the official figures for passes and they set the real value of each sale when you compare against ads or subscriptions.
17. Test every purchase path in Studio, where purchases are simulated and free trials last one hour. Why: you can exercise buy, mid-session buy, trial start and trial expiry without spending Robux; see [[Studio Test Modes]].

## Checklist
- [ ] Every permanent runtime perk is a pass; every consumable, saved or tradable item is a developer product.
- [ ] Pass access comes from a live `UserOwnsGamePassAsync` call in `pcall`, never from saved or session data.
- [ ] No pass benefit is written into the save file.
- [ ] One-time pass bonuses check `GetPassOwnershipAsync().Owned`.
- [ ] A pass bought mid-session works without rejoining.
- [ ] Product grants happen only in `ProcessReceipt`.
- [ ] Shop prices come from `GetProductInfoAsync` or `GetDeveloperProductsAsync`, not constants.
- [ ] All IDs live in one server module.

## Examples
Live ownership check used by the server reward function:

```lua
--!strict
local MarketplaceService = game:GetService("MarketplaceService")

local PASS_2X_COINS = 0 -- set to the real pass id

local function ownsPass(player: Player, passId: number): boolean
	local ok, owns = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, passId)
	return ok and owns == true -- fail closed
end

local function coinReward(player: Player, base: number): number
	local mult = if ownsPass(player, PASS_2X_COINS) then 2 else 1
	return base * mult
end
```

| Item | Type | Why |
| --- | --- | --- |
| 2x Coins | Pass | Runtime multiplier, ends cleanly if ownership ends |
| 500 Coins | Product | Consumed and saved |
| 30-minute 2x Luck | Product | Timed boost, stored with an expiry |
| Tradable Golden Pet | Product | Saved and tradable, so it must not hang off a pass |
| VIP room | Pass | Access check on the door each time |

## Related
- [[ProcessReceipt Idempotency]]
- [[Price Points And Pass Catalog]]
- [[Fair Offer Design]]
- [[Menus And Shop Screens]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/production/monetization/game-passes — free trials, live ownership checks, GetPassOwnershipAsync, recommendations, Listed passes
- https://create.roblox.com/docs/production/monetization/passes.md — trial-safe code patterns, no cached or saved ownership, gifting and trading warnings
- https://create.roblox.com/docs/production/monetization/developer-products — ProcessReceipt-only granting, Store tab sales, price limits, client-side price display
- https://create.roblox.com/docs/monetize-experiences — 70% pass share and 10% affiliate fee
