# Error Handling Logging And Testing

> Make failures visible and contained: pcall at every network edge, structured logs the team can read, and automated tests for pure logic before anything ships.

## When to use
- Writing any code that calls web services or can fail at run time.
- Adding logging, error reporting or admin diagnostics.
- Setting up tests for economy math, cost curves, drop tables or data migrations.

## Rules
1. Wrap every yielding web call in `pcall` and decide explicitly what happens on failure (retry, refund, kick, skip). Why: an unhandled error stops the thread and leaves state half-changed.
2. Use `xpcall` with `debug.traceback` where you need the stack in the log. Why: a message without a stack is hard to trace in a live server.
3. Never let one player's error break the loop that serves everyone; wrap per-player work inside server-wide loops. Why: one bad profile must not stop autosave for the whole server.
4. Fail closed on economy and data paths: if a check errors, do not grant. Why: errors are exploitable when the fallback is generous.
5. Log through one `Log` module with levels (info, warn, error) and a short tag per system. Why: consistent tags make the Developer Console and log listeners searchable.
6. Hook `ScriptContext.Error` (or `LogService.MessageOut`) on the server to count errors by message and report the top ones. Why: you learn which errors happen most in live servers, not only in Studio.
7. Never log secrets, full player data or chat text. Why: logs are visible to collaborators and tools.
8. Check the Developer Console (F9) on live servers and the Performance dashboard's crash charts after each publish. Why: errors that never show in Studio appear under real load.
9. Keep game rules as pure functions in shared modules (cost of level n, reward for rebirth r, roll from weights). Why: pure functions are trivial to test and reuse.
10. Test pure logic with Jest Lua (Roblox's port of Jest, used internally by Roblox) or a minimal assert-based runner run in Studio. Why: economy bugs caught by a test never reach players.
11. Write tests for each cost curve, drop table (weights sum and odds shown match odds used) and data migration (old save in, valid new save out). Why: these three break silently and cost the most.
12. Run tests headlessly through the Open Cloud Luau Execution API in CI only with an owner-provided, narrowly scoped API key. Why: it runs Luau in a real place version, but keys are secrets the owner controls.
13. Test remotes by firing them with bad arguments and at spam rate in a local server. Why: validation and rate limits are only proven by attacking them; see [[Studio Test Modes]].
14. Add a hidden admin-only diagnostics command (server-checked UserId list) to dump a player's profile summary. Why: support questions get answered from data instead of guesses.

## Checklist
- [ ] Every web call is in `pcall` with an explicit failure path.
- [ ] Errors on economy paths never grant rewards.
- [ ] Logs go through one module with tags, and contain no secrets or chat.
- [ ] A server error counter reports the top errors.
- [ ] Cost curves, drop tables and migrations have tests that pass.
- [ ] Remotes were attacked with bad arguments and spam in a test.

## Examples
```lua
--!strict
-- Minimal assert-based test runner for pure modules (run from the command bar or a test place)
local Curves = require(game.ReplicatedStorage.Shared.Config.UpgradeConfig)

local tests: { [string]: () -> () } = {
	["cost grows every level"] = function()
		for n = 1, 99 do
			assert(Curves.cost(n + 1) > Curves.cost(n), `level {n}`)
		end
	end,
	["drop weights sum to 100"] = function()
		local total = 0
		for _, w in Curves.eggWeights do total += w end
		assert(math.abs(total - 100) < 1e-6, `total {total}`)
	end,
}

local failed = 0
for name, fn in tests do
	local ok, err = pcall(fn)
	if not ok then failed += 1 warn(`FAIL {name}: {err}`) end
end
print(`{failed} failed`)
```

```lua
--!strict
local ScriptContext = game:GetService("ScriptContext")
local counts: { [string]: number } = {}
ScriptContext.Error:Connect(function(message: string, _trace: string, _script: Instance?)
	local key = string.sub(message, 1, 120)
	counts[key] = (counts[key] or 0) + 1
end)
```

## Related
- [[Strict Typing And The Task Library]]
- [[Using Studio MCP Tools Safely]]
- [[Studio Test Modes]]
- [[Cost Curves And Tuning]]
- [[Paid Random Items Compliance]]

## Sources
- https://github.com/jsdotlua/jest-lua — Jest Lua is a Lua port of Jest, used inside Roblox
- https://create.roblox.com/docs/cloud/reference/features/luau-execution — Luau Execution endpoints run against place versions with API keys and expose task logs
- https://create.roblox.com/docs/production/analytics/performance — script errors viewed in Developer Console, crash charts
