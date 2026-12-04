# Shop Placement And Limited-Time Offers

> Put the shop where players already look, surface the right item at the right moment, and run limited-time offers, season passes and gifting honestly and safely.

## When to use
- Placing the shop button, a physical shop or contextual purchase points.
- Designing a rotating shop, a timed restock, a season pass or an event offer.
- Building gifting or a tip jar.

## Rules
1. Give the shop one fixed HUD button with an icon that matches the rest of the UI, in the same place on every screen. Why: Roblox's merchandising guide asks for an integrated shop that players can find, enter and leave quickly without disrupting play; see [[Mobile-First HUD Zones]].
2. Add a physical shop or stall in the hub where players naturally pass, as well as the button. Why: a place to browse in the lobby turns the shop into a destination, which Roblox's guide recommends.
3. Open the shop to the most relevant tab for the moment (storage tab when the backpack is full, boosts tab before a boss). Why: one tap from need to the right item is the core of contextual purchasing.
4. Show the item's effect, the price from the platform and, for bundles, the computed savings on every card. Why: a name and a price alone hide value; see [[Menus And Shop Screens]].
5. Put free and earnable items in the same shop as paid ones, clearly marked. Why: the shop then helps every player, and free players keep opening it.
6. Rotate part of the stock on a real, stated schedule and keep the rest permanent. Why: Roblox's guide says fresh and limited-time stock brings players back, while a stable core lets players save for a known goal.
7. Run limited-time offers only with a real end time from the server, shown as a countdown that does not reset. Why: Roblox's docs say urgency claims must be accurate, and a resetting timer is false urgency.
8. Keep limited-time windows long enough for a normal player to see the offer on a normal visit, as a rule of thumb at least 48 hours and ideally a weekend. Why: Roblox's docs say a discount offered only for a very short time to rush the decision is not fair.
9. When a timed shop restock can be skipped for Robux, keep the free timer short enough that waiting is a real option and show both choices side by side. Why: a skip is a time saver only if waiting is reasonable; a seed shop that restocks every few minutes keeps the paid skip optional.
10. Give a season pass a free track that is rewarding on its own and a premium track that contains every free reward plus extras, with all rewards previewed. Why: this is the structure Roblox's design guide recommends, and preview lets players set concrete goals.
11. Space season pass levels against average session length, show the XP needed per level and the time left in the season. Why: a pass that only hardcore players can finish feels like a trap to everyone else.
12. Implement gifting as a separate developer product per giftable item, with the recipient chosen and validated on the server before the prompt and recorded with the purchase. Why: Roblox has no built-in gifting for passes or products, and only server-side records stop gifts going to the wrong player.
13. When gifting a pass-equivalent, check the recipient's `GetPassOwnershipAsync().Owned` rather than `UserOwnsGamePassAsync`, and grant the gift as a saved flag that the perk check also reads. Why: the docs warn that a player in a free trial looks like an owner, and they should still be able to receive the gift.
14. Tell the recipient who sent the gift with an in-game toast, using only display names. Why: visible gifts are social proof and good feeling for both players.
15. For tip jars or donation booths, use `PromptRobuxTransferAsync` from the server for Roblox Plus senders, validate sender, recipient and amount (10 to 500 Robux per transfer), and grant any thank-you perk only after the transfer receipt is processed. Why: the game earns 10% of each transfer with no Roblox fee, and rewards before the receipt can be farmed.
16. Measure shop opens, item views and purchases per placement, and move or cut placements that are opened but never bought from. Why: the shop is your clearest signal of what players value, as Roblox's guide notes.

## Checklist
- [ ] The shop button sits in the same place on every screen and on phone.
- [ ] Contextual triggers open the shop at the relevant tab.
- [ ] Every limited offer has a real server end time and a countdown that never resets.
- [ ] Rotations and restocks follow a stated schedule.
- [ ] The season pass free track is worth playing on its own and all rewards are previewed.
- [ ] Gift recipients are validated on the server and gifts are recorded with the purchase.
- [ ] Transfer rewards are granted only after the receipt.

## Examples
- A farming game sells seeds from a stall that restocks on a short global timer; a Robux button restocks it now, next to a visible countdown, so most players simply wait.
- A tower defense game's shop has a permanent tab (units, passes), a weekly rotating tab (skins), and an event tab that disappears when the event ends on the date shown in the banner.
- Gift flow: the giver taps Gift, picks a player in the server, the server checks the target exists and does not own the item, stores `pendingGift = {targetId, itemId}` on the giver's session, then prompts the gift product; `ProcessReceipt` reads the pending gift, writes the item into the target's profile and toasts both players.

## Related
- [[Fair Offer Design]]
- [[Price Points And Pass Catalog]]
- [[Game Passes Versus Developer Products]]
- [[Menus And Shop Screens]]
- [[Live Events And Limited-Time Content]]

## Sources
- https://create.roblox.com/docs/production/game-design/monetization-foundations — integrated, contextual, inviting shop; rotation and limited-time items; season pass structure
- https://create.roblox.com/docs/production/monetization — accurate urgency, genuine and fair discounts
- https://create.roblox.com/docs/production/monetization/passes.md — gifting with GetPassOwnershipAsync during free trials, sell tradable items as products
- https://create.roblox.com/docs/production/monetization/robux-transfers — transfer limits, 10% game share, receipt handling
