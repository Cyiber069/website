# Packages For Reusing Systems Across Games

> Turn proven systems and props into group-owned packages so every new game starts from tested parts and one fix reaches every game.

## When to use
- Starting a new game that needs systems the studio already built (shop, egg stand, daily reward board, plot).
- Fixing a bug in a system that is copied into several games.
- Sharing assets between the owner, agents and collaborators.

## Rules
1. Package anything you expect to use in a second game: a prop, a UI screen, a server system folder or a whole lobby. Why: a package is one source that every copy can update from, while plain copies drift apart.
2. Set Ownership to the studio's group when creating a package, never to a personal account. Why: the asset system does not support ownership transfers, so a personally owned package cannot move to the group later.
3. Wrap a single object in a Model before converting it to a package. Why: you can then add or change children later without re-creating the package.
4. Never delete or move the PackageLink child. Why: doing so silently turns the copy into an ordinary object with no updates.
5. Turn AutoUpdate on in the PackageLink for copies that should always match the latest version. Why: updates then apply when the place opens, with no manual step.
6. Leave AutoUpdate off for copies in a live game that you want to update deliberately, and use Get Latest Package when ready. Why: a package edit made for game B should not change game A before it is tested there.
7. Expose per-game settings as attributes on the package root and have scripts read them at runtime. Why: root attributes are package defaults, and per-copy overrides survive updates.
8. Keep package scripts generic and data-driven: no hard-coded place IDs, product IDs or prices inside them. Why: the same script must work in every game, so game-specific values belong in attributes or a config module outside the package.
9. Edit a package copy only when you plan to publish the change: edits mark the copy modified and stop its auto-update. Why: a forgotten modified copy never receives later fixes.
10. Unlock package scripts only through the script tab's unlock link, knowing it marks the package modified. Why: scripts in an unmodified package are read-only on purpose.
11. Publish nested packages before their parent, and remember auto-update follows only the top-level parent. Why: publishing the parent first records the old child version.
12. Write a version description for every Publish to Package. Why: Package Details, Versions is the only change log for that system across all games.
13. After publishing, update other copies with Get Latest For Selected Packages or Update All across places, then publish each game yourself. Why: Update All saves places but does not publish them, and skips modified copies with a warning.
14. Roll back a bad package version by restoring it in Package Details, Versions, then reset attributes separately if needed. Why: restoring a version does not reset configurations.
15. Use the package diff viewer (Visual, Properties, Script tabs) before publishing a change to a shared system. Why: it shows exactly which lines and properties every game will receive.
16. Share packages through Permissions with group roles, giving Use and View to most and Edit only to people who maintain the system. Why: Edit lets someone publish a change into every game at once.
17. Do not use procedural models as packages. Why: procedural models cannot be converted into packages.
18. Note that Script Sync can sync a package's scripts but does not write the PackageLink to disk. Why: package identity lives only in Studio, so file-based edits must still be published to the package from Studio.
19. Keep a studio registry listing each shared package: asset ID, purpose, required attributes, which games use it and its last version note. Why: agents starting a new game can then pull proven systems instead of rebuilding them.
20. Vet a package from outside the studio like any free model before inserting it. Why: the docs warn scripts in unfamiliar packages may be malicious.

## Checklist
- [ ] New package owned by the group, not a person.
- [ ] Game-specific values live in root attributes, not in package code.
- [ ] No copy is left modified without a matching publish or revert.
- [ ] Version description written for every publish.
- [ ] Other games updated deliberately and each published by the owner.
- [ ] Registry row added or updated.

## Examples
A daily-reward board package reads its settings from root attributes:

```lua
--!strict
-- Inside the package: ServerScript under the DailyRewardBoard model
local board = script.Parent :: Model
local rewardCurrency = board:GetAttribute("Currency") :: string? or "Coins"
local baseReward = board:GetAttribute("BaseReward") :: number? or 100
local streakCap = board:GetAttribute("StreakCap") :: number? or 7
-- the same code ships to every game; each game sets its own attributes on its copy
```

| Registry column | Example |
| --- | --- |
| Package | DailyRewardBoard |
| Asset ID | (from Asset Manager) |
| Attributes | Currency, BaseReward, StreakCap |
| Used in | Pet Sim test, Lucky Block game |
| Last version note | v4: fixed streak reset at UTC midnight |

## Related
- [[Building Maps Fast In Studio]]
- [[Terrain Versus Parts And Modular Kits]]
- [[Creator Store Asset Vetting]]
- [[Code Layout In Roblox Services]]
- [[Daily Rewards Streaks And Playtime Gifts]]

## Sources
- https://create.roblox.com/docs/projects/assets/packages — creation, ownership transfer limit, PackageLink, AutoUpdate, modifications, configurations, nested packages, Update All, versions, diff viewer, permissions
- https://create.roblox.com/docs/parts/procedural-models — procedural models cannot become packages
- https://create.roblox.com/docs/scripting/sync — packages sync but PackageLink is not written to disk
