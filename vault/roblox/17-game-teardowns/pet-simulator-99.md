# Pet Simulator 99 Teardown

> Learn how BIG Games runs a long-lived pet collection game with weekly updates, transfers between sequels and heavy event monetization, and which parts are safe for a small studio to copy.

## When to use
- Building a pet, egg-hatching or collection simulator.
- Planning game passes, luck boosts, limited pets or a trading economy.
- Launching a sequel or follow-up to an existing game.

## Rules
1. Make the first minute about tapping objects that your pets attack for coins. Why: the pet simulator loop of breaking things, collecting currency and buying eggs needs no text and shows pets as the hero from the first second.
2. Use currency to open new zones with harder objects and better eggs. Why: each gate is a clear short goal, and the next zone's egg is the reason to keep grinding.
3. Launch with a manageable pet count and grow it weekly. Why: the game was named for about 99 launch pets and passed 2,000 collectible pets through updates.
4. Ship on the same weekday and hour every week and tell players when. Why: BIG Games updates the game every Saturday at 5 PM GMT, so players plan to be online.
5. Run back-to-back limited events (rule of thumb from coverage: about every two weeks) with event pets that are retired afterwards. Why: retired pets create collectors and urgency, and an analytics site counted about nine themed events in 2025.
6. Sell luck and speed as game passes with clear effects, and list exact multipliers. Why: passes such as hatch luck and huge-pet odds boosts are the core product line, and clear effects reduce refund complaints.
7. Show the odds of every paid egg before purchase, and make sure every result has value. Why: exclusive eggs bought with Robux are paid random items, which Roblox rules require to disclose odds.
8. Add rare "huge" tiers above the normal rarity ladder and make them visible to others. Why: a top tier that most players never hatch drives trading, status and endless hatching.
9. Build trading into a public plaza with a timed auction or booth system. Why: an in-game trade hub keeps value inside the game and gives collectors a social space.
10. Do not change a pet's supply or power without warning when players trade it. Why: after one update, some non-event pets reportedly lost about 40% of their trade value overnight, which angers your most invested players.
11. Plan for real-money trading on outside sites from day one. Why: coverage reports third-party real-money sales of pets despite Roblox's terms, so log trades and police bots.
12. Let players carry progress into a sequel with limits. Why: the Pet Box let players move pets, huges and eggs from Pet Simulator X, with a weekly limit and a six-month window, which brought the old audience along.
13. Build a creator program early. Why: BIG Games runs a program with over 100 creators and early access, which keeps videos coming each week.
14. Keep merchandise linked to the game with redeemable codes only if you can support it. Why: the studio's toy line includes in-game codes, a channel only large games can run.
15. Avoid hype tactics that your community will read as a cash grab. Why: the studio's 2021 NFT sale and a 2023 copyright takedown campaign both drew strong backlash.
16. Keep the free path playable even if paying is faster. Why: critics call the free tier nearly impossible for competitive play, which is the kind of reputation that limits growth with parents and younger players.
17. Check `PolicyService:GetPolicyInfoForPlayerAsync()` for `ArePaidRandomItemsRestricted` and `IsPaidItemTradingAllowed`, and give restricted players a non-random path and no trading of paid outcomes. Why: Roblox requires an alternative for those players, and paid luck passes also count as probability modifiers that must be explained in numbers before purchase.

## Checklist
- [ ] A new player hatches the first pet within two minutes.
- [ ] Every paid egg shows its odds before purchase.
- [ ] Game pass effects are stated as exact numbers.
- [ ] The weekly update day and time are fixed and public.
- [ ] Limited pets are labeled with their end date.
- [ ] Trades are logged on the server.
- [ ] Balance changes to tradeable pets are announced in advance.
- [ ] A non-paying player can reach every zone.

## Examples
- First five minutes: spawn in the first zone, click coins and chests, watch pets break them, buy the first egg, equip the new pet, save up for the next zone gate.
- Core loop: break, collect, hatch, equip. Meta loop: huge and event pets, enchants, trading, clan and league events.

| Product | Reported price | Kind |
|---|---|---|
| Lucky hatch pass | 275 Robux | Game pass |
| Ultra lucky pass | 800 Robux | Game pass |
| Magic eggs pass | 1,200 Robux | Game pass |
| Huge hunter pass | 3,250 Robux | Game pass |
| Exclusive egg | about 400 Robux (estimate) | Paid random item, odds required |

## Related
- [[Pets And Followers]]
- [[Eggs Hatching And Lucky Blocks]]
- [[Paid Random Items Compliance]]
- [[Trading Systems]]
- [[Simulator Genre Playbook]]
- [[Update Cadence]]

## Sources
- https://videogameschronicle.com/guide/pet-simulator-99-release-date-and-everything-we-know-so-far — December 1 launch, about 99 pets, Pet Box transfer limits and window.
- https://rowatcher.com/news/pet-simulator-99-inside-roblox-s-most-aggressive-monetization-machine — game pass prices, exclusive eggs, event cadence, retired pets, trading plaza, update count, value drop (analytics site, prices and values are estimates).
- https://rowatcher.com/news/inside-big-games-how-pet-simulator-became-a-100m-roblox-empire — studio history, Saturday 5 PM GMT updates, creator program, toys, NFT and takedown backlash, free-tier criticism (analytics site, revenue figures are estimates).
- https://create.roblox.com/docs/production/monetization/paid-random-items — paid eggs and luck boosts count as paid random items; odds before purchase; PolicyService restriction and trading checks.
