# Rojo Script Sync And Studio-Only Workflows

> Pick the right code workflow for each game (Studio-only, Script Sync or Rojo) and run it without losing anyone's work.

## When to use
- Setting up a new game and deciding where code lives.
- An agent edits code as files on disk instead of through MCP.
- Something synced wrongly, or Studio and disk disagree.

## Rules
1. Default to Studio-only editing for one-person prototypes that may be thrown away within a week, rule of thumb. Why: no sync layer means nothing to set up and nothing to break.
2. Start with the simplest workflow that fits and move up later; Roblox aims the Studio-native setup at teams under five creators on a single-place game. Why: moving to a more managed workflow later is possible, while unwinding complexity is not.
3. Use Script Sync when you want scripts in an editor and in Git but keep everything else in Studio and Team Create. Why: it is built into Studio, needs no extra tools and works with Team Create.
4. Use partially managed Rojo when the game has several programmers or several places. Why: Roblox recommends it for most teams on Git: code, config and tooling in Git, while models, terrain and UI stay in Studio.
5. Avoid fully managed Rojo (whole game in Git, CI builds the place) unless the owner asks for it. Why: Roblox notes most teams do not need it and it adds a lot of complexity.
6. Pick one workflow per game and write it in the game's notes. Why: mixing Rojo and Script Sync on the same scripts creates two sources of truth.
7. With Script Sync, sync folders rather than single scripts. Why: new, renamed and deleted children then sync automatically.
8. Keep only scripts and folders inside a Script Sync tree; put parts, values and models elsewhere. Why: only Script, LocalScript, ModuleScript and Folder sync, and other instances are ignored.
9. Never put attributes or tags on scripts inside a Script Sync tree. Why: Script Sync ignores them and the docs warn this can lose data.
10. Name Script Sync files by role: `name.luau` module, `name.server.luau` server Script, `name.client.luau` client Script, `name.local.luau` LocalScript. Why: the suffix decides the instance type and RunContext.
11. Note that Rojo's naming differs: there `.client` becomes a LocalScript, while Script Sync makes a Script with Client RunContext. Why: moving a project between tools without checking this changes which scripts run where.
12. On a sync conflict dialog, read the add, modify and delete lists before choosing Keep Studio or Keep Disk, and leave "Resume conflicted sync" at Do not resume. Why: one wrong click overwrites the other side wholesale.
13. Stop sync before deleting a top-level synced folder (right-click, Script Sync, Stop Sync), never delete the root on disk first. Why: deleting a synced root on disk can throw a Studio error.
14. Do not let two people (or an agent and a person) sync and edit the same script at once. Why: collaborators can overwrite each other's changes.
15. In Rojo, set `servePlaceIds` in the project file. Why: without it code can sync into whatever place happens to be open.
16. Set `$ignoreUnknownInstances` to true on services that artists also edit. Why: Rojo otherwise deletes instances that are not in the files.
17. Pin Rojo, Wally and Lune versions with Rokit and commit `rokit.toml`. Why: mismatched Rojo and plugin versions across machines cause sync failures.
18. Keep terrain, CSG unions, mesh IDs and other binary data in the place, not in Rojo files. Why: Rojo cannot live-sync these property types.
19. Use `rojo build -o game.rbxl` to produce a place file for CI or for a clean local test. Why: a build from Git proves the repository alone reproduces the code.
20. Treat Rojo, Wally, selene and StyLua as community tools that may change or stop working. Why: Roblox does not maintain them, so keep the game openable in plain Studio.
21. Run selene and StyLua on changed files before hand-off when the project has them configured. Why: lint and format catch typos the type checker misses and keep diffs reviewable.

## Checklist
- [ ] The game's notes name its one code workflow.
- [ ] No script in a Script Sync tree has attributes or tags.
- [ ] Rojo projects set `servePlaceIds` and ignore unknown instances on shared services.
- [ ] Tool versions are pinned and committed.
- [ ] No two people edited the same synced script at the same time.
- [ ] Changed files listed by path and the place run in Studio after syncing.

## Examples
| Situation | Pick |
| --- | --- |
| Solo test of a lucky block idea | Studio-only |
| Owner plus one agent, map built by owner in Studio | Script Sync on ServerScriptService and ReplicatedStorage code folders |
| Live game, 3 coders, PR review | Partially managed Rojo |
| Studio wants a fully reproducible build from Git | Fully managed Rojo, only if the owner asks |

```json
{
  "name": "lucky-blocks",
  "servePlaceIds": [1234567890],
  "tree": {
    "$className": "DataModel",
    "ReplicatedStorage": {
      "$ignoreUnknownInstances": true,
      "Shared": { "$path": "src/shared" }
    },
    "ServerScriptService": {
      "$ignoreUnknownInstances": true,
      "Server": { "$path": "src/server" }
    }
  }
}
```

## Related
- [[Rojo Project Layout]]
- [[Code Layout In Roblox Services]]
- [[Team Create Version History And Backups]]
- [[Open Cloud APIs For A Small Studio]]
- [[Strict Typing And The Task Library]]

## Sources
- https://create.roblox.com/docs/scripting/sync — Script Sync setup, what syncs, naming, limits, conflicts, Team Create, deletion caveat
- https://create.roblox.com/docs/projects/rojo — partially versus fully managed, servePlaceIds, ignoreUnknownInstances, Rokit, rojo build
- https://create.roblox.com/docs/projects/external-tools — tool list and community-tool caveat
- https://rojo.space/docs/v7/sync-details/ — Rojo file types and properties it cannot sync
- https://rojo.space/docs/v7/ — what Rojo is and companion tools
- https://create.roblox.com/docs/projects/file-based-workflows — who each workflow is for, start simple, most teams do not need fully managed
