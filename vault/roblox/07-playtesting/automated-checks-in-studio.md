# Automated Checks In Studio

> Turn repeatable checks into scripts an agent can run in seconds, so every change is verified the same way before a human ever plays it.

## When to use
- Verifying economy math, data defaults or remote validation after a code change.
- Driving a playtest through the Studio MCP server (start play, read output, take a screenshot).
- Setting up a smoke test that runs before every publish.
- Running checks against a published place version from a pipeline.

## Rules
1. Keep game rules in ModuleScripts with pure functions (cost of level n, reward per click, rebirth multiplier) so they can be tested without playing. Why: logic buried in Touched handlers can only be tested by hand.
2. Write a self-test module per system that returns "PASS" or a list of named failures, and keep it in ServerStorage or a test folder that never ships to clients. Why: one call gives an unambiguous answer and test code never reaches players.
3. With the Studio MCP server, run self-tests through execute_luau and always set the datamodel_type (Edit, Server or Client) to the side the code belongs to. Why: a server module required from the client view fails or tests the wrong copy.
4. Follow a fixed MCP playtest loop: get_studio_state, start_stop_play to start, wait, get_console_output, screen_capture, then start_stop_play to stop. Why: a fixed sequence makes results comparable between runs and always leaves Studio stopped.
5. Treat any error line in get_console_output during an automated run as a test failure, even if the feature "looked fine" in the screenshot. Why: screenshots show one moment; the log shows everything that broke.
6. Use character_navigation, user_keyboard_input and user_mouse_input to walk the first-session path (spawn, first node, first sell, first upgrade). Why: an agent that never moves the character has not tested onboarding.
7. Prefer screenshots over video from screen_capture, and record video only to check motion or timing. Why: stills are cheaper and enough for layout; video is for juice and animation.
8. Remember save_place never publishes and a never-saved place needs one manual save first. Why: an agent claiming "shipped" after save_place is wrong, and the first save will fail silently otherwise.
9. Connect only trusted MCP clients to Studio. Why: a connected client can read and edit every open place.
10. Use StudioTestService (GetTestArgs, EndTest, ExecuteMultiplayerTestAsync, AddPlayers) for plugin-driven tests that need several simulated players. Why: it can start a server with up to 8 clients and add players mid-session, which is how you test late joiners automatically.
11. Do not ship code that depends on StudioTestService, StudioDeviceSimulatorService or VirtualInput. Why: these services are Studio-only and do nothing in published games.
12. Use the Open Cloud Luau Execution API to run checks headlessly against a specific place version in a pipeline. Why: it tests exactly the version you are about to release, not your local file.
13. Do not use Open Cloud Luau execution for physics or gameplay tests: physics does not simulate during a task and place changes are not saved. Why: it is a logic and data-shape checker, not a playtest.
14. Add a smoke test that requires every ModuleScript under ServerScriptService and ReplicatedStorage once and reports any that error; run client-only modules in a second pass with the Client datamodel. Why: one syntax or require-cycle error is the most common cause of a "nothing works" build.
15. Add an assert-style check for every economy table: costs strictly increase, no nil entries, every item id referenced by shops exists. Why: config typos are the cheapest bug to catch automatically and the most expensive to find live.
16. Report automated results as "automated: passed X of Y" and keep human playtest evidence separate. Why: a passing script proves the rules, not that the game is fun or readable.

## Checklist
- [ ] Every rule-bearing system has a pure ModuleScript and a self-test that returns PASS or named failures.
- [ ] The require-everything smoke test passes.
- [ ] Economy config checks pass (monotonic costs, no missing ids).
- [ ] An MCP play loop ran from spawn to first upgrade with zero console errors.
- [ ] Studio was left stopped and the place saved, not claimed as published.
- [ ] No shipped script references Studio-only services.
- [ ] The hand-off separates automated results from human playtest evidence.

## Examples
Self-test run through execute_luau with datamodel_type set to Server:

```lua
--!strict
local Economy = require(game:GetService("ServerScriptService").Systems.Economy)

local failures: {string} = {}
local function check(name: string, ok: boolean)
	if not ok then
		table.insert(failures, name)
	end
end

for level = 1, 200 do
	check(`cost rises at {level}`, Economy.costOf(level + 1) > Economy.costOf(level))
end
check("broke player cannot buy", not Economy.canAfford(0, Economy.costOf(1)))
check("rebirth keeps gems", Economy.afterRebirth({ cash = 500, gems = 7 }).gems == 7)

return if #failures == 0 then "PASS" else "FAIL: " .. table.concat(failures, "; ")
```

Smoke test that requires every module:

```lua
--!strict
local bad: {string} = {}
for _, root in { game:GetService("ServerScriptService"), game:GetService("ReplicatedStorage") } do
	for _, inst in root:GetDescendants() do
		if inst:IsA("ModuleScript") and not inst:HasTag("ClientOnly") then
			local ok, err = pcall(require, inst)
			if not ok then
				table.insert(bad, inst:GetFullName() .. ": " .. tostring(err))
			end
		end
	end
end
return if #bad == 0 then "PASS" else table.concat(bad, "\n")
```

## Related
- [[Studio Test Modes]]
- [[Balance Testing]]
- [[Pre-Launch QA Gate]]
- [[Strict Typing And The Task Library]]
- [[Code Layout In Roblox Services]]

## Sources
- https://create.roblox.com/docs/studio/mcp — built-in MCP tool names, datamodel_type, save_place behaviour, trust warning
- https://create.roblox.com/docs/reference/engine/classes/StudioTestService — test args, EndTest, multiplayer tests, AddPlayers
- https://create.roblox.com/docs/studio/testing-modes — Studio-only scripted services, 8-client limit
- https://create.roblox.com/docs/cloud/reference/features/luau-execution — versioned Luau execution tasks and logs
- https://devforum.roblox.com/t/beta-open-cloud-engine-api-for-executing-luau/3172185 — no physics during tasks, changes not saved, CI use case
