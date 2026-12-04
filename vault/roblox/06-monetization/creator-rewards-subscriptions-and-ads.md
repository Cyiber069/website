# Creator Rewards Subscriptions And Ads

> Earn from engagement, memberships, subscriptions and ads in the ways Roblox pays today, without replacing fair purchases or hurting the player's session.

## When to use
- Planning revenue beyond passes and products.
- Adding a subscription, a Roblox Plus prompt, rewarded video ads or immersive ad billboards.
- Someone mentions "Premium Payouts" and needs the current system.

## Rules
1. Treat Premium Payouts as gone: Roblox deprecated engagement-based payouts on July 24, 2025 and replaced them with Creator Rewards. Why: designing for the old Premium playtime formula optimises for a payout that no longer exists.
2. Design for Daily Engagement Rewards, which pay 5 Robux per Active Spender per day who plays 10 or more minutes in your game when it is one of the first three experiences they launch that day. Why: this rewards being a daily habit with real sessions, so daily reasons to return and a strong first 10 minutes earn directly.
3. Use share links and a strong first session for Audience Expansion Rewards, which pay 35% of a new or returning user's qualifying spend across Roblox (up to the first $100 in their first 60 days) when they join through your link or play your game first that day for 10 or more minutes. Why: this pays for bringing people to Roblox, but only if the game averages 100 or more DAU for the following 60 days.
4. Never inflate any reward metric with bots, alt accounts or forced idling. Why: Roblox removes rewards or creators from the program for inauthentic engagement.
5. Know that Roblox Plus replaced Premium in 2026: Plus subscribers get discounts on in-game purchases that Roblox pays for, so your earnings per sale do not drop. Why: you do not need to lower prices for members, but prices must come from the platform so the discounted price shows correctly.
6. Offer the Plus subscription prompt with `MarketplaceService:PromptRobloxSubscriptionPurchase(player)` only at a natural, non-blocking moment, and read status with `Player.HasRobloxSubscription`. Why: the docs say a new subscriber started from your game can earn you up to 750 Robux over three months, but a nagging prompt costs more in retention.
7. Give Plus or subscription members perks that free players can still match through play. Why: Roblox's membership guidance forbids gameplay advantages others cannot reach and forbids using a membership prompt as a paywall.
8. Use experience subscriptions for recurring comfort perks such as a daily gem stipend, a monthly cosmetic or extra daily rewards, with each subscription's benefits distinct. Why: subscriptions cannot be mutually exclusive tiers, and overlapping tiers confuse buyers.
9. Price subscriptions from the documented options: local currency at $2.99, $4.99, $7.99, $9.99 or $14.99 a month, or Robux at 49 or more. Why: these are the only allowed price points, and local-currency subscriptions cannot be repriced, only deleted and recreated.
10. Expect 70% of subscription value, rising to 100% from the second month for local-currency subscriptions. Why: the payout structure rewards keeping subscribers, so design benefits that stay useful month after month.
11. Check subscription status on the server at `Players.PlayerAdded` and on `Players.UserSubscriptionStatusChanged` with `GetUserSubscriptionStatusAsync`, not only at purchase. Why: renewals, cancellations and lapses happen outside your game.
12. Never delete an active subscription unless you mean to refund everyone; take it off sale and let existing subscribers renew instead. Why: deleting refunds all active subscribers and pays you nothing.
13. Add rewarded video ads only as opt-in buttons that say exactly what the player gets, checking `AdService:GetAdAvailabilityNowAsync(Enum.AdFormat.RewardedVideo)` on the client and showing the button only when it returns available. Why: an ad button that does nothing when tapped teaches players to ignore all ad offers.
14. Run the ad from the server with `CreateAdRewardFromDevProductId` and `ShowRewardedVideoAdAsync`, and grant the reward in `ProcessReceipt`. Why: the reward is delivered as a product receipt only after the full ad plays, so grant logic stays in one place.
15. Make each ad reward a developer product you already sell in the shop, never random, never Robux and never large enough to unbalance the economy. Why: these are Roblox's rules for rewarded ads, and an oversized reward devalues your paid packs.
16. Show rewarded ads only in safe moments such as the lobby, with damage paused, and never as a gate on progress. Why: ads run 6 to 30 seconds full screen, and dying during one feels like a scam.
17. Place immersive ad billboards only where they fit the world, sized between 8 x 4.5 and 32 x 18 studs, unobstructed, and hidden for players whose `PolicyService` info has `AreAdsAllowed` false. Why: out-of-range or blocked units are invalid and earn nothing, and policy-restricted players must not see ads.
18. Check publisher eligibility before building for ads: owner 13 or older, ID verified with two-step verification, a public game with about 2,000 unique monthly visitors, and an approved content questionnaire. Why: small games cannot serve ads yet, so ad revenue should never be in a launch plan.

