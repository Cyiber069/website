# Age Checks Audiences And Chat Access

> Know which players can reach the game, chat, use voice or see links at each age tier, and build features that degrade cleanly for younger or unchecked players.

## When to use
- Choosing the target audience for a new game and planning the release path.
- Building any social, chat, voice, trading or link feature.
- Debugging "my friend can't chat" or "my game isn't showing for kids" reports.

## Rules
1. Plan for three account tiers: Roblox Kids (age 5-8), Roblox Select (9-15, and any self-declared 9+ account until age-checked) and Roblox (age-checked 16+). Why: the tier decides which ratings an account can play and whether chat is on.
2. Assume many players cannot chat: Kids accounts have chat off by default, self-declared Select accounts have chat off, and age-checked Select players get chat gradually with safeguards. Why: those are the documented chat defaults, so a game that needs chat to work breaks for much of a young audience.
3. Never make chat required to finish the core loop, a tutorial or a trade. Why: players without chat would be stuck, which reads as a broken game.
4. Gate chat-dependent UI with `TextChatService:CanUserChatAsync(userId)` and hide or replace the button when it returns false. Why: Roblox asks creators to check this and update the UI, and parental settings can block chat.
5. Use `TextChatService:CanUsersChatAsync` before pairing two players in a chat-based feature, and `GetChatGroupsAsync` when matching many players at once. Why: chat is limited to similar age groups, and pairwise checks scale as N squared while chat groups are built for matchmaking.
6. Do not store chat group IDs after the player leaves. Why: the API docs say they may change and should not be kept after the session.
7. Expect a newly released game to reach only age-checked 16+ players at first, even if it is perfectly kid-safe. Why: all-ages release needs creator verification, 2-step verification, a full Minimal to Moderate rating, a publishing fee or 2 months of Plus or Premium, and an evaluation.
8. Before a launch aimed at under-16s, complete the creator requirements: facial age estimation if under 18 or government ID if 18+, 2-step verification on, full questionnaire done. Why: the owner account, or the group owner for group games, must meet these before the evaluation starts.
9. Budget for the evaluation: the game must reach 100 unique plays from highly engaged age-checked players within 60 days before it becomes eligible for Kids and Select. Why: that benchmark is the documented threshold, tracked under Publish Settings, Manage Audience.
10. Use the 1,000 Robux refundable publishing fee or an active 2+ month Plus or Premium subscription to unlock all-ages publishing, and only consider the 50,000 Robux expedited review fee for a fixed-date launch. Why: those are the documented options; read the publishing page for current refund conditions before paying.
11. Remember voice chat is only for eligible 13+ age-verified users in supported countries, and is on by default for new games with a maximum of 100 players. Why: never design a core mechanic that needs voice, and decide deliberately whether to keep it on.
12. Do not put social media links or "follow us" handles inside the game; use up to three Social Links on the game page. Why: links are only visible to age-checked 16+ users and only permitted on the details page.
13. Use `Player:IsVerified()` to gate high-stakes features such as trading or ranked queues, not to gate content by age. Why: it reports identity verification to deter alt accounts and cheaters; it is not an age signal.
14. Use `PolicyService:GetPolicyInfoForPlayerAsync` for per-player policy checks (paid random items, trading, ads, content sharing, subscriptions) and fail closed when it errors. Why: it is built on geolocation, age group and platform, and Roblox requires it for those features.
15. Invite at most 10 early testers of similar age to preview a game before release. Why: that is the documented preview limit, and under-16 testers cannot preview above the rating their parent allows.
16. Do not tell players to "verify your age" to unlock in-game rewards. Why: age checks are a platform safety feature, and tying game rewards to them pressures kids to share biometric or ID data.

## Checklist
- [ ] The core loop, tutorial and trading work with chat disabled.
- [ ] Chat UI checks `CanUserChatAsync` and hides when false.
- [ ] Chat-based pairing uses `CanUsersChatAsync` or chat groups.
- [ ] No social handles or links inside the game.
- [ ] Owner account meets age check, verification and 2FA requirements for the intended audience.
- [ ] Release plan accounts for the 16+ trial phase.
- [ ] PolicyService checks fail closed.

## Examples
```lua
--!strict
local TextChatService = game:GetService("TextChatService")

-- Server: decide whether to show the "team chat" button to this player.
local function canShowChatUi(player: Player): boolean
	local ok, allowed = pcall(TextChatService.CanUserChatAsync, TextChatService, player.UserId)
	return ok and allowed == true -- fail closed on errors
end
```

| Tier | Ratings it can play | Chat by default |
| --- | --- | --- |
| Roblox Kids (5-8) | Minimal, Mild | Off; parent can enable after age check |
| Roblox Select (9-15) | Minimal, Mild, Moderate | Off until age-checked, then introduced gradually |
| Roblox (age-checked 16+) | All except Restricted | On where available |
| Age-verified 18+ | Includes Restricted | On where available |

## Related
- [[Content Ratings And The Questionnaire]]
- [[Text Filtering And Chat Rules]]
- [[Paid Random Items Compliance]]
- [[Trading Systems]]
- [[Soft Launch And Store Page]]

## Sources
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/publishing/kids-and-select.md — account tiers, chat defaults, publishing requirements, 100 plays in 60 days, expedited review
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/publishing/publish-games-and-places.md — release requirements, 1,000 Robux fee, 50,000 Robux expedited fee, 10 early testers
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/reference/engine/classes/TextChatService.yaml — CanUserChatAsync, CanUsersChatAsync, GetChatGroupsAsync
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/chat/voice-chat.md — voice eligibility and default
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/promotion/social-media-links.md — 16+ visibility, up to three links, game page only
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/publishing/account-verification.md — IsVerified and VerifiedLevel
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/reference/engine/classes/PolicyService.yaml — policy fields
- https://about.roblox.com/age-estimation — what age checks unlock and similar-age chat
