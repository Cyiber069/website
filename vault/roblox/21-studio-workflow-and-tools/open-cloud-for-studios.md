# Open Cloud APIs For A Small Studio

> Use Open Cloud to publish places, run headless checks, message live servers and fix player data from scripts, with keys scoped so tightly that a leak does little harm.

## When to use
- Automating a release step (publish after tests, restart servers) from a script or CI.
- Running Luau against a place version without opening Studio.
- Sending a live announcement or event trigger to every server.
- Building a support tool that reads or fixes a player's saved data.

## Rules
1. Prefer API keys or OAuth 2.0 over cookie-based legacy endpoints. Why: Roblox gives the first two stability guarantees, while legacy APIs can change without notice.
2. Make one key per tool or pipeline, named after it (for example "ci-publish-luckyblocks"). Why: you can then revoke one tool without breaking the rest.
3. Give each key only the scopes it uses and turn on Restrict by Experience with the exact universe IDs. Why: an unrestricted key also reaches every future game the owner creates.
4. Restrict data store scopes to the named data store when the tool touches only one. Why: a support tool for inventories has no reason to read other stores.
5. Add an IP allowlist (single address or CIDR) for keys used from a fixed server, but never for keys used inside Roblox places. Why: Roblox servers do not come from your IP range, so the key would stop working in-game.
6. Set an expiry for short-term keys, and only skip it for long-running automation that has a rotation plan. Why: an expired key silently breaks a pipeline, while a forgotten key stays a risk.
7. Delete or disable keys you stop using, and know that any key unused for 60 days auto-expires. Why: unused keys are pure risk, and auto-expiry can surprise a seasonal tool.
8. Create keys for group games from a dedicated automation account with only the group role it needs. Why: a personal key carries all of that person's access if it leaks.
9. Never paste a key into chat, code, a place, a commit or a vault page; keep it in a secrets manager or CI secret, and inside games use the Secrets Store. Why: the docs treat a key like a password.
10. Inside a game, read secrets only with `HttpService:GetSecret` on the server, bound to a specific domain, and attach them with AddPrefix or AddSuffix. Why: secrets work only in URLs and headers, cannot be read as plain text and are not available in client scripts.
11. Define local test secrets in Experience Settings, Security, for Studio playtests. Why: real secrets are unavailable in local playtesting and return a "Can't find secret" error.
12. Publish places with `PATCH /assets/v1/assets/{placeId}` and the `universe:publish` scope, created under a user account. Why: group-owned keys cannot be given the publish permission.
13. Send `published: false` (scope `universe-places:write`) to upload a saved version for review without making it live. Why: the owner can open and test exactly what CI built before anyone plays it.
14. Poll the returned operation until `done` is true and read `revisionId` and `isPublished`. Why: the first response only means the upload was accepted, not that it finished.
15. Publish from Studio instead when the place contains EditableImage, EditableMesh, PartOperation, SurfaceAppearance or BaseWrap changes. Why: the place publishing API does not update those instance types.
16. Restart servers after an API publish with `POST /cloud/v2/universes/{universeId}:restartServers` (scope `universe:write`). Why: it works like the dashboard's restart for updates and does nothing if nothing changed.
17. Run headless checks with Luau Execution tasks against a specific place version: up to 5 minutes per task, 10 unfinished tasks per place, 5 task creations per minute per key owner. Why: CI can test the exact build it will publish within those limits.
18. Do not use Luau Execution for gameplay tests: physics does not run, server and local scripts do not start, and data model changes are not kept. Why: it checks logic and data shapes; require your modules from the task script.
19. Treat data store access from Luau Execution tasks or Open Cloud as live data access that needs the owner's go-ahead. Why: both reach the real player data, not a sandbox.
20. Send live announcements and event triggers with `:publishMessage` (scope `universe-messaging-service:publish`), keeping messages under 1 KiB and topics under 80 characters. Why: those are hard limits, and rate limits are shared with in-game MessagingService.
21. Pre-code every action a message can trigger and validate the payload in the server's subscriber. Why: topics can only be defined in Studio, and anything with the key can publish to them.
22. Use the data store APIs for support tools (fix an inventory, issue a refund) and always read before writing, with entries handled as JSON. Why: Open Cloud data store writes overwrite the whole value and need your own serialisation.

