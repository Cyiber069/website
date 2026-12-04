# Menus And Shop Screens

> Build menus that open instantly, serve one purpose per panel, close with one obvious tap, and never interrupt the core action.

## When to use
- Building a shop, upgrades, rebirth, settings or codes panel.
- Laying out shop item cards and Robux offers.
- Deciding when, if ever, a panel may open by itself.

## Rules
1. Allow only one main panel open at a time; opening one closes any other. Why: stacked panels on a phone hide each other's close buttons.
2. Put a large close button in the panel's top-right corner and also close on tap outside the panel. Why: players look there first, and a missed close tap is a sour first impression.
3. On gamepad, close the open panel with ButtonB, and on keyboard with a key you show on screen. Why: console and PC players should never need a pointer to escape a menu.
4. Dim the world behind a panel instead of replacing it, and keep part of the world visible. Why: the player keeps a sense of place and of danger.
5. Make panels that cover the thumbstick area modal and one-tap dismissible. Why: a player who cannot move and cannot close the panel quits.
6. Use tabs for categories and a scrolling grid for items: `ScrollingFrame` with `UIGridLayout` and `AutomaticCanvasSize`. Why: the same layout serves five items or five hundred.
7. Open and close panels with a short tween of about 0.15 to 0.3 seconds (rule of thumb). Why: motion shows where the panel came from, but long animations make a panel opened fifty times a session tedious.
8. Show on every shop card: icon, short name, effect as a number ("x2 Coins"), price with a currency icon, and a state (affordable, too expensive, owned). Why: the player decides without opening a detail view.
9. Grey out unaffordable items instead of hiding them, and show how much more is needed. Why: visible locked items are goals; see [[First Session Goal Ladder]].
10. Read prices from the same shared config the server charges from. Why: a displayed price that differs from the charged price is a bug and a trust problem; see [[Cost Curves And Tuning]].
11. Update owned and equipped state from server-replicated data, never from an optimistic local guess. Why: a card saying "owned" after the server refused becomes a support ticket.
12. Keep Robux-priced items visually separate from soft-currency items, with the Robux icon and a distinct colour. Why: mixing the two feels like a trick and erodes trust.
13. Use Roblox's own purchase prompts through `MarketplaceService`; never build a look-alike confirmation. Why: fake prompts are against the spirit of platform rules and confuse players; flows are in [[Game Passes Versus Developer Products]].
14. Show the odds of every paid random item on its card or one tap away, before purchase. Why: paid random items must disclose odds; see [[Paid Random Items Compliance]].
15. Never open a panel by itself during the first thirty seconds or in the middle of an action. Why: an unrequested panel reads as an advert, a requested one reads as a feature.
16. Open a panel automatically only when the player walks into its zone (a shop pad or NPC) or once after a milestone. Why: a physical shop pad makes the panel the player's choice.
17. Put the most-used action (Buy, Equip, Rebirth) as the biggest, brightest button in the panel's lower half. Why: thumbs reach the lower half easily and the eye goes to the brightest element.
18. Remember the last-opened tab and scroll position for the session. Why: players reopen the same tab repeatedly and resetting it adds taps every time.

## Checklist
- [ ] Only one main panel can be open at once.
- [ ] Every panel closes with the close button, a tap outside, ButtonB and a keyboard key.
- [ ] Shop cards show effect, price and state without extra taps.
- [ ] Prices come from the shared config; ownership comes from the server.
- [ ] Robux items are visually distinct from soft-currency items.
- [ ] Paid random items show odds before purchase.
- [ ] No panel opens by itself during the first thirty seconds.

## Examples

Shop card anatomy:

| Part | Content | Note |
| --- | --- | --- |
| Icon | Item art on a rarity-coloured backing | Square, aspect constraint |
| Name | "Golden Shovel" | One line |
| Effect | "x2 Dig Speed" | Number first |
| Price | Coin icon + "12.5K" | Abbreviated, from config |
| State | Buy / Need 3.2K more / Owned | Colour and text, not colour alone |

Panel manager that keeps one panel open:

```lua
--!strict
local PanelManager = {}
local current: GuiObject? = nil

function PanelManager.open(panel: GuiObject)
	if current and current ~= panel then
		current.Visible = false
	end
	current = panel
	panel.Visible = true
end

function PanelManager.close()
	if current then
		current.Visible = false
		current = nil
	end
end

return PanelManager
```

## Related
- [[Button Feel And UI Tweens]]
- [[Inventory Index And UI Performance]]
- [[Fair Offer Design]]
- [[Paid Random Items Compliance]]
- [[UI Accessibility And Controller Support]]

## Sources
- https://create.roblox.com/docs/ui/buttons — Activated as the cross-platform click event and button types.
- https://devforum.roblox.com/t/new-gamepad-ui-selection-apis/1791278 — selecting into popups and keeping gamepad focus inside dialogs.
