# Rojo Project Layout

> When code is edited outside Studio, mirror the Roblox service layout in a source folder with three roots, server, client and shared, mapped by one Rojo project file.

## When to use
- Starting a game whose code agents will edit as files.
- Adding new scripts or modules to a Rojo project.
- Checking that a file will become the right instance type.

## Rules
1. Keep code in files and the world in the place: map only script containers, and build Workspace, Lighting and UI layout in Studio unless the owner chose a fully managed workflow. Why: syncing over hand-built content can overwrite it.
2. Treat files as the source of truth for code and never edit synced scripts inside Studio. Why: Studio edits are lost on the next sync or cause conflicts.
3. Use three roots that mirror the trust boundary: `src/server`, `src/client`, `src/shared`. Why: the folder a file sits in answers the security question; see [[Server-Authoritative Remotes]].
4. Name files by instance type: `.server.luau` becomes a Script, `.client.luau` a LocalScript, any other `.luau` a ModuleScript. Why: a misnamed entry file silently becomes a module that never runs.
5. Use a folder with an `init` file when a script needs child modules. Why: the folder becomes that script with the other files as children.
6. Follow the module conventions in [[Code Layout In Roblox Services]]: one entry script per side, services and controllers as modules. Why: the same structure works in Studio-only and file-based projects.
7. Commit the project file and the tool version manifest. Why: every agent then syncs identically.
8. Never commit secrets such as Open Cloud API keys. Why: repositories are shared and copied.
9. Do not introduce Rojo into a Studio-only project without the owner asking. Why: migrating an existing place is a project decision, not a side effect.
10. After syncing, run the place in [[Studio Test Modes]] and report changed files by path. Why: a file that synced is not proof the game runs.

## Checklist
- [ ] Every new file sits under the root matching its trust level.
- [ ] Entry scripts use `.server.luau` or `.client.luau`; modules use plain `.luau`.
- [ ] The project file maps only intended containers.
- [ ] No synced script was edited in Studio.
- [ ] Hand-off lists changed paths and confirms the place ran.

## Examples
```text
project/
  default.project.json
  src/
    server/            -> ServerScriptService.Server
      init.server.luau
      DataService.luau
    client/            -> StarterPlayerScripts.Client
      init.client.luau
      HudController.luau
    shared/            -> ReplicatedStorage.Shared
      Config/UpgradeConfig.luau
      Types.luau
      Remotes.luau
```

```json
{
  "name": "my-game",
  "tree": {
    "$className": "DataModel",
    "ServerScriptService": { "Server": { "$path": "src/server" } },
    "ReplicatedStorage": { "Shared": { "$path": "src/shared" } },
    "StarterPlayer": {
      "StarterPlayerScripts": { "Client": { "$path": "src/client" } }
    }
  }
}
```

## Related
- [[Code Layout In Roblox Services]]
- [[Using Studio MCP Tools Safely]]
- [[Error Handling Logging And Testing]]
- [[Studio Test Modes]]

## Sources
- https://create.roblox.com/docs/scripting/security/security-tactics — server-only containers are not replicated
