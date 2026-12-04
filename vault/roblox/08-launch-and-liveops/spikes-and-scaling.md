# Handling Spikes And Declines

> When a game suddenly takes off, protect saves and servers first and ship content fast; when it fades, diagnose the funnel before deciding to fix, pivot or let it go.

## When to use
- Concurrent players jump far above normal (a YouTuber video, a trend, Home featuring).
- New users or D1 fall for several days in a row.
- Deciding whether to keep investing in a live game.

## Rules
1. In a spike, check saves first: DataStore errors in the console, budget throttling, and session-lock conflicts. Why: a data loss bug at 10x players creates 10x permanent damage.
2. Confirm the save code scales with per-server budgets (standard reads and writes are 60 + 40 per player per minute) and the experience-wide budgets. Why: an autosave that was fine at 50 CCU can throttle at 50,000; see [[Session-Locked Saving And Retries]].
3. Watch server memory and server frame rate per server age during the spike. Why: leaks that took days to matter now fill servers faster as they stay full.
4. Turn off non-essential features through a config flag rather than hot-patching code under load. Why: a flag flip is instant and reversible.
5. Fix only crash, save and exploit bugs during the first 48 hours, then ship a content update. Why: rule of thumb, the spike cohort needs a stable game first and a reason to come back second.
6. Keep MemoryStore and MessagingService use within their per-user quotas and add backoff on throttling. Why: cross-server features are the first to break at scale; see [[MessagingService And MemoryStore]].
7. Add a moderation and exploit watch: log suspicious economy jumps and review the top of every leaderboard. Why: popular games attract exploiters, and a cheated leaderboard drives honest players away.
8. Tune server size for the map and phone performance, not for maximum crowd. Why: overfull servers lower frame rate on low-end phones, the bulk of the audience; see [[12 Mobile and Performance]].
9. Ride the spike with what players came for: if a video featured a mechanic, extend that mechanic first. Why: new players arrive with a specific expectation.
10. Post codes and the next update date in game during a spike. Why: it converts curious one-time visitors into returning players.
11. In a decline, read Acquisition before blaming the game: did impressions fall, or play-through, or D1? Why: falling impressions with steady D1 needs new hooks and thumbnails, falling D1 needs game fixes.
12. Compare the decline's start date with your last publish and with Roblox platform update annotations on the Performance dashboard. Why: a regression you shipped and a platform change need different responses.
13. Check whether the genre itself is cooling by looking at peer games' public stats. Why: a trend fading platform-wide cannot be fixed by a balance patch.
14. Run one focused rescue cycle: fix the biggest funnel drop, refresh thumbnails, ship an event, then measure two weeks of cohorts. Why: several half-fixes at once give no signal.
15. Retire a game deliberately if rescue fails: keep servers up, stop paid traffic, and reuse its systems in the next game. Why: the factory's value is in reusable modules; see [[Build Order From Prototype To Launch]].

## Checklist
- [ ] Save error rate and DataStore throttling were checked within the first hour of a spike.
- [ ] Server memory and frame rate per server age were reviewed.
- [ ] Non-essential features can be switched off by flag.
- [ ] Leaderboard top entries and economy outliers were reviewed.
- [ ] Codes and next update date are visible in game.
- [ ] A decline report names which stage fell (impressions, play-through, D1) and the date it started.

## Examples
Spike triage, first day:

| Hour | Do |
| --- | --- |
| 0-1 | Saves, crash rate, server memory, DataStore throttling |
| 1-4 | Flag off anything unstable, review exploit logs |
| 4-24 | Post codes, announce next update, small hotfixes only |
| 24-72 | Content update extending the featured mechanic |

Decline diagnosis:

| What fell | Likely cause | First fix |
| --- | --- | --- |
| Impressions | Ranking signals, trend fading | New thumbnails, event, update headline |
| Play-through | Thumbnail/title stale or misleading | Thumbnail personalization test |
| D1 | Opening or a regression | Funnel, last update diff |
| D7/D30 | Out of content | Next tier, rebirth, social feature |

## Related
- [[Launch Metrics To Measure]]
- [[Discovery And Recommendation Signals]]
- [[Update Cadence]]
- [[Memory Leaks And Profiling]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/cloud-services/data-stores/error-codes-and-limits — per-server and experience-wide DataStore budgets
- https://create.roblox.com/docs/cloud-services/memory-stores — MemoryStore quotas and backoff
- https://create.roblox.com/docs/production/analytics/performance — server memory by age, platform update annotations
- https://create.roblox.com/docs/production/analytics/acquisition — acquisition sources and play-through
