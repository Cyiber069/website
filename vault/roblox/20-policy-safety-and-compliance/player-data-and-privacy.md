# Player Data And Privacy

> Store only the player data the game needs, keyed so it can be found and deleted, and never collect or expose personal information.

## When to use
- Designing a DataStore schema for a new game.
- Adding analytics, webhooks or any external server.
- Handling a right-to-be-forgotten (RTBF) message in the Roblox inbox.

## Rules
1. Store gameplay state only: currencies, inventory, progress, settings and purchase receipts. Why: every extra field is data you must justify and delete later, and gameplay needs nothing else.
2. Treat the UserId itself as personal data. Why: Roblox defines personal data broadly as anything traceable to a user and names User IDs as PII in its webhook guidance.
3. Never ask players for real names, ages, birthdays, schools, addresses, phone numbers, emails, passwords or social handles. Why: the Community Standards restrict sharing or requesting this information, and the audience is largely children.
4. Do not build features that collect or show a player's physical location. Why: Roblox does not give creators precise location, and asking for it breaks the personal information rules.
5. Put the UserId in the key name or scope with a fixed pattern, such as `Player_{UserId}`. Why: automated RTBF deletion only works when the ID sits in the key or scope name as a static pattern.
6. Set up RTBF deletion templates in Creator Hub (Configurations, Data stores manager, RTBF Deletion) for every per-player store. Why: Roblox then deletes matching keys automatically when it processes a request, and you can define up to 100 templates.
7. Still read the daily RTBF message and delete anything the templates do not cover, such as UserIds inside shared keys. Why: Roblox says you remain responsible for deleting all covered personal data.
8. Avoid storing other players' UserIds inside one player's record unless needed, and list them when you do. Why: trade logs, friend lists and leaderboards inside shared keys escape the key-pattern templates and need manual cleanup.
9. Pass the player's UserId in the `userIds` argument of `SetAsync` or return it from `UpdateAsync`. Why: Roblox uses those IDs on the key for tracking and removal.
10. Use a Right to Erasure webhook only when data lives outside DataStores or needs custom deletion logic. Why: Roblox recommends templates first and webhooks for complex cases.
11. Do not send player data to external servers unless the game truly needs it, and never include PII in requests to ad or analytics partners. Why: the advertising rules forbid sharing personally identifiable engagement data with advertisers.
12. Do not keep chat group IDs or other session-only data after a player leaves. Why: the API docs say chat group data should not be stored once the user leaves.
13. Never log raw player-typed text to external services. Why: it may contain personal information that filtering would have hidden from other players.
14. Delete data with no remaining purpose, such as test-account records and abandoned stores. Why: privacy law requires deleting personal data once there is no valid basis to keep it.
15. Keep secrets such as API keys out of DataStores and client code, and store them as Studio secrets or server-only configuration. Why: anything replicated to the client can be read by exploiters.

## Checklist
- [ ] Schema contains gameplay data only.
- [ ] Per-player keys use a fixed `{UserId}` pattern.
- [ ] RTBF templates exist for every per-player store.
- [ ] Shared keys that hold UserIds are listed for manual RTBF cleanup.
- [ ] No feature asks for real-world personal information.
- [ ] No PII sent to external services or ad partners.

## Examples
Key layout that automated RTBF can match:

| Store | Key pattern | RTBF template |
| --- | --- | --- |
| PlayerData | `Player_{UserId}` | Standard key, store `PlayerData`, key `Player_{UserId}` |
| Receipts | `Receipts_{UserId}` | Standard key |
| WeeklyBoard (ordered) | `{UserId}` | Ordered key |
| TradeLog (shared) | `Day_2026-12-04` | Not matchable; clean manually |

```lua
--!strict
local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("PlayerData")

local function save(player: Player, data: { [string]: any })
	local key = "Player_" .. player.UserId
	local ok, err = pcall(store.SetAsync, store, key, data, { player.UserId })
	if not ok then
		warn("save failed", key, err)
	end
end
```

## Related
- [[DataStore Save Patterns]]
- [[Session-Locked Saving And Retries]]
- [[Text Filtering And Chat Rules]]
- [[Monetization Policy Rules]]
- [[Community Standards For Game Makers]]

## Sources
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/publishing/RTBF-and-creators.md — RTBF duty, daily messages, templates versus webhooks, creator stays responsible
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/cloud-services/data-stores/right-to-be-forgotten.md — template rules, `{UserId}` token, 100 templates, eligibility
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/cloud-services/data-stores/index.md — userIds on SetAsync and UpdateAsync
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/cloud/webhooks/webhook-notifications.md — Right to Erasure webhook and User IDs as PII
- https://about.roblox.com/community-standards — sharing personal information and advertising data rules
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/promotion/content-ratings.md — creators get no precise location
