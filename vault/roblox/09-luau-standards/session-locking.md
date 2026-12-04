# Session-Locked Saving And Retries

> Write player-data code that holds one session lock per profile, saves through UpdateAsync with ordered, backed-off retries, and stays inside DataStore budgets at any player count.

## When to use
- Writing or reviewing a DataService or adopting ProfileStore.
- Adding autosave, shutdown saving, trading or gifting.
- Debugging rollbacks, duplicated items or throttling warnings.

## Rules
1. Use a proven session-locking module (ProfileStore) for player data unless the owner approves a custom one, and follow the pattern in [[DataStore Save Patterns]] if custom. Why: locking, autosave and shutdown edge cases are where duplication and rollback bugs come from.
2. Keep one profile per player under a stable key like `Player_<UserId>` in one data store. Why: Roblox recommends few, fixed stores and keys built from stable identifiers, never display names.
3. Load once on join, cache in server memory, and change the cached table; never call the DataStore per change. Why: requests are budgeted per server and per experience.
4. Know the budgets: standard reads and writes are 60 + 40 x players per minute per server, and each data store request queue holds 30 requests. Why: requests beyond a full queue fail outright.
5. Kick the player when the profile cannot be loaded or the lock is held elsewhere; never fall back to default data. Why: saving defaults over a real profile wipes progress.
6. Save through `UpdateAsync` and check inside the transform that this server still owns the lock; return nil to cancel. Why: a late save from an old server otherwise overwrites newer data.
7. Keep transform functions fast, pure and non-yielding. Why: Roblox may run them more than once.
8. Autosave on an interval shorter than the lock expiry (ProfileStore defaults to 300 s; the Roblox sample uses 180 s), plus on leave, on shutdown and right after purchases. Why: the lock must never expire while the player is still in the server.
9. Retry transient failures with capped exponential backoff and jitter, and do not retry invalid requests (too large, bad key). Why: blind retries waste budget and hammer a throttled key.
10. Process retries in order per key and drop a stale save when a newer one exists. Why: Roblox warns an older retry can overwrite newer data.
11. Treat a write with unknown outcome as possibly applied, and make grants idempotent with purchase or transfer IDs. Why: a timeout can hide a successful write; see [[ProcessReceipt Idempotency]].
12. Stay far below the 4 MB value limit and 50-character key limit; store IDs and counts, not instances or long strings. Why: rule of thumb, a profile above a few hundred KB means something is stored that should be derived.
13. Store a `Version` number in the profile and migrate on load; fill missing fields from the template (ProfileStore `Reconcile`). Why: old saves must load after every update.
14. Save all players in parallel in `BindToClose` and wait for completion. Why: on shutdown `PlayerRemoving` saves may not finish in time.
15. For gifts or trades to offline players, use a message mechanism (ProfileStore `MessageAsync`) or a separate inbox key, never write into another player's locked profile. Why: two servers writing one profile breaks the lock.
16. Use a separate data store name for Studio testing. Why: test runs must not corrupt live player data.

## Checklist
- [ ] Failed load or foreign lock kicks the player and never saves.
- [ ] Every save goes through UpdateAsync with a lock check.
- [ ] Autosave interval is shorter than lock expiry.
- [ ] Retries are backed off, ordered per key and skip invalid requests.
- [ ] Profile has a Version field and a migration path.
- [ ] BindToClose saves everyone in parallel.
- [ ] Quick rejoin and server shutdown tests preserved data.

## Examples
```lua
--!strict
-- Retry helper: capped exponential backoff with jitter
local function withRetry<T>(attempts: number, fn: () -> T): (boolean, T?)
	for i = 1, attempts do
		local ok, result = pcall(fn)
		if ok then return true, result end
		warn(`DataStore attempt {i} failed: {result}`)
		if i < attempts then
			task.wait(math.min(2 ^ i, 30) * (0.5 + math.random()))
		end
	end
	return false, nil
end
```

```lua
--!strict
-- ProfileStore shape (check the module's README for exact names)
local store = ProfileStore.New("PlayerData_v1", Template)

Players.PlayerAdded:Connect(function(player)
	local profile = store:StartSessionAsync(`Player_{player.UserId}`, {
		Cancel = function() return player.Parent ~= Players end,
	})
	if not profile then player:Kick("Data could not load. Please rejoin.") return end
	profile:AddUserId(player.UserId)
	profile:Reconcile()
	profile.OnSessionEnd:Connect(function() player:Kick("Session ended elsewhere.") end)
	if player.Parent ~= Players then profile:EndSession() return end
	Profiles[player] = profile
end)
```

## Related
- [[DataStore Save Patterns]]
- [[ProcessReceipt Idempotency]]
- [[MessagingService And MemoryStore]]
- [[Rate Limiting Client Requests]]
- [[Handling Spikes And Declines]]

## Sources
- https://create.roblox.com/docs/cloud-services/data-stores/error-codes-and-limits — request budgets, queue of 30, 4 MB values, 50-character names, storage limit
- https://create.roblox.com/docs/cloud-services/data-stores/best-practices — UpdateAsync vs SetAsync, caching, autosave shorter than lock expiry, ordered retries with jitter, stable keys
- https://devforum.roblox.com/t/profilestore/3190543 — ProfileStore session locking, 300 s autosave, MessageAsync, API, limits
