# ProcessReceipt Idempotency

> Grant each developer product exactly once by recording its purchase ID in saved data and confirming the purchase only after that data is safely stored.

## When to use
- Writing or reviewing the `ProcessReceipt` handler.
- Adding a new developer product, a rewarded video reward or a gift purchase.
- Debugging lost or duplicated purchases.

## Rules
1. Assign `MarketplaceService.ProcessReceipt` in exactly one server Script in ServerScriptService. Why: it is a single callback, and a second assignment silently replaces the first.
2. Look up the player with `Players:GetPlayerByUserId(receipt.PlayerId)` and return `NotProcessedYet` if they are not in this server or their profile is not loaded. Why: Roblox retries the receipt later, including when the player joins another server.
3. Return `NotProcessedYet` for any product ID that is not in your server product table. Why: an unknown ID usually means a config mistake, and retrying later is safer than confirming a purchase you did not deliver.
4. Record `receipt.PurchaseId` in the player's saved profile and skip the grant if that ID is already there. Why: the callback can run more than once for one purchase, and this record makes repeat calls harmless.
5. Make each grant function change only profile data, so the grant and the purchase record are written by the same save. Why: two separate writes can half-succeed and leave a paid item missing or doubled.
6. Return `PurchaseGranted` only after the save succeeds. Why: once you confirm, the platform never asks again, so a crash after confirming loses a paid purchase.
7. Return `NotProcessedYet` whenever you are unsure: save failed, grant errored, data still loading. Why: a retry is safe and a wrong confirmation is not.
8. Wrap the grant in `pcall` and never yield without a bound inside the handler. Why: a handler that errors or hangs leaves the receipt stuck and the player without their item.
9. Use session locking so only one server can own a player's data at a time. Why: two servers granting the same receipt is the classic duplication path; see [[DataStore Save Patterns]].
10. Bound the stored purchase history, keeping as a rule of thumb the most recent 50 to 100 purchase IDs. Why: the profile must not grow without limit, and old receipts are long since confirmed.
11. Expect receipts for products bought outside the game on the experience Store tab, delivered when the player next joins. Why: the docs say these are granted through the same callback, and Roblox flags listed products whose handler does not grant them.
12. Grant rewarded video ad rewards through this same handler, using the developer product the ad reward was created from. Why: the official ad flow delivers the reward as a product receipt once the full ad has played.
13. Handle Robux transfer receipts separately with `BindReceiptHandler` and `Enum.ReceiptDecision`, applying the same record-then-confirm logic. Why: transfers use their own receipt types and decision enum, but the duplicate and loss risks are identical.
14. Log every grant with player ID, product ID, purchase ID and time to your analytics. Why: support requests ("I paid and got nothing") need evidence, and conversion data comes from the same log.
15. Test three cases before shipping: stop the server after purchase before save, force a save failure, and buy the same product several times fast. Why: these are the paths where idempotency bugs hide.

## Checklist
- [ ] One script assigns `ProcessReceipt`.
- [ ] Missing player, missing profile and unknown product all return `NotProcessedYet`.
- [ ] Purchase IDs are stored in the profile and checked before granting.
- [ ] `PurchaseGranted` is returned only after a confirmed save.
- [ ] Session locking is in place.
- [ ] Purchase history is bounded.
- [ ] The three failure tests were run and noted.

## Examples
```lua
--!strict
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local Profiles = require(script.Parent.Profiles) -- your session-locked profile module
local Products = require(script.Parent.Products) -- [productId] = function(player, profile)

local Granted = Enum.ProductPurchaseDecision.PurchaseGranted
local Retry = Enum.ProductPurchaseDecision.NotProcessedYet

MarketplaceService.ProcessReceipt = function(receipt)
	local player = Players:GetPlayerByUserId(receipt.PlayerId)
	local profile = player and Profiles.get(player)
	local grant = Products[receipt.ProductId]
	if not player or not profile or not grant then
		return Retry
	end

	if not profile.Purchases[receipt.PurchaseId] then
		local ok = pcall(grant, player, profile)
		if not ok then
			return Retry
		end
		profile.Purchases[receipt.PurchaseId] = os.time()
	end

	-- Applied in memory now or on an earlier attempt: confirm only once it is stored.
	if Profiles.saveNow(player) then
		return Granted
	end
	return Retry
end
```

- Rejoin test: buy, shut the server down before the autosave, rejoin; the item appears exactly once.
- Save-fail test: make `saveNow` return false; the handler retries and no duplicate appears on the next join.

## Related
- [[Game Passes Versus Developer Products]]
- [[DataStore Save Patterns]]
- [[Creator Rewards Subscriptions And Ads]]
- [[Shop Placement And Limited-Time Offers]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/production/monetization/developer-products — single ProcessReceipt script, retries, Store tab delivery, listed-product checks
- https://create.roblox.com/docs/production/monetization/developer-products.md — receipt validation steps and the warning against PromptProductPurchaseFinished
- https://create.roblox.com/docs/production/promotion/rewarded-video-ads — ad rewards granted through ProcessReceipt
- https://create.roblox.com/docs/production/monetization/robux-transfers — BindReceiptHandler and ReceiptDecision for transfers
