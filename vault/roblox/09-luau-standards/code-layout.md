# Code Layout In Roblox Services

> Put server-only code in ServerScriptService, shared modules and remotes in ReplicatedStorage, client code in StarterPlayerScripts, and build every system as a ModuleScript service with an explicit start.

## When to use
- Creating any new script, module or folder in a game.
- Adding a new system (shop, pets, quests) as a service or controller.
- Reviewing where code lives before a security check.

## Rules
1. Put trusted logic (economy, data, purchases, rolls) only in ServerScriptService or ServerStorage. Why: those containers never replicate, so exploiters cannot read them.
2. Treat everything in ReplicatedStorage, Workspace, StarterGui and player containers as readable by every player. Why: exploit tools decompile replicated scripts; no secrets, prices that must be trusted or admin tools go there.
3. Use one server entry Script and one client entry LocalScript that require modules and start them in a declared order. Why: dozens of independent scripts start in an undefined order and produce timing bugs.
4. Make every system a ModuleScript with one responsibility, named `XService` on the server, `XController` on the client, and no suffix for shared pure logic. Why: the name tells you where it may be required.
5. Give each module two phases: `init` (set up state, no yielding, no other services called) and `start` (connect events, begin loops), run for all modules in order. Why: two phases remove circular-require deadlocks and "used before ready" bugs.
6. Never do work at require time beyond defining values. Why: `require` caches and runs once; side effects there are hidden and order-dependent.
7. Talk between services through plain function calls on the required module or a small signal, never through `_G` or shared globals. Why: explicit requires show dependencies and keep strict typing working.
8. Keep tunables (prices, rates, drop tables, zone data) in config modules under `ReplicatedStorage.Shared.Config`, and keep server-only values (drop weights for paid items, secrets) in a server config. Why: content updates become data edits, and only safe values replicate.
9. Create all remotes in one place and reference them through one `Remotes` module. Why: every network entry point is listed for security review; see [[Server-Authoritative Remotes]].
10. Keep scripts out of Workspace models; tag instances with CollectionService and handle all of them from one module. Why: one handler for all tagged parts avoids duplicated scripts and works with streaming.
11. Use `StarterCharacterScripts` only for code that must restart with each character. Why: everything else should survive respawn in StarterPlayerScripts.
12. Get services once at the top with `game:GetService` and use `WaitForChild` on the client only for instances that may not have replicated yet. Why: it avoids nil errors on slow phones without masking real bugs on the server.
13. Prefer a small house framework (the loader below) over adopting an external framework without the owner's approval. Why: the factory must understand and own every layer it ships.

## Checklist
- [ ] No trusted logic or secret lives in a replicated container.
- [ ] One server and one client entry script exist.
- [ ] Each new module has one responsibility and a clear suffix.
- [ ] Modules use `init` then `start`, with no side effects at require time.
- [ ] Remotes are created and listed in one module.
- [ ] No scripts sit inside Workspace models.

## Examples
| Location | Contents |
| --- | --- |
| `ServerScriptService.Server` | Entry script, services, data, purchases |
| `ServerStorage` | Server-only assets, templates, server config |
| `ReplicatedStorage.Shared` | Config, types, remotes, shared pure logic |
| `StarterPlayerScripts.Client` | Entry LocalScript, controllers, input, camera |
| `StarterGui` | ScreenGui templates |
| `ReplicatedFirst` | Minimal loading screen |

```lua
--!strict
-- ServerScriptService/Server/init.server.luau
local ORDER = { "DataService", "EconomyService", "PetService", "PurchaseService" }

type Service = { init: (() -> ())?, start: (() -> ())? }
local services: { Service } = {}

for _, name in ORDER do
	table.insert(services, require(script:WaitForChild(name)) :: any)
end
for _, service in services do
	if service.init then service.init() end -- no yielding here
end
for _, service in services do
	if service.start then task.spawn(service.start) end
end
```

## Related
- [[Rojo Project Layout]]
- [[Strict Typing And The Task Library]]
- [[Server-Authoritative Remotes]]
- [[StreamingEnabled Setup]]
- [[Cost Curves And Tuning]]

## Sources
- https://create.roblox.com/docs/scripting/security/security-tactics — keep logic in ServerScriptService, never ReplicatedStorage or Workspace; exploiters decompile replicated scripts
