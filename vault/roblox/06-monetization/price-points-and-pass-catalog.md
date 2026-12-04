# Price Points And Pass Catalog

> Build a small, well-priced catalogue of the passes and products that simulator-style games reliably sell, with a starter pack and currency ladder that are easy to compare.

## When to use
- Picking the launch catalogue for a simulator, tycoon, "+1" or lucky-block game.
- Setting Robux prices, currency pack tiers or a starter pack.
- Deciding whether to opt items into managed pricing.

## Rules
1. Start every catalogue from the same core pass set and drop the ones that do not fit the loop: 2x currency, auto-collect or auto-click, extra storage or backpack, extra equip slots, faster or multi hatch, and VIP. Why: these map to the frictions every simulator loop has (earning, collecting, holding, equipping, opening), so players already understand them.
2. Make 2x currency the anchor pass and keep its effect simple and permanent. Why: it is the perk buyers feel every single session, so it is usually the first pass a new buyer picks.
3. Sell auto-collect or auto-click as a pass only when manual collection is already part of the free loop and stays possible for free. Why: automation is a convenience over something the player already does, not a replacement for a missing feature.
4. Price extra storage against the moment storage fills, and always show the free alternative (sell, upgrade with soft currency) next to it. Why: a storage pass is a contextual offer, and naming the free option keeps it fair.
5. Make VIP a bundle of status and comfort (chat tag, lounge, small bonus such as +10% earnings) rather than raw power. Why: status perks sell on visibility and do not break balance for free players.
6. Sell luck boosts only with the boosted odds displayed. Why: a luck boost changes a paid random roll, so [[Paid Random Items Compliance]] applies.
7. Price passes in common Roblox bands and end prices in 9, as a rule of thumb: small perks 49 to 149, core perks 199 to 499, big bundles 799 and up. Why: forum developers report that new, uninvested players balk at high first prices and that only a small share of players ever spend, so a cheap entry point plus a few core passes covers both groups; treat the bands as starting points to test, not facts.
8. Price stronger perks higher than weaker ones in the same family, so 2x is cheaper than 3x and a 30-minute boost is cheaper than a permanent pass. Why: an inverted ladder makes one item a trap and the other a steal, which players notice and resent.
9. Offer five to six currency pack tiers where each larger pack gives clearly more currency per Robux, and print the bonus ("+20% bonus") on the card. Why: a simple, checkable value step lets players choose without doing arithmetic.
10. Make the starter pack a one-time developer product with a saved "bought" flag, contents worth clearly more than its price, and a low price, as a rule of thumb 49 to 199 Robux. Why: Roblox's design guide defines it as the first offer new players see, so its job is converting first-time buyers, and it holds currency so it cannot be a pass.
11. Compute a bundle's savings from the items' real standalone prices and show the number ("worth 650 Robux, yours for 299"). Why: Roblox's guidance asks for clear savings, and a made-up "worth" price is a fake discount.
12. Show the starter pack card in the shop from the first minute but pop it up only after the first milestone (first rebirth, first rare hatch, first upgrade). Why: it pairs Roblox's starter-pack timing with the rule against offers before the player has had fun; see [[Fair Offer Design]].
13. Opt passes and products into managed pricing once the game has steady sales, and let its price optimization tests pick final prices. Why: it tests prices on subsets of your own players and adjusts regional prices between 30% and 100% of your default price, which beats guessing.
14. Before opting a developer product into regional pricing, protect any gifting or trading that uses it with `GetUsersPriceLevelsAsync`. Why: a cheap regional price can be bought in bulk and gifted or traded to full-price regions.
15. Keep any pass you plan to promote on the Buy Robux page priced above 49 and below 801 Robux, and never random. Why: those are the documented limits for promoted passes.
16. Sell multipliers that stack in a stated way ("2x pass and 2x boost give 4x") and show the total on the HUD. Why: buyers want to see what they paid for, and hidden stacking rules create support tickets.
17. Give paid private servers a price and a purpose (quiet farming, trading with friends) if the game supports them. Why: they are a documented monetization option, and Roblox Plus subscribers get paid private servers free, which can earn the owner a payout.
18. Revisit prices only with data, at most once per update cycle, and never raise the price of an item players are midway through saving for without notice. Why: frequent or surprise price changes feel like a bait-and-switch.

## Checklist
- [ ] Each pass in the catalogue maps to a friction in the core loop.
- [ ] Stronger or longer perks cost more than weaker or shorter ones.
- [ ] Currency packs give more per Robux as they grow, and show the bonus.
- [ ] The starter pack is a one-time product with a saved flag.
- [ ] Bundle "worth" numbers are computed from real standalone prices.
- [ ] Luck boosts show boosted odds.
- [ ] Gifted or tradable products are protected before regional pricing is enabled.

## Examples
Launch catalogue for a pet simulator (prices are starting points for testing, not benchmarks):

| Item | Type | Start price | Notes |
| --- | --- | --- | --- |
| 2x Coins | Pass | 299 | Anchor pass |
| Auto Hatch | Pass | 199 | Free players can still hatch by hand |
| +50 Backpack | Pass | 149 | Offered when backpack fills |
| +2 Pet Slots | Pass | 249 | Shown at the equip screen |
| VIP | Pass | 399 | Tag, lounge, +10% coins |
| Starter Pack | Product, one-time | 99 | 3 eggs worth, 1 boost, 1 pet; "worth 350" from real prices |
| Coin packs | Products | 25 / 79 / 199 / 449 / 999 | Bonus grows from 0% to +40% |
| 2x Luck 30 min | Product | 49 | Shows boosted odds |

## Related
- [[Game Passes Versus Developer Products]]
- [[Fair Offer Design]]
- [[Shop Placement And Limited-Time Offers]]
- [[Soft And Hard Currencies]]
- [[Cost Curves And Tuning]]

## Sources
- https://create.roblox.com/docs/production/game-design/monetization-foundations — starter pack definition, bundles, durable versus consumable items
- https://create.roblox.com/docs/production/monetization/managed-pricing — managed pricing, price tests, 30% to 100% regional bounds, GetUsersPriceLevelsAsync for trades and gifts
- https://create.roblox.com/docs/production/monetization/game-passes — promoted pass price limits and no paid random items
- https://create.roblox.com/docs/production/monetization/roblox-plus — paid private server payouts for Plus subscribers
- https://create.roblox.com/docs/production/monetization — private servers and paid access as options
- https://devforum.roblox.com/t/what-is-a-good-price-threshold-for-game-passes/3598052 — developer experience with first-purchase prices and low spender share
