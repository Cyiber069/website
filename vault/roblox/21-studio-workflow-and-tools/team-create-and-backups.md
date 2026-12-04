# Team Create Version History And Backups

> Work on one place with the owner and other agents without overwriting each other, and always be one restore away from the last good version of both the place and player data.

## When to use
- More than one person or agent edits the same place.
- Something broke and you need the previous place or script version.
- Before a risky change: a migration, a big map edit, a data format change.

## Rules
1. Make group-owned games the default, and grant Edit through group roles. Why: user-owned games can give Edit only to Roblox friends, while groups manage access per role across all games.
2. Give each collaborator the lowest level that works: Play for testers, Edit only for builders and coders. Why: Edit lets someone change and save the place and its scripts.
3. Expect Team Create age checks: collaborators are limited to compatible age groups unless trusted-friend or parental permission applies. Why: an invite that silently fails is often an age-group mismatch, not a bug.
4. Check the Live Collaborators window before big edits and announce what you are changing in a comment pinned with C on a part. Why: people show as inactive only after 5 minutes idle, so assume anyone listed may be editing.
5. Turn on Drafts mode (File, Experience Settings) when several coders work at once, and commit only scripts you have tested. Why: drafts let you edit and test privately while live scripting shares every keystroke.
6. Before committing a draft, use Compare With Server when the green icon shows and merge deliberately. Why: committing over newer server code deletes a colleague's work.
7. Restore a script deleted by a collaborator with right-click, Restore Script, then move it back to its old parent. Why: restored scripts land in Workspace, where server code should not live.
8. Save with notes (File, Save to Roblox with Notes) at every milestone, for example "shop working, before rebirth". Why: notes make version history searchable and generated publish notes are built from them.
9. Know the auto-save rhythm: the place auto-saves to the cloud about every 4 minutes and scripts every 5 minutes. Why: you can lose a few minutes of work, never more, so do not panic-save mid-edit.
10. Restore a previous place version from Creator Dashboard (Configurations, Places, Version History, Restore) or open a local copy from Studio's Version History. Why: a restore creates a new version and nothing is lost.
11. Remember restoring does not publish: publish the restored version and restart servers if it must go live. Why: players keep the broken version until you do.
12. Disable collaboration before reverting a place others are editing. Why: their auto-saves can overwrite the revert.
13. Export a local .rbxl copy before risky structural changes and before every publish of a live game. Why: a file on disk is a backup no cloud mistake can touch, and it doubles as a size check against the 100 MB place limit.
14. Never enable Studio Access to API Services on the live game; use a separate test copy of the game for data testing. Why: Studio uses the same data stores as the live game, so a test script can overwrite real player data.
15. Rely on data store versioning for player-data recovery: the first write to a key each UTC hour keeps a backup for 30 days after it is overwritten. Why: restoring a player means reading an older version and writing it back.
16. Take an Open Cloud data store snapshot before publishing an update that changes how data is saved. Why: the snapshot guarantees a restorable copy from the old format; one snapshot per day is allowed.
17. Keep code in Git as well when the game uses Script Sync or Rojo, and commit before every agent session. Why: place version history is per place, while Git gives file-level history and diffs.
18. Write the version note or commit message in plain English describing player-visible change. Why: the owner reads these to decide what to publish and what to roll back.
19. Rule of thumb: leave Team Create on even for solo work on a published game. Why: cloud auto-save and collaborator history protect against a crashed Studio.

## Checklist
- [ ] Collaborators have the lowest permission that works.
- [ ] Milestone saved with a note before the risky change.
- [ ] Local .rbxl backup exported.
- [ ] Studio API access is off on the live game.
- [ ] Data snapshot taken if save logic changed.
- [ ] Drafts committed only after a test and a server compare.

## Examples
Restore one player's data from about 24 hours ago (run in a test place or approved support tool, never casually against live data):

```lua
--!strict
local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("PlayerData_v3")

local function restoreToHoursAgo(key: string, hours: number)
	local cutoff = DateTime.now().UnixTimestampMillis - hours * 3600 * 1000
	local pages = store:ListVersionsAsync(key, Enum.SortDirection.Descending, nil, cutoff)
	local first = pages:GetCurrentPage()[1]
	if not first then
		warn("no version before cutoff for", key)
		return
	end
	local value, info = store:GetVersionAsync(key, first.Version)
	local options = Instance.new("DataStoreSetOptions")
	options:SetMetadata(info:GetMetadata())
	store:SetAsync(key, value, info:GetUserIds(), options)
end
```

| Disaster | Fix |
| --- | --- |
| Map deleted by mistake | Restore place version, publish, restart servers |
| Colleague's script overwritten | Script History compare, re-commit |
| One player's inventory wiped | Data store versions |
| Whole save format broken by update | Snapshot plus migration fix, see [[Session-Locked Saving And Retries]] |

## Related
- [[DataStore Save Patterns]]
- [[Session-Locked Saving And Retries]]
- [[Rojo Script Sync And Studio-Only Workflows]]
- [[Publishing Places And Teleports]]
- [[Pre-Launch QA Gate]]

## Sources
- https://create.roblox.com/docs/projects/collaboration — permission levels, group versus user games, age checks, 5-minute idle, comments, drafts, compare and merge, restore script, 4- and 5-minute auto-saves, revert risk
- https://create.roblox.com/docs/projects/version-history — saves with notes, generated publish notes, restore steps, restore does not publish
- https://create.roblox.com/docs/production/publishing/publish-experiences-and-places — 100 MB place size and rbxl size check
- https://create.roblox.com/docs/cloud-services/data-stores — Studio uses the same data stores, use a separate test version
- https://create.roblox.com/docs/cloud-services/data-stores/versioning-listing-and-caching — hourly versions, 30-day retention, restore pattern, daily snapshot
