# Update Cadence

> Ship updates on a rhythm you can sustain, give each a visible headline, announce it where players look, and roll it out without breaking saves or live servers.

## When to use
- Planning the next update or the release calendar.
- Publishing a new version to a live game.
- Writing update notes, announcements and badges for a release.

## Rules
1. Pick a rhythm and keep it: Roblox suggests smaller updates every 2-4 weeks and larger feature updates every 2-3 months; many hit games go weekly. Why: predictability builds a return habit and improves D30.
2. Give each update one headline players can see in a thumbnail (new zone, pet tier, event, mechanic). Why: the headline is what goes on the thumbnail, the description and the announcement.
3. Add the biggest funnel fix or most reported bug to every update. Why: content brings players back, quality keeps them.
4. Limit each release to one significant economy change. Why: several changes at once make the effect on metrics impossible to attribute.
5. Publish update notes in three places: description first lines, a one-time in-game "What's new" panel, and community channels. Why: players should learn what changed without searching.
6. Use the dashboard update announcement for the headline; it is limited to 60 characters and one per three days. Why: announcements reach followers but the limit forces you to save them for real headlines.
7. Make data changes additive with defaults, never rename or delete fields without a tested migration. Why: old and new servers run side by side during rollout and both write the same profiles; see [[DataStore Save Patterns]].
8. Test every update on a separate test place with a save made by the current live version. Why: most save bugs only appear on old data.
9. Ship time-sensitive content early behind a config flag and flip the flag at release time. Why: Roblox recommends this; flipping a flag is instant and reversible, a publish is not.
10. Restart servers from Server Management with "only outdated servers" checked. Why: it moves players to the new version without disconnecting those already on it.
11. Use a restart delay (1-60 minutes) for content updates and restart immediately when the data format changed. Why: a delay lets players finish naturally, but mixed data formats are a corruption risk.
12. Listen to `DataModel.ServerRestartScheduled` to show a countdown and save before the restart. Why: it fires on affected servers for your updates and for Roblox maintenance, so players are warned instead of kicked.
13. Keep the previous place version ready to restore and say in the hand-off how to roll back. Why: a broken update costs a cohort every hour it stays live.
14. Release in a quiet hour for the main audience's time zone, not right before a weekend peak, unless the update itself is the event. Why: rule of thumb, bugs found at low traffic hurt fewer players.
15. Award badges from the server with `BadgeService:AwardBadgeAsync`, checking `IsEnabled` via `GetBadgeInfoAsync` first and wrapping calls in `pcall`. Why: badges are visible proof of progress, and failed awards must not break gameplay.
16. Budget badges: 5 new badges per game per 24 hours are free, extra ones cost 100 Robux each; use 512x512 art with content inside the circle. Why: badge images are cropped to a circle and fees add up for big releases.
17. Tie badges to real milestones (first rebirth, event completion, secret area), not to joining. Why: meaningful badges become goals; join badges are noise.
18. Draft the next update's headline before shipping this one and say it publicly. Why: a known upcoming update is itself a return hook.
19. Keep content cheap to make: zones, items and goals as data in config modules. Why: a cadence that needs heroic effort stops; see [[Code Layout In Roblox Services]].

## Checklist
- [ ] One player-visible headline and written notes exist.
- [ ] Tested on a separate place with a live-version save.
- [ ] Data changes are additive or have a tested migration.
- [ ] Risky features ship behind a config flag.
- [ ] Restart plan chosen: outdated-only, with or without delay, and why.
- [ ] Rollback path (previous version, flag off) is written in the hand-off.
- [ ] New badges are enabled, server-awarded and art fits the circle.
- [ ] Next update's headline is drafted.

## Examples
```lua
--!strict
-- Warn players when an update restart is scheduled
local Remotes = require(game.ReplicatedStorage.Shared.Remotes)

game.ServerRestartScheduled:Connect(function(restartTime: number, source: Enum.ServerRestartSource, _attributes)
	Remotes.ShowRestartCountdown:FireAllClients(restartTime)
	Profiles.saveAll() -- flush now, not only in BindToClose
end)
```

Check the event's exact parameter types in the engine reference before use; the shape above follows the update guide.

Sample calendar for a small team:

| Week | Release |
| --- | --- |
| 1 | New zone + biggest funnel fix |
| 2 | Polish: bugs, UI, phone layout |
| 3 | Weekend event with badge |
| 4 | New pet tier + economy tweak |

## Related
- [[Seasonal And Limited-Time Events]]
- [[Launch Metrics To Measure]]
- [[Session-Locked Saving And Retries]]
- [[DataStore Save Patterns]]
- [[Community Groups And Codes]]

## Sources
- https://create.roblox.com/docs/projects/update-games — restart only outdated, 1-60 minute delay, ServerRestartScheduled, config flags
- https://devforum.roblox.com/t/introducing-server-management/3941907 — Server Management page and options
- https://create.roblox.com/docs/production/analytics/retention — 2-4 week and 2-3 month update guidance
- https://create.roblox.com/docs/production/promotion/experience-events — 60-character update announcements, one per three days
- https://create.roblox.com/docs/production/publishing/badges — 5 free per day, 100 Robux after, 512x512 circle, AwardBadgeAsync and pcall
