# Friend Invites And Referrals

> Make playing with friends the best way to play, and reward both sides of an invite through Roblox's referral system without letting alts farm it.

## When to use
- Adding an invite button, referral rewards or a friend bonus.
- Designing co-op content or party teleports.
- Planning growth through share links.

## Rules
1. Make the game better with friends before you ask anyone to invite: shared goals, co-op bosses, trading, or a bonus for playing together. Why: players invite friends to things that are more fun together, and Roblox's own retention guide names social mechanics as the main lever for D30.
2. Give a capped friend bonus, as a rule of thumb +10% earnings per friend in the server up to +30% or so, shown on the HUD. Why: it rewards the social behaviour you want, every session, and the cap keeps solo play viable.
3. Open invites with `SocialService:PromptGameInvite(player, options)` from the client after checking `SocialService:CanSendGameInviteAsync(player)` in `pcall`. Why: the check avoids showing an invite button that cannot work for this player.
4. Fill `ExperienceInviteOptions` with a `PromptMessage` that explains the payoff and `LaunchData` that drops the friend into the right place, such as the inviter's server or a co-op lobby. Why: an invite that lands the friend next to the inviter turns into a shared session instead of a lost new player.
5. Read `Player:GetJoinData().ReferredByPlayerId` on the server in `Players.PlayerAdded`, ignoring nil and 0, to detect a referral. Why: Roblox fills it for all invitation types, so one code path handles every invite source.
6. Reward both the inviter and the new player, and make the newcomer's reward help their first session (a starter pet, a boost). Why: Roblox's referral guidance rewards both sides, and a helped newcomer is likelier to stay.
7. Grant each invitee's referral reward once ever, stored in saved data. Why: without a one-time flag, the same alt can be "invited" over and over.
8. Pay the inviter's reward only after the invitee has actually played, as a rule of thumb about 10 minutes or a first milestone, and cap rewards per inviter. Why: delayed and capped rewards make alt-account farming expensive, and Roblox recommends one-time rewards, cooldowns and limits.
9. Configure a referral reward banner in Creator Hub under Engagement, Referral Rewards, so the invite modal shows what both players get. Why: the banner sits at the top of the invite dialog where the decision is made, and only one can be live at a time.
10. Watch for unusual referral spikes and be ready to cancel rewards. Why: Roblox's referral docs list monitoring and corrective action as part of running the system.
11. Encourage players to share the game's share link from inside the game at a proud moment (new record, rare pet). Why: under Creator Rewards, new and returning users who join through your share link and play 10 minutes can earn you Audience Expansion Rewards.
12. Keep friends together on teleports between places by teleporting the party as one group into a reserved server. Why: splitting friends across servers ends the shared session and often the play session too.
13. Show where friends are (which world, which server) and give a one-tap "join friend" button where the game has several places or modes. Why: finding friends quickly is the easiest win for social retention.
14. Do not spam invite prompts or open them without a tap. Why: unrequested social prompts are as unwelcome as unrequested purchase prompts and get the game muted.
15. Keep anything players type for invites or parties passed through Roblox text filtering. Why: all user text shown to others must be filtered under Roblox rules.

## Checklist
- [ ] The game has at least one reason that playing with friends is better.
- [ ] The invite button appears only when `CanSendGameInviteAsync` allows it.
- [ ] Invites carry launch data that lands the friend near the inviter.
- [ ] Referral rewards are once per invitee, delayed until real play, and capped per inviter.
- [ ] Both inviter and invitee are rewarded.
- [ ] Parties stay together on teleports.

## Examples
```lua
--!strict
local Players = game:GetService("Players")
local Referrals = require(script.Parent.Referrals) -- your saved-data referral module

Players.PlayerAdded:Connect(function(player: Player)
	local joinData = player:GetJoinData()
	local referrerId = joinData.ReferredByPlayerId
	if referrerId and referrerId ~= 0 and referrerId ~= player.UserId then
		-- store as pending; pay the inviter only after the newcomer plays 10 minutes
		Referrals.markPending(player, referrerId)
	end
end)
```

- A co-op simulator gives each player +10% coins per friend in the server, capped at three friends, and shows "Friends bonus +20%" under the coin counter.
- A tower defense game's invite message reads "Help me beat wave 30!" and its launch data puts the friend in the inviter's lobby.

## Related
- [[Group Rewards And Social Prompts]]
- [[Leaderboards Clans And Social Status]]
- [[Trading Systems]]
- [[Creator Rewards Subscriptions And Ads]]
- [[First Session Goal Ladder]]

## Sources
- https://create.roblox.com/docs/production/promotion/referral-system — ReferredByPlayerId, rewarding both sides, banners, anti-abuse advice, eligibility
- https://create.roblox.com/docs/reference/engine/classes/SocialService — PromptGameInvite, CanSendGameInviteAsync, GameInvitePromptClosed
- https://create.roblox.com/docs/reference/engine/classes/ExperienceInviteOptions — PromptMessage, InviteUser, LaunchData, InviteMessageId
- https://create.roblox.com/docs/creator-rewards — Audience Expansion Rewards via share links
- https://create.roblox.com/docs/production/analytics/retention — social mechanics as D30 levers
