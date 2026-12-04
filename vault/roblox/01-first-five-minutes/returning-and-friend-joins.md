# Returning Players And Friend Joins

> Makes you handle the two non-new arrivals, a returning player and a player who joined through a friend, so each lands in the right place with a reason to stay.

## When to use
- Building the join flow and data load.
- Adding invite prompts, referral rewards or experience notifications.
- Checking that returning players skip onboarding.

## Rules
1. Branch the join flow on saved data: new profile gets onboarding, existing profile goes straight to their plot or last zone. Why: a returning player who replays the tutorial thinks their save is lost.
2. Open a returning session with a payoff: offline earnings, grown crops or a claimable daily reward, shown in one small panel. Why: games like Be a Lucky Block keep placed units earning cash while the player is offline, so returning starts with something to spend.
3. Cap offline earnings and show the cap. Why: uncapped idle income breaks the economy, and a visible cap gives a reason to come back sooner.
4. Show "what's new since you left" in one line after a returning player's first action, not before. Why: the player came back to play, not to read patch notes.
5. Re-teach only systems that changed since the player's last version, using a saved "seen version" value. Why: reworks confuse veterans as much as newcomers.
6. Never punish absence with lost progress, decaying plots or dead pets. Why: dread of returning to a loss makes players not return at all.
7. Read `Player:GetJoinData()` on the server at join and handle `LaunchData` when present. Why: invites and notifications can carry launch data that tells you where to put the player.
8. When a player joined a friend, spawn or teleport them near that friend. Why: playing with the friend is the reason they came, and being far away splits them up.
9. Retry reading join data for a few seconds before giving up. Why: Roblox's invite docs note launch data can take a few seconds to arrive and retry in a loop.
10. Validate launch data as untrusted input: decode with `pcall`, check types and bounds, and never grant currency from its contents. Why: launch data comes from a URL that anyone can edit.
11. Before prompting an invite, call `SocialService:CanSendGameInviteAsync` inside `pcall`, then `PromptGameInvite`. Why: whether a player can invite varies by platform and account, and the check is a network call that can fail.
12. Offer the invite prompt after a fun moment, such as a rare hatch or a finished challenge, never at join. Why: players share when they are excited, and an invite at join has nothing to share.
13. Keep `LaunchData` under 200 characters and encode multiple values as JSON. Why: that is the documented limit for invite launch data.
14. Reward both inviter and invitee with cosmetic or small boosts, granted by the server only after the friend actually joins. Why: rewards on prompt instead of join get farmed by spamming the prompt.
15. Offer experience notification opt-in with `ExperienceNotificationService:PromptOptIn()` after a meaningful goal, and never require it to progress. Why: only opted-in users aged 13+ receive them, the prompt shows at most once per 30 days, and Roblox forbids requiring it for gameplay.

## Checklist
- [ ] New and returning profiles take different join paths.
- [ ] Returning players get a capped, visible away reward.
- [ ] Nothing decays or is lost while offline.
- [ ] Join data is read on the server, retried, validated and never trusted for currency.
- [ ] Players who joined a friend appear near that friend.
- [ ] Invite prompts are checked with CanSendGameInviteAsync and shown after fun moments.
- [ ] Notification opt-in is optional and shown after a goal.

## Examples
Server join routing:

```lua
--!strict
local HttpService = game:GetService("HttpService")

type Launch = { follow: number? }

local function readLaunch(player: Player): Launch?
	for _ = 1, 10 do
		local raw = player:GetJoinData().LaunchData
		if typeof(raw) == "string" and #raw > 0 and #raw <= 200 then
			local ok, data = pcall(HttpService.JSONDecode, HttpService, raw)
			if ok and typeof(data) == "table" then
				local follow = data.follow
				return { follow = if typeof(follow) == "number" then follow else nil }
			end
			return nil
		end
		task.wait(1)
	end
	return nil
end
```

Notification moments that work: "Your Golden Carrot finished growing", "Your base income passed 1,000/s". Moments that do not: generic "Come back and play!" messages, which Roblox's guidance calls out as generic advertising.

## Related
- [[First Reward Inside Thirty Seconds]]
- [[Session Pacing And Stopping Points]]
- [[Social And Server Loops]]
- [[DataStore Save Patterns]]
- [[13 Retention and Social]]

## Sources
- https://create.roblox.com/docs/production/promotion/invite-prompts — ExperienceInviteOptions fields, 200-character LaunchData, retrying GetJoinData, CanSendGameInviteAsync check.
- https://create.roblox.com/docs/reference/engine/classes/SocialService — PromptGameInvite and CanSendGameInviteAsync.
- https://create.roblox.com/docs/reference/engine/classes/Player — GetJoinData fields and FollowUserId.
- https://create.roblox.com/docs/production/promotion/experience-notifications — 13+ opt-in, 30-day prompt limit, one per day, no gameplay requirement, prohibited dark patterns.
- https://allthings.how/be-a-lucky-block-how-the-core-loop-luck-and-rebirth-systems-work/ — offline income from placed units in Be a Lucky Block.