## Checklist
- [ ] No design document or code refers to Premium Payouts as a live system.
- [ ] Member and subscriber perks have free-play equivalents.
- [ ] Subscription status is checked on join and on status change, on the server.
- [ ] Ad buttons appear only when an ad is available and state the reward.
- [ ] Ad rewards are shop products, not random, not Robux.
- [ ] Ads never interrupt combat or gate progress.
- [ ] Billboards meet size rules and respect `AreAdsAllowed`.

## Examples
Rewarded ad, server side:

```lua
--!strict
local AdService = game:GetService("AdService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local AD_REWARD_PRODUCT = 0 -- a coin pack you also sell in the shop
local WatchAd = ReplicatedStorage:WaitForChild("WatchAd") :: RemoteEvent
local busy: {[Player]: boolean} = {}

WatchAd.OnServerEvent:Connect(function(player: Player)
	if busy[player] then return end -- one ad at a time per player
	busy[player] = true
	local ok, err = pcall(function()
		local reward = AdService:CreateAdRewardFromDevProductId(AD_REWARD_PRODUCT)
		AdService:ShowRewardedVideoAdAsync(player, reward)
	end)
	if not ok then warn("ad failed", err) end
	busy[player] = nil
	-- the coins arrive through ProcessReceipt once the ad completes
end)
```

| Revenue source | What drives it | Design lever |
| --- | --- | --- |
| Daily Engagement Rewards | Active Spenders playing 10+ minutes early in their day | Daily rewards, strong first 10 minutes |
| Audience Expansion Rewards | New and returning users through share links | Invite flows, first session quality |
| Subscriptions | Monthly renewals | Benefits that stay useful every month |
| Rewarded video | Opt-in ad views | Fair, clearly stated rewards in safe zones |

## Related
- [[ProcessReceipt Idempotency]]
- [[Fair Offer Design]]
- [[Daily Rewards Streaks And Playtime Gifts]]
- [[Friend Invites And Referrals]]
- [[Launch Metrics To Measure]]

## Sources
- https://create.roblox.com/docs/production/monetization/premium-payouts — deprecation on July 24, 2025, no paywall or unmatched advantage for members
- https://create.roblox.com/docs/creator-rewards — Daily Engagement and Audience Expansion rules, Active Spender definition, payouts
- https://create.roblox.com/docs/production/monetization/roblox-plus — Plus discounts covered by Roblox, signup earnings, subscription APIs
- https://www.tubefilter.com/2026/04/13/roblox-plus-creator-payouts/amp/ — Plus replacing Premium in 2026
- https://create.roblox.com/docs/production/monetization/subscriptions — price tiers, payouts, status checks, deletion and refund rules
- https://create.roblox.com/docs/production/promotion/rewarded-video-ads — eligibility, ad flow, reward rules, placement advice
- https://create.roblox.com/docs/production/monetization/immersive-ads — billboard sizes, eligibility, AreAdsAllowed, earnings rules
