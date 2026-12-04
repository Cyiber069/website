# Group Rewards And Social Prompts

> Grow the game's community group and favorites with honest asks and verified group perks, without bribing votes or blocking play.

## When to use
- Adding a "join our group" reward, a group-only chest or group chat tags.
- Asking players to like or favorite the game.
- Running promo codes through the group or social channels.

## Rules
1. Offer a modest, permanent perk for joining the game's community group (for example +10% coins, a chat tag or a group chest). Why: community developers treat group promotion as the accepted way to grow an audience, and every member can later see update posts and events.
2. Prompt the join with `GroupService:PromptJoinAsync(groupId)` from a LocalScript after a deliberate tap, wrapped in `pcall`. Why: it shows the platform join dialog in-game, so the player does not have to leave to the website.
3. Treat the `Joined`, `AlreadyMember` and `JoinRequestPending` results as client hints only, and verify membership on the server with `GroupService:GetRolesInGroupAsync(userId, groupId)` before granting. Why: anything the client reports can be faked.
4. Re-check group membership on each join and remove the perk if the player has left. Why: a perk that survives leaving the group invites join-claim-leave farming.
5. Never require group membership to play any core content. Why: a group gate is a paywall-shaped barrier and makes the first session worse for everyone who declines.
6. Do not give rewards in exchange for liking (thumbs up) the game, and never claim that liking unlocks something. Why: community reading of the rules treats rewards in exchange for a thumbs up as not allowed, and games cannot even detect a like, so the claim would be false.
7. Ask for likes and favorites as a plain, optional request at a happy moment (after a win, a rare hatch or a rebirth), not in the first minutes. Why: players who just had a good moment are the ones most likely to rate the game well.
8. Do not build an in-game "favorite this game" button with `AvatarEditorService:PromptSetFavorite`. Why: it only accepts avatar assets and bundles, not experiences, so the player has to favorite from the game page.
9. Show the ask at most once per session and stop after the player dismisses it a few times. Why: repeated asks become nagging and cost goodwill.
10. Run promo codes as a server-side table with case-insensitive matching, an expiry date and a one-claim-per-account record in saved data. Why: codes posted in the group and on social channels bring lapsed players back, and server checks stop repeat claims.
11. Rate-limit code attempts per player. Why: unlimited attempts let exploiters brute-force unreleased codes; see [[Rate Limiting Client Requests]].
12. Post codes with each update and event so the group becomes the place players look for news. Why: a reason to check the group feeds the update announcements and events that bring players back.
13. Use group roles for in-game status tags (Developer, Tester, Contributor) read on the server. Why: visible staff and contributor tags build trust and community, and roles cannot be faked by the client.
14. Never ask players for off-platform actions such as following social media accounts as a condition for in-game rewards that someone paid for. Why: Roblox's subscription rules forbid extra tasks before paid benefits, and off-platform asks are risky with a young audience.

## Checklist
- [ ] Group perks are granted only after a server membership check.
- [ ] Leaving the group removes the perk on the next join.
- [ ] No content is gated behind group membership.
- [ ] No reward is offered or implied for likes.
- [ ] The like and favorite ask appears after a happy moment, at most once per session.
- [ ] Codes are server-checked, expire and can be claimed once per account.
- [ ] Code attempts are rate-limited.

## Examples
```lua
--!strict
local GroupService = game:GetService("GroupService")
local GROUP_ID = 0 -- the game's community group

local function isGroupMember(player: Player): boolean
	local ok, result = pcall(GroupService.GetRolesInGroupAsync, GroupService, player.UserId, GROUP_ID)
	return ok and result ~= nil and result.IsMember == true
end
```

- Good ask, after a first rebirth: "Enjoying the game? A like and a favorite help us keep updating it!" with a close button.
- Bad ask, at spawn: "Like the game to unlock 2x coins!" (bribes a vote, makes a false claim, and blocks the first view).

## Related
- [[Friend Invites And Referrals]]
- [[Live Events And Limited-Time Content]]
- [[Experience Notifications And Returning Players]]
- [[Rate Limiting Client Requests]]
- [[Fair Offer Design]]

## Sources
- https://create.roblox.com/docs/reference/engine/classes/GroupService — PromptJoinAsync, result values, GetRolesInGroupAsync
- https://create.roblox.com/docs/reference/engine/classes/AvatarEditorService — PromptSetFavorite parameters
- https://create.roblox.com/docs/reference/engine/enums/AvatarItemType — only Asset and Bundle item types
- https://devforum.roblox.com/t/is-rewarding-players-for-liking-favoriting-a-game-allowed/2926286 — community view on like rewards and group perks
- https://create.roblox.com/docs/production/monetization/subscriptions — no extra tasks such as social posts before paid benefits
