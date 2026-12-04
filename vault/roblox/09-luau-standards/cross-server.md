# MessagingService And MemoryStore

> Use MessagingService for best-effort cross-server announcements and MemoryStore for short-lived shared state, sized to their per-user quotas and always with backoff.

## When to use
- Global announcements ("X hatched a Secret pet"), cross-server events or shop restocks.
- Live global leaderboards, matchmaking queues, server browsers, shared timers.
- Choosing between DataStore, MemoryStore and MessagingService for a feature.

## Rules
1. Choose by lifetime: DataStore for permanent data, MemoryStore for data that may vanish (minutes to days), MessagingService for fire-and-forget events. Why: each service is built and limited for one job.
2. Treat MessagingService as best-effort: never send currency, items or anything that must arrive exactly once. Why: a dropped message must only cost a missed banner, never progress.
3. Keep messages under 1,024 characters and topic names under 80. Why: these are the documented limits.
4. Budget publishes against 600 + 240 x players per minute per server, and receipts against 40 + 80 x servers per minute per topic. Why: a per-pet-hatch broadcast in a big game hits the per-topic receive limit quickly.
5. Batch and filter global announcements (only top rarities, at most one per few seconds per server). Why: fewer, more meaningful messages stay under limits and read better.
6. Subscribe once per topic per server at start, not per player, unless the topic is per player; subscriptions are capped at 20 + 8 x players per server. Why: per-player subscriptions to shared topics waste the cap.
7. Wrap `PublishAsync` and `SubscribeAsync` in `pcall` and disconnect subscriptions you no longer need. Why: both yield and can fail; stale subscriptions leak.
8. Include the sender's `game.JobId` and a timestamp in messages and ignore your own or stale ones. Why: the sender also receives its own publish, and late messages should not replay old events.
9. Size MemoryStore to its quotas: memory 64 KB + 1.2 KB x users, requests 1,000 + 120 x concurrent users units per minute, items up to 32 KB. Why: exceeding them throttles every server at once.
10. Use a sorted map for leaderboards and auctions, a queue for matchmaking, and a hash map for general shared state. Why: sorted maps and queues live on one partition; hash maps spread load and are usually the best default.
11. Set short expirations and remove processed items explicitly. Why: expired data frees quota; the default 45-day expiry wastes it.
12. Use `UpdateAsync` on MemoryStore for concurrent edits and retry throttling and conflict errors with exponential backoff. Why: many servers write the same keys at once.
13. Shard hot keys or structures (for example by region or by a hash of UserId) once one key takes heavy traffic. Why: per-partition throughput is roughly 30,000 request units per minute and per-key hash map writes roughly 5,000.

## Checklist
- [ ] No exactly-once data travels through MessagingService.
- [ ] Message size, topic length and publish rate fit the limits at peak CCU.
- [ ] Subscriptions are created once and disconnected when unused.
- [ ] MemoryStore items have short expirations and are removed when done.
- [ ] All calls are in `pcall` with backoff on throttling.
- [ ] Hot keys have a sharding plan.

## Examples
```lua
--!strict
local MessagingService = game:GetService("MessagingService")
local TOPIC = "RareHatch"

local function announce(player: Player, petName: string)
	local payload = { from = game.JobId, t = os.time(), name = player.DisplayName, pet = petName }
	pcall(MessagingService.PublishAsync, MessagingService, TOPIC, payload)
end

pcall(function()
	MessagingService:SubscribeAsync(TOPIC, function(message)
		local data = message.Data
		if type(data) ~= "table" or data.from == game.JobId then return end
		if os.time() - (data.t or 0) > 30 then return end -- stale
		Remotes.GlobalBanner:FireAllClients(data.name, data.pet)
	end)
end)
```

| Need | Service | Structure |
| --- | --- | --- |
| Permanent player progress | DataStore | One key per player |
| Global weekly leaderboard | MemoryStore + OrderedDataStore backup | Sorted map |
| Matchmaking lobby | MemoryStore | Queue |
| "Server X found a Secret" banner | MessagingService | One shared topic |
| Gift to offline player | DataStore inbox or ProfileStore MessageAsync | Per-player key |

## Related
- [[Session-Locked Saving And Retries]]
- [[Rate Limiting Client Requests]]
- [[Handling Spikes And Declines]]
- [[DataStore Save Patterns]]
- [[10 Rarity and RNG]]

## Sources
- https://create.roblox.com/docs/cloud/guides/usage-messaging — MessagingService limits table
- https://create.roblox.com/docs/cloud-services/cross-server-messaging — topics, subscribe and publish model
- https://create.roblox.com/docs/reference/engine/classes/MessagingService — methods yield, Disconnect to unsubscribe
- https://create.roblox.com/docs/cloud-services/memory-stores — quotas, item size, structures, expiration, throughput, best practices
