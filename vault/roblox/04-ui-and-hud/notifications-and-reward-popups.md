# Notifications And Reward Popups

> Tell players about gains, unlocks and events in a way that feels rewarding without burying the screen in spam.

## When to use
- Showing currency gains, item drops, level-ups and quest completions.
- Building a toast or notification queue.
- Designing currency counters and "+N" pop effects.

## Rules
1. Sort every message into one of three tiers before building it: ambient (floating "+5"), toast (corner message), and spotlight (centre celebration). Why: tiers decide size, position and how often a message may interrupt.
2. Show routine gains as small floating numbers near the counter or the source, never as toasts. Why: hundreds of toasts per minute make players ignore all of them.
3. Merge repeated gains of the same kind inside a short window into one growing number ("+120 Coins" ticking up) instead of stacking copies. Why: merging keeps the feedback without the clutter.
4. Show at most about three toasts at once and queue the rest (rule of thumb). Why: a column of messages covers the play area on a phone.
5. Give each toast a lifetime of about 2 to 4 seconds and let players tap to dismiss it early (rule of thumb). Why: long enough to read, short enough not to linger.
6. Reserve spotlight popups for real milestones: first rare drop, rebirth, new zone, completing an index page. Why: if every event is a celebration, none feels special.
7. Never let a spotlight popup take input focus or block movement for more than a moment, and never during combat or an obby jump. Why: a popup that interrupts the core action costs more joy than it adds.
8. Put a currency counter for each currency the player has at top centre, as an icon plus abbreviated number inside a pill. Why: players check wealth constantly, and the icon distinguishes currencies faster than text.
9. Abbreviate large numbers consistently (1.2K, 3.4M, 5.6B, then T and beyond) with one shared formatter used by the HUD, shop and server messages. Why: a number shown two ways in two places looks like a bug.
10. Show the rate as well as the total for idle and per-second games ("+1.2K/s"). Why: in games like Steal a Brainrot the income rate is the real progress meter.
11. Animate counter changes by rolling the number and bumping the counter's scale, and fly an icon from the source to the counter for notable gains. Why: the motion links the cause to the reward.
12. Drive counters only from server-replicated values such as leaderstats or attributes, never from a local estimate. Why: the client must display, not decide; see [[Server-Authoritative Remotes]].
13. Colour drop and unlock messages by rarity, and include the item name and rarity word, not colour alone. Why: colour-blind players and small screens need the word too.
14. Announce server-wide messages (a player hatched a 1-in-a-million pet) in chat or a thin banner, rate-limited per player. Why: rare-drop announcements create social proof, but unthrottled they spam everyone; see [[13 Retention and Social]].
15. Use a custom toast system rather than the core `SendNotification` for gameplay messages. Why: core notifications look out of place, cannot match your style, and stack in the platform's corner.
16. Never use a popup to push a Robux offer at a player who did not ask, and never more than once per session for a time-limited offer. Why: pop-up selling feels predatory and makes players close everything without reading.
17. Log which popups players close instantly. Why: a popup that is always dismissed in under a second is noise and should be cut or demoted a tier.

## Checklist
- [ ] Every message is assigned to ambient, toast or spotlight.
- [ ] Repeated gains merge; no more than about three toasts show at once.
- [ ] Spotlights never block movement during the core action.
- [ ] One shared number formatter is used everywhere.
- [ ] Counters read server-replicated values.
- [ ] Rarity messages include the rarity word, not just colour.
- [ ] Server-wide announcements are rate-limited.

## Examples

Shared number formatter with a self-check:

```lua
--!strict
local SUFFIXES = { "", "K", "M", "B", "T", "Qd", "Qn", "Sx", "Sp", "Oc", "No", "Dc" }

local function abbreviate(n: number): string
	if n < 1000 then
		return tostring(math.floor(n))
	end
	local tier = math.min(math.floor(math.log10(n) / 3), #SUFFIXES - 1)
	local scaled = n / 10 ^ (tier * 3)
	local text = string.format("%.1f", math.floor(scaled * 10) / 10):gsub("%.0$", "")
	return text .. SUFFIXES[tier + 1]
end

assert(abbreviate(999) == "999")
assert(abbreviate(1500) == "1.5K")
assert(abbreviate(2_000_000) == "2M")

return abbreviate
```

Message tiers:

| Tier | Example | Where | Max frequency |
| --- | --- | --- | --- |
| Ambient | "+15 Coins" | Near source or counter | Unlimited, merged |
| Toast | "Quest complete: Dig 50 holes" | Side of screen | Queue, about 3 visible |
| Spotlight | "LEGENDARY! Golden Dragon" | Centre, brief | A few per session |

## Related
- [[Feedback And Juice]]
- [[Button Feel And UI Tweens]]
- [[Soft And Hard Currencies]]
- [[Fair Offer Design]]
- [[10 Rarity and RNG]]

## Sources
- https://create.roblox.com/docs/production/publishing/accessibility — do not rely on colour alone; pair colour with symbols or text.
- https://create.roblox.com/docs/ui/animation — tweening and sequencing UI elements for counters and pops.
- https://devforum.roblox.com/t/ui-design-guide/2975811 — showing progress directly in the UI.
