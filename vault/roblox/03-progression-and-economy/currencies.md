# Soft And Hard Currencies

> Use one soft currency earned freely through play for the core loop, and at most one hard currency that stays scarce, stable and never required to progress.

## When to use
- Deciding which currencies a new simulator, tycoon or collection game has.
- Adding a premium or event currency to a live game.
- Checking that a currency bought with Robux follows platform rules.

## Rules
1. Ship with one soft currency (Cash, Coins) that the core action pays out constantly. Why: every extra currency is another thing a new phone player must learn before the loop clicks.
2. Add at most one hard currency (Gems, Diamonds) and keep it out of the core upgrade path. Why: if progress needs a scarce currency, free players hit a paywall and quit.
3. Let the soft currency inflate by design and keep the hard currency's prices fixed over time. Why: soft prices lose meaning as income grows, so rare and paid items need a stable unit to hold value.
4. Write a table of every source (faucet) and every spend (sink) for each currency before building the shop. Why: an unlisted faucet is how economies break; see [[Faucets Sinks And Trading Inflation]].
5. Give free players a steady trickle of hard currency from milestones, quests and daily rewards. Why: they need to sample what it buys, and a game that feels paywalled loses its non-payers, who are most of its players.
6. Make soft currency able to buy everything that gates progress, even if slowly. Why: a progress gate that only Robux can open turns a fun loop into a demand for payment.
7. Spend hard currency on convenience, cosmetics, extra slots and optional boosts. Why: these feel good to buy without making non-payers feel behind.
8. Treat a temporary event currency as a third currency that expires: show its end date and convert or clear leftovers when the event ends. Why: event tokens that linger become clutter and a hidden inflation source.
9. Keep all balances in the server-side profile and send the client copies for display only. Why: a client-owned value can be edited by exploiters; see [[Server-Authoritative Remotes]].
10. Change a balance only through one server module with `add(player, currency, amount, reason)` and `spend(...)` functions that reject NaN, infinity and negative amounts. Why: one choke point makes logging, validation and analytics simple.
11. Log the reason string for every hard-currency change and every soft-currency change above a threshold. Why: when an exploit or bug appears, the log shows where currency came from.
12. Grant purchased hard currency through a developer product handled as in [[ProcessReceipt Idempotency]]. Why: Roblox retries receipts, and an idempotent handler prevents double grants and lost purchases.
13. If any currency can be bought with Robux, treat every random thing it can buy as a paid random item. Why: Roblox's paid random item rules explicitly cover items bought with Robux-purchased currency; see [[Paid Random Items Compliance]].
14. Show no more than two currencies on the HUD at once and put the rest in the shop or inventory. Why: phone screens have no room, and two numbers are all a player tracks; see [[Mobile-First HUD Zones]].
15. Name currencies with one short word and give each a distinct icon and colour. Why: players read the icon before the number, especially on small screens.

## Checklist
- [ ] The game has one soft currency and at most one hard currency (plus clearly time-limited event tokens).
- [ ] A written faucet and sink table exists for each currency.
- [ ] Everything that gates progress can be bought with soft currency.
- [ ] Free players have at least one repeatable way to earn hard currency.
- [ ] All balance changes go through one server module that rejects bad numbers and logs a reason.
- [ ] Robux purchases of currency go through an idempotent ProcessReceipt handler.
- [ ] Random items purchasable with Robux-bought currency show odds and respect PolicyService.
- [ ] The HUD shows no more than two currencies.

## Examples
| | Soft currency | Hard currency |
| --- | --- | --- |
| Source | Core action, constantly | Milestones, quests, events, Robux |
| Spent on | Core upgrades, zones, tools | Cosmetics, slots, convenience, optional boosts |
| Price trend | Rises with progress (inflates) | Fixed over time |
| Needed to progress | Yes | No |

```lua
--!strict
local Currency = {}

local function valid(n: number): boolean
	return n == n and math.abs(n) ~= math.huge and n >= 0
end

function Currency.add(profile: { [string]: number }, name: string, amount: number, reason: string): boolean
	if not valid(amount) then
		warn("Rejected currency add", name, amount, reason)
		return false
	end
	profile[name] = (profile[name] or 0) + amount
	return true
end

function Currency.spend(profile: { [string]: number }, name: string, amount: number, reason: string): boolean
	if not valid(amount) or (profile[name] or 0) < amount then
		return false
	end
	profile[name] -= amount
	return true
end

return Currency
```

## Related
- [[Faucets Sinks And Trading Inflation]]
- [[Big Numbers And Number Formatting]]
- [[Game Passes Versus Developer Products]]
- [[Paid Random Items Compliance]]
- [[Fair Offer Design]]

## Sources
- https://unity.com/resources/game-economy-design-guide — soft versus hard currency roles, faucets, sinks and converters.
- https://create.roblox.com/docs/production/monetization/paid-random-items — random items bought with Robux-purchased currency count as paid random items.
- https://create.roblox.com/docs/production/monetization/developer-products — granting consumables and ProcessReceipt return values.
- https://devforum.roblox.com/t/protect-your-remotes-utf8-nan-exploits/3444712 — NaN and infinity values bypassing currency checks.
