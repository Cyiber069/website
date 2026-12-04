# DataStore Save Patterns

> Load once with a session lock, keep data in server memory, write with UpdateAsync, retry with backoff, and flush everything in BindToClose so no earned value is ever lost.

## When to use
- Building player saving for any new game.
- Adding fields to an existing save format.
- Investigating lost progress, rollbacks or duplicated items.

## Rules
1. Store each player's profile as one table under one key built from the UserId (for example `Player_12345`) in a small fixed set of data stores. Why: one read and one write per save event keeps the profile consistent, and Roblox recommends stable ID keys over per-player stores.
2. Keep each profile well under the 4 MB per-key limit (4,194,304 characters). Why: a profile that hits the limit stops saving entirely.
3. Load on join, keep the profile in server memory, and save on leave, on a timer and after important events such as purchases, trades and rebirths. Why: data store requests are rate limited and per-change writes exhaust the budget.
4. Autosave on an interval comfortably inside the per-key write limits (rule of thumb: every 60 to 120 seconds). Why: writes to one key are throttled, and a crash loses only what changed since the last save.
5. Wrap every data store call in `pcall` and retry with increasing delay a few times before giving up loudly in logs. Why: data store calls are network requests and can fail.
6. Never hand out default data after a failed load; kick the player with a polite retry message. Why: playing on blank data and then saving overwrites real progress.
7. Use `UpdateAsync` for writes, and keep its transform function fast and non-yielding because it may run more than once. Why: it reads the latest stored value before writing, which lets you check locks and versions.
8. Write a session lock (server JobId and time) on load, refresh it on every autosave, and clear it on final save. Why: when a player hops servers, a late save from the old server could otherwise overwrite newer data, the classic rollback and duplication bug.
9. Refuse to load when a fresh lock from another server exists; wait and retry, then kick if it does not clear. Why: two live copies of one profile can both save.
10. Make the lock timeout longer than the autosave interval. Why: a lock that expires mid-session lets a second server load the same profile.
11. In `game:BindToClose`, save all remaining players in parallel and wait for every save to finish. Why: on shutdown `PlayerRemoving` saves may not complete, and serial saves can run out of shutdown time.
12. Skip production saves when running in Studio, or use a separate test store name. Why: test sessions must not write over real data; see [[Studio Test Modes]].
13. Version the schema and fill missing fields from a template on load. Why: old saves must survive every new feature.
14. Validate the profile before saving: no NaN, no infinity, strings valid UTF-8 via `utf8.len`. Why: exploiters can push bad values that make the save fail, roll back their data, and duplicate items they traded away.
15. Record purchases and trades in the same profile and save immediately after them. Why: a purchase that is granted but not saved is lost money; see [[ProcessReceipt Idempotency]].

## Checklist
- [ ] A failed load kicks the player and never saves.
- [ ] Every data store call is inside `pcall` with retries and backoff.
- [ ] A session lock is written on load, refreshed on autosave and cleared on release.
- [ ] `BindToClose` saves all players in parallel and waits.
- [ ] Profiles are validated for NaN, infinity and invalid strings before saving.
- [ ] The template fills missing fields on load.
- [ ] Rejoining quickly and stopping a server with players inside both preserve data in a test.

## Examples
```lua
--!strict
local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("PlayerData_v1")
local LOCK_TIMEOUT = 10 * 60

local function loadProfile(userId: number, template: () -> { [string]: any }): { [string]: any }?
	local key = "Player_" .. userId
	for attempt = 1, 5 do
		local loaded = nil
		local ok = pcall(function()
			store:UpdateAsync(key, function(old)
				loaded = nil -- the transform can re-run; forget earlier attempts
				local data = old or template()
				local lock = data.Lock
				if lock and lock.JobId ~= game.JobId and os.time() - lock.Time < LOCK_TIMEOUT then
					return nil -- cancel: another server owns this session
				end
				data.Lock = { JobId = game.JobId, Time = os.time() }
				loaded = data
				return data
			end)
		end)
		if ok and loaded then
			return loaded
		end
		task.wait(2 ^ attempt)
	end
	return nil -- caller kicks the player
end
```

```lua
--!strict
local Players = game:GetService("Players")

game:BindToClose(function()
	local pending = 0
	for _, player in Players:GetPlayers() do
		pending += 1
		task.spawn(function()
			pcall(Profiles.saveAndRelease, player) -- an error must not skip the decrement
			pending -= 1
		end)
	end
	while pending > 0 do
		task.wait()
	end
end)
```

## Related
- [[ProcessReceipt Idempotency]]
- [[Server-Authoritative Remotes]]
- [[Faucets Sinks And Trading Inflation]]
- [[RNG Exploits To Prevent]]
- [[Studio Test Modes]]

## Sources
- https://create.roblox.com/docs/cloud-services/data-stores/best-practices — one key per player, small fixed set of stores, caching, UpdateAsync, saving at checkpoints.
- https://create.roblox.com/docs/cloud-services/data-stores/error-codes-and-limits — 4 MB per key, request budgets that scale with players, per-key write throughput.
- https://create.roblox.com/docs/reference/engine/classes/DataModel#BindToClose — parallel shutdown saves and skipping saves in Studio.
- https://devforum.roblox.com/t/protect-your-remotes-utf8-nan-exploits/3444712 — invalid UTF-8 causing failed saves, rollbacks and trade duplication.