## Checklist
- [ ] Each key has one purpose, minimum scopes and experience restriction.
- [ ] No key appears in any file, commit, place or message.
- [ ] Publish pipeline polls the operation and reports revisionId.
- [ ] Live publishes and live data writes were approved by the owner.
- [ ] Messaging payloads are under 1 KiB and validated on receipt.
- [ ] Unused keys disabled or deleted.

## Examples
| Job | Endpoint | Scope |
| --- | --- | --- |
| Upload a build for review | PATCH assets/v1/assets/{placeId}, published false | universe-places:write |
| Publish a reviewed build | same, published true | universe:publish |
| Move players to the new build | POST cloud/v2/universes/{id}:restartServers | universe:write |
| Run tests on a version | POST .../places/{placeId}/versions/{v}/luau-execution-session-tasks | universe.place.luau-execution-session:write |
| Announce an event | POST cloud/v2/universes/{id}:publishMessage | universe-messaging-service:publish |
| Fix a player's save | data store entry endpoints | universe-datastores.objects:read and :update |

Publishing a saved, unpublished version from CI (key read from an environment secret, never typed in):

```bash
curl -s -X PATCH "https://apis.roblox.com/assets/v1/assets/$PLACE_ID" \
  -H "x-api-key: $ROBLOX_PUBLISH_KEY" \
  --form-string "request={\"assetId\":$PLACE_ID,\"assetType\":\"Place\",\"published\":false}" \
  -F "fileContent=@build/game.rbxl;type=application/octet-stream"
# returns {"path":"operations/<id>"}; poll GET https://apis.roblox.com/assets/v1/operations/<id> until done
```

Server-side subscriber that only runs pre-coded actions:

```lua
--!strict
local MessagingService = game:GetService("MessagingService")
local HttpService = game:GetService("HttpService")
local ALLOWED = { DoubleCoins = true, Announcement = true }

MessagingService:SubscribeAsync("LiveOps", function(message)
	local ok, data = pcall(HttpService.JSONDecode, HttpService, message.Data)
	if not ok or type(data) ~= "table" or not ALLOWED[data.action] then
		return
	end
	-- run the matching pre-coded handler; never execute text from the payload
end)
```

## Related
- [[Publishing Places And Teleports]]
- [[MessagingService And MemoryStore]]
- [[Automated Checks In Studio]]
- [[Team Create Version History And Backups]]
- [[Live Events And Limited-Time Content]]

## Sources
- https://create.roblox.com/docs/cloud/auth/api-keys — key creation, experience restriction, IP allowlist, expiry, 60-day auto-expiry, group automation accounts, never commit keys
- https://create.roblox.com/docs/cloud/open-cloud — API key and OAuth versus legacy cookie APIs, HttpService subset
- https://create.roblox.com/docs/cloud/guides/usage-place-publishing — endpoint, scopes, published flag, operations polling, user-owned key, unsupported instance types
- https://create.roblox.com/docs/cloud/reference/Universe — restartServers and publishMessage endpoints
- https://devforum.roblox.com/t/open-cloud-universes-api-beta/2865540?page=2 — restart endpoint matches dashboard restart and skips when nothing changed (seen in search summary)
- https://create.roblox.com/docs/cloud/reference/features/luau-execution.md — 5-minute limit, 10 tasks per place, rate limits, no physics, scripts do not auto-run, changes not persisted, data stores reachable
- https://create.roblox.com/docs/cloud/guides/usage-messaging — publishMessage scope, 1 KiB and 80-character limits, shared rate limits, topics defined in Studio
- https://create.roblox.com/docs/cloud/guides/data-stores — data store scopes, JSON handling, support-tool use cases
- https://create.roblox.com/docs/cloud-services/secrets — GetSecret, domains, AddPrefix and AddSuffix, local secrets, URL and header only
