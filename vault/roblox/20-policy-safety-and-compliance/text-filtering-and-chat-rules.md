# Text Filtering And Chat Rules

> Filter every piece of player-written text on the server, keep all conversation inside TextChatService, and rate-limit editable text so the game never gets text-limited or taken down.

## When to use
- Adding pet names, plot or base names, signs, clan names, trade notes, bulletin boards or any TextBox other players can see.
- Building team chat, radios, phones, whispers or admin commands.
- A "temporary text limit" banner or email has appeared for the game.

## Rules
1. Send all player-to-player conversation through `TextChatService`, including team chat, whispers, radios, phones and admin chat. Why: Roblox defines chat as any back-and-forth in under 60 seconds and may take a game down if players can converse outside TextChatService.
2. Mark every direct, private channel with `TextChannel:SetDirectChatRequester()`. Why: that is how TextChatService applies the right privacy settings to one-to-one chat.
3. Filter every string a player typed before any other player sees it, using `TextService:FilterStringAsync(text, authorUserId)` on the server. Why: you are responsible for any displayed text you do not control, and games found without filtering are removed until it is added.
4. Call `GetNonChatStringForBroadcastAsync()` for text many players can see (signs, pet names over heads, plot names) and `GetNonChatStringForUserAsync(viewerId)` only when the text is shown to one specific viewer. Why: these are the two documented outputs for non-chat text.
5. Never use `GetChatForUserAsync`; it is deprecated and returns an empty string. Why: chat filtering now belongs to TextChatService.
6. Filter once, after the player submits, never per keystroke. Why: Roblox warns against real-time filtering, and the method yields on a web call each time.
7. If filtering errors, show nothing: do not display or save the raw text as a fallback. Why: the API docs say not to display text when the call fails, and it already retries internally, so do not add your own retry loop.
8. Filter while the author is in the server. Why: `FilterStringAsync` currently throws if the author's UserId is not online on the current server.
9. Treat text loaded from a DataStore as unfiltered and filter it again when it is displayed. Why: the docs list stored text such as pet names as a filtering case, and the filter changes over time.
10. Rate-limit every player-editable text surface that others can see to one submission per player every 60 seconds, enforced on the server. Why: that rate stops it being used as chat, and Roblox requires it for signs, boards, names and comments.
11. Do not add replies to comment or bulletin-board features. Why: replies are a conversation and must go through TextChatService.
12. Validate on the server before filtering: reject non-strings, empty strings and anything over your length cap. Why: clients can send anything, and a cap keeps signs readable; rule of thumb is 20-30 characters for names and about 100 for signs.
13. Filter generated text too: random name generators, combined word lists, and anything fetched from an external web server. Why: random combinations can form bad words and external content is outside your control.
14. Do not filter static text you wrote yourself (menus, timers, announcements). Why: developer-set text that players cannot edit or reply to does not need filtering.
15. Keep admin tools one-way: announcements are fine, but admin commands that let admins or players reply to each other count as chat. Why: Roblox may moderate a game whose developer-set text is used for conversation.
16. Use Quick Words (Creator Hub, Configure, Chat, Quick Words) for any preset phrase system, with up to four custom categories of 3-12 English phrases each. Why: Roblox says preset phrases must go through Quick Words by May 2027, and phrases are reviewed before going live.
17. If the game gets a temporary text limit, audit every surface that shows player text, add the 60-second server cooldown or remove the feature, then publish a new version of the root place. Why: the limit lasts at least 24 hours and lifts within 24 hours of a new root-place publish, not through support tickets.
18. Do not appeal a text limit through support. Why: Roblox's FAQ says support repeats the same instructions; publishing the fix is what lifts it.
19. Search the codebase for `FilterStringAsync`, `FilterStringForBroadcast` and `FilterStringForPlayerAsync` when auditing. Why: those calls mark every place player text enters the game.
20. Remember the limit applies to the whole game, not one feature. Why: Roblox enforces at the game level, so one abused sign throttles every text feature.

## Checklist
- [ ] Every player-visible custom text is filtered on the server before display.
- [ ] Filter failures show nothing.
- [ ] Every editable text surface has a 60-second server-side cooldown.
- [ ] No reply or conversation feature outside TextChatService.
- [ ] Direct channels call `SetDirectChatRequester`.
- [ ] Stored names are re-filtered on display.
- [ ] Random name generators are filtered.

## Examples
Pet rename handler with type check, length cap, 60-second cooldown and fail-closed filtering:

```lua
--!strict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")

local COOLDOWN = 60
local MAX_LEN = 24 -- rule of thumb for names
local renamePet = ReplicatedStorage:WaitForChild("RenamePet") :: RemoteEvent
local lastSubmit: { [Player]: number } = {}

local function filterForAll(text: string, author: Player): string?
	local ok, result = pcall(TextService.FilterStringAsync, TextService, text, author.UserId)
	if not ok then
		return nil
	end
	local ok2, filtered = pcall(function()
		return (result :: TextFilterResult):GetNonChatStringForBroadcastAsync()
	end)
	return if ok2 then filtered else nil
end

renamePet.OnServerEvent:Connect(function(player: Player, petId: unknown, text: unknown)
	if typeof(text) ~= "string" or typeof(petId) ~= "string" then return end
	if #text == 0 or #text > MAX_LEN then return end
	local now = os.clock()
	local last = lastSubmit[player]
	if last and now - last < COOLDOWN then return end
	lastSubmit[player] = now
	local safe = filterForAll(text, player)
	if not safe then return end -- never show raw text
	-- apply `safe` to the pet's BillboardGui and save it
end)

Players.PlayerRemoving:Connect(function(player) lastSubmit[player] = nil end)
```

| Surface | Category | Needs |
| --- | --- | --- |
| Team chat, whispers, radio | Chat | TextChatService |
| Pet, plot or clan names | Editable text | Filter + 60 s cooldown |
| Signs, boards | Editable text | Filter + 60 s cooldown, no replies |
| "Round starts in 10s" | Developer-set | Nothing |
| Preset callouts ("Help!") | Preset | Quick Words |

## Related
- [[Server-Authoritative Remotes]]
- [[Rate Limiting Client Requests]]
- [[Age Checks Audiences And Chat Access]]
- [[Community Standards For Game Makers]]
- [[Pets And Followers]]

## Sources
- https://create.roblox.com/docs/ui/text-filtering — filter scenarios, two output methods, after-submit timing, removal for missing filtering
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/chat/guidelines.md — chat definition, TextChatService requirement, 60-second editable-text rule, developer-set text, Quick Words
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/ui/temporary-limits.md — temporary text limits, lifting them, takedowns and appeals
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/reference/engine/classes/TextService.yaml — FilterStringAsync notes (fail, internal retry, author must be online)
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/reference/engine/classes/TextFilterResult.yaml — GetChatForUserAsync deprecated
