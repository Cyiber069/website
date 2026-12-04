# Fair Offer Design

> Sell things that speed up or decorate a game that is already fun for free, show offers when the player wants them, and never use pressure, confusion or fake urgency on a young audience.

## When to use
- Choosing what a game sells and what stays free.
- Writing offer text, discounts, pop-ups or sale timers.
- Reviewing any monetization feature for ethics and policy before launch.

## Rules
1. Make the free game complete and fun before adding any paid item. Why: free players are most of every server, and paying players want a full server to play in.
2. Sell accelerators, conveniences and cosmetics, not the right to play. Why: time savers and self-expression feel like a fair trade, while energy gates and paywalled core content drive players away.
3. Give every item a clear purpose and describe what it does and how it compares to other options, not only a name and a price. Why: Roblox's monetization guidance calls this contextual merchandising, and buyers who understand value regret less.
4. State exactly what each purchase gives in numbers and duration ("2x coins, permanent", "+50% luck for 30 minutes"). Why: vague promises read as tricks and cause refund requests.
5. Do not sell power in competitive modes that free players cannot earn at all. Why: losing to a wallet feels unfair and makes free players quit, which empties the matches buyers wanted.
6. Do not slow the free curve to a crawl to sell the cure. Why: players recognise a manufactured problem and the lost trust does not come back; tune curves with [[Cost Curves And Tuning]].
7. Show a passive shop button from the start, but hold pop-up offers until the player has had fun and reached a first meaningful milestone. Why: an offer before any enjoyment reads as a toll booth.
8. Show contextual offers at the moment of need: storage upgrade when storage is full, a boost right after a long goal is revealed. Why: an offer that answers a need the player just felt reads as help, not pressure.
9. Never fire a purchase prompt automatically on join, on death or after a loss, and cap unrequested offer pop-ups, as a rule of thumb, at one per session. Why: unrequested prompts feel predatory and teach players to dismiss everything.
10. Make every discount genuine: compare against a price the item really sold at, and never keep an item permanently "on sale". Why: Roblox's monetization docs say a permanent sale is not a genuine discount.
11. Never run fake countdowns, a "deal of the day" that appears every login and never ends, or very short windows designed to rush the decision. Why: Roblox's docs name these as false urgency, and they are harmful to children.
12. Write offer copy without shame, social exclusion or pressure ("everyone has this", "don't be a noob", "your friends bought it"). Why: many buyers are children, and manipulative language breaks policy and angers parents.
13. Never ask players to buy anything outside Roblox, and never promise Robux or real-world rewards you do not control. Why: directing purchases off-platform breaks Roblox rules, and false promises are deceptive.
14. Give subscribers and Roblox Plus members perks that free players can still match through play, never an exclusive advantage. Why: Roblox's own guidance for membership benefits says not to create gameplay advantages others cannot match.
15. Apply the parent test to every offer: if a parent watching over the child's shoulder would feel the game was manipulating them, cut or soften it. Why: parents control the money and the account, and their trust protects the game's long-term revenue.
16. Follow [[Paid Random Items Compliance]] for anything chance-based. Why: random paid rewards carry extra disclosure and regional rules.
17. Measure retention after adding or changing an offer, and remove the offer if D1 or D7 drops. Why: retention funds every later sale, and an offer that costs retention loses money over time; see [[Retention Benchmarks For D1 D7 And D30]].

## Checklist
- [ ] A free player can reach every core feature.
- [ ] Every offer states its effect, duration and price before the platform prompt.
- [ ] No pop-up offer appears before the first meaningful milestone.
- [ ] No automatic prompt fires on join, death or loss.
- [ ] Every discount compares against a real former price and ends when stated.
- [ ] No offer text uses shame, exclusion or false urgency.
- [ ] No paid perk is unmatched by free play in competitive modes.
- [ ] Purchase events are logged for conversion and retention checks.

## Examples
| Offer text | Verdict | Fix |
| --- | --- | --- |
| "Only 2 minutes left!!" (resets every login) | False urgency | Remove the timer or make the window real and stated |
| "Super Boost, best value!" | Vague | "2x coins for 30 minutes, 49 Robux" |
| "Everyone in your server has VIP" | Social pressure | "VIP: gold chat tag, VIP lounge, +10% coins" |
| "Backpack full! Upgrade to 500 slots for 99 Robux, or sell at the shop" | Fair contextual offer | Keep; it also names the free option |

- A tycoon shows the "Auto Collect" pass only after the player has collected cash by hand ten times, so the value is obvious.
- A battlegrounds game sells emotes and finisher effects, never damage, so ranked play stays fair.

## Related
- [[Price Points And Pass Catalog]]
- [[Shop Placement And Limited-Time Offers]]
- [[Paid Random Items Compliance]]
- [[Menus And Shop Screens]]
- [[Retention Principles For Roblox Games]]

## Sources
- https://create.roblox.com/docs/production/monetization — genuine and fair discounts, false urgency example, chance-based transparency
- https://create.roblox.com/docs/production/game-design/monetization-foundations — clear item purpose, contextual shop, examples from Doors and Tower Defense Simulator
- https://create.roblox.com/docs/production/monetization/premium-payouts — no unmatched gameplay advantage for members, no paywall, honest benefit descriptions
- https://create.roblox.com/docs/production/monetization/subscriptions — no directing users to buy on other platforms, no extra tasks before granting paid benefits
- https://devforum.roblox.com/t/monetization-foundations-playbook/2569495 — community discussion on clear wording for discounts and probabilities
