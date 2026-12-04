# Paid Random Items Compliance

> Show real odds before any random reward that Robux can reach, roll on the server, and switch paid randomness off for players whose region restricts it.

## When to use
- Adding eggs, crates, spins, gacha banners or lucky blocks that can be bought, directly or with bought currency.
- Selling luck boosts or extra rolls.
- Reviewing a shop before launch for policy risk.

## Rules
1. Treat any reward decided by chance as a paid random item if a player can reach it by spending Robux, including through a currency that Robux can buy. Why: Roblox policy covers both direct and indirect paths, and most simulator eggs qualify through bought coins or gems.
2. Show every possible reward or rarity tier with its percentage before the purchase, on the item card or one tap away. Why: disclosure before purchase is the requirement, and visible odds also build trust.
3. Generate the displayed odds from the same server config table that the roll uses. Why: two hand-maintained tables drift apart, and misstated odds are deceptive.
4. Roll on the server only, and never let the client choose or report the result. Why: a client-side roll is trivially exploitable; see [[Server-Authoritative Remotes]].
5. When a luck boost, pass or event changes the odds, update the displayed odds for that player at the same moment. Why: odds shown under a boost must be the odds the boosted roll uses.
6. Call `PolicyService:GetPolicyInfoForPlayerAsync(player)` on the server and do not offer paid random items when `ArePaidRandomItemsRestricted` is true. Why: some countries restrict them, and the platform exposes this per player.
7. Fail closed: if the policy call errors, treat the player as restricted until a retry succeeds. Why: the safe default is not to sell.
8. Hide the paid random UI for restricted players and also enforce the check again in the server purchase handler. Why: hiding is for clarity, the server check is the actual control.
9. Give restricted players a complete non-random path, such as buying a specific item at a fixed price or earning rolls with a currency that cannot be bought. Why: they still deserve a complete game with no broken buttons.
10. Add a pity counter or guaranteed reward after a set number of rolls, and show the rule next to the odds. Why: bounded bad luck reduces regret and quitting, and an undisclosed pity rule is itself missing information.
11. Never tie core progression to paid random rewards. Why: a player who cannot progress without gambling-like spending is being pressured, which is exactly what policy and parents object to.
12. Do not stage near-miss animations that show a rare reward almost landing before revealing a common one. Why: it misrepresents what happened in the roll and exists only to push another purchase, which is wrong with a young audience.
13. Never use a random item as a rewarded video ad reward or inside a promoted pass. Why: Roblox rules forbid randomized ad rewards and paid random items in promoted passes.
14. Re-read the current Roblox policy text on randomized virtual items before shipping. Why: policies change, and this page states principles while the official text governs.

## Checklist
- [ ] Every paid random item shows complete odds before purchase.
- [ ] Displayed odds are generated from the server roll table, including any active boost.
- [ ] Outcomes are rolled on the server.
- [ ] `ArePaidRandomItemsRestricted` is checked on the server, fails closed and is enforced in the purchase handler.
- [ ] Restricted players have a working non-random alternative.
- [ ] Pity rules are shown with the odds.
- [ ] No ad reward or promoted pass is random.

## Examples
```lua
--!strict
local PolicyService = game:GetService("PolicyService")

local function paidRandomAllowed(player: Player): boolean
	local ok, info = pcall(PolicyService.GetPolicyInfoForPlayerAsync, PolicyService, player)
	if not ok or type(info) ~= "table" then
		return false -- fail closed
	end
	return info.ArePaidRandomItemsRestricted == false
end
```

One table drives both the roll and the odds panel:

| Tier | Weight | Shown odds |
| --- | --- | --- |
| Common | 700 | 70% |
| Rare | 250 | 25% |
| Epic | 45 | 4.5% |
| Legendary | 5 | 0.5% |

- Pity note shown under the table: "Guaranteed Epic or better within 40 eggs."

## Related
- [[Fair Offer Design]]
- [[Game Passes Versus Developer Products]]
- [[Creator Rewards Subscriptions And Ads]]
- [[10 Rarity and RNG]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/production/monetization — chance-based items need transparency and PolicyService restrictions
- https://create.roblox.com/docs/production/monetization/developer-products — randomized rewards must follow the randomized virtual item policy
- https://create.roblox.com/docs/production/promotion/rewarded-video-ads — ad rewards cannot be randomized
- https://create.roblox.com/docs/production/monetization/game-passes — promoted passes cannot grant paid random items
