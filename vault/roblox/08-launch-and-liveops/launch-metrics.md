# Launch Metrics To Measure

> Track a small set of numbers in Creator Analytics and your own server events, read them top-down from onboarding to revenue, and let the weakest one pick the next task.

## When to use
- Before publishing: deciding which funnel, custom and economy events the game must log.
- During soft launch and after every update: reading the dashboards and choosing what to fix.
- Writing a status report on a live game for the owner.

## Rules
1. Read metrics in journey order: onboarding funnel, first-session bounce, session time, D1, D7, D30, payer conversion, ARPPU. Why: a leak early in the journey makes every later number meaningless.
2. Treat D1 retention as the first gate, D7 as the content-depth check and D30 as the live-ops check. Why: Roblox's own retention guidance ties D1 to the core loop and first-time experience, D7 to progression and variety, and D30 to updates and social systems.
3. Always read retention by cohort (first play date), never as a running total. Why: a cohort is a fixed group of new players, so a change shipped on a date shows up cleanly in the cohorts that joined after it.
4. Expect a temporary retention dip after any big influx of new players and do not react to one bad cohort. Why: Roblox notes a mass of new, less-targeted users retains worse; it recovers as traffic normalises.
5. Wait for D7 and D30 windows to close before judging a cohort; a cohort from day X has D7 data only on day X+7. Why: empty or partial recent points look like drops.
6. Log an onboarding funnel of 5-10 server-side steps with `AnalyticsService:LogOnboardingFunnelStepEvent(player, step, name)`, numbered 1, 2, 3 in the order every new player must pass them. Why: the funnel shows exactly which step loses the most players.
7. Log step 1 on `PlayerAdded`, then steps like first action, first reward, first upgrade, second area, first rebirth-scale goal. Why: Roblox recommends starting where you likely lose the most users, which is the first minute.
8. Validate any client-triggered funnel step on the server (step number within range, step not already logged) before logging it. Why: exploiters can fire your remote with any step number and pollute the funnel.
9. Use `LogFunnelStepEvent(player, funnelName, funnelSessionId, step, stepName)` for repeatable funnels such as shop open -> item viewed -> purchase prompt -> bought, with a fresh GUID per attempt; there is a limit of 10 funnels per game. Why: it shows where buyers drop out of the store flow.
10. Log every currency source and sink with `LogEconomyEvent` (flow type, currency, positive amount, ending balance, transaction type, optional SKU), for at most 5 currencies. Why: the economy dashboard then shows average wallet balance and whether sources outrun sinks.
11. Start with Roblox's default transaction types (IAP, TimedReward, Onboarding, Shop, Gameplay, ContextualPurchase) before inventing names. Why: consistent names keep dashboards comparable across your games.
12. Keep custom events under the 100-per-game limit by using one event name with custom fields (one `RollPet` event with a rarity field) instead of many names. Why: Roblox applies a much tighter cardinality limit to event names than to field values.
13. Send all analytics from the server through one `Analytics` module wrapped in `pcall`. Why: analytics events only count from the server in published games, and one wrapper lets the API change in one place.
14. Expect custom, funnel and economy charts to lag up to 24 hours. Why: events aggregate daily, so "no data" an hour after publish is normal, not a bug.
15. Open the game's Overview page weekly: it shows week-over-week change and compares D1 to similar games. Why: it is the fastest view of whether the last update helped.
16. Use similar-game benchmarks (available from 100+ DAU, updated daily) as rough context only. Why: Roblox says benchmarks are not a discovery signal and genre peers vary widely.
17. Watch the Acquisition dashboard's Home Recommendations tab for play-through rate and first-play bounce. Why: these are the signals Roblox ranks Home by; see [[Discovery And Recommendation Signals]].
18. Check the Performance dashboard after every update: client crash rate, out-of-memory exits, client and server frame rate, and server memory. Why: a crash spike after a release silently destroys D1 for that cohort.
19. Keep server memory under 50 percent of the server total (Roblox's guideline cites staying under about 3 GB) and look at the memory-by-server-age chart for steady climbs. Why: memory that grows with server age is a leak; see [[Memory Leaks And Profiling]].
20. Read the Insights panel for flagged large moves in DAU, new users and revenue before reading anything else. Why: it surfaces the change you need to explain.
21. Report every number with its date range, cohort size and source dashboard, and never quote a target you cannot source. Why: the owner decides on these numbers; invented benchmarks mislead.
22. Pair each weak number with a session of [[Watching New Players Play]]. Why: numbers say where players leave; watching says why.

## Checklist
- [ ] Onboarding funnel steps are defined, numbered in order and logged once per player from the server.
- [ ] Client-triggered steps are range-checked before logging.
- [ ] Every currency source and sink calls `LogEconomyEvent` with ending balance.
- [ ] Custom event names are few, with variation carried in custom fields.
- [ ] All analytics go through one `pcall`-wrapped server module.
- [ ] The weekly report names the weakest metric, its cohort size and date range, and the planned fix.
- [ ] Performance dashboard was checked for crash and memory changes after the last publish.

## Examples
Reading order for a weekly report:

| Order | Metric | Weak value points to |
| --- | --- | --- |
| 1 | Onboarding funnel | The step with the biggest drop; see [[First Reward Inside Thirty Seconds]] |
| 2 | First-play bounce (under 60 s) | Spawn view and first action; see [[Spawn Area And First View]] |
| 3 | Session time | Loop and pacing; see [[Session Pacing And Stopping Points]] |
| 4 | D1 / D7 / D30 | Return hook, progression depth, update rhythm |
| 5 | Payer conversion, ARPPU | Offer relevance; see [[Fair Offer Design]] |
| 6 | Crash rate, server memory | Code health; see [[Memory Leaks And Profiling]] |

```lua
--!strict
-- ServerScriptService/Server/Analytics.luau
local AnalyticsService = game:GetService("AnalyticsService")

local Analytics = {}
local MAX_STEP = 8
local logged: { [Player]: { [number]: boolean } } = {}

function Analytics.onboarding(player: Player, step: number, name: string)
	if step < 1 or step > MAX_STEP or step ~= math.floor(step) then return end
	local seen = logged[player] or {}
	logged[player] = seen
	if seen[step] then return end
	seen[step] = true
	pcall(AnalyticsService.LogOnboardingFunnelStepEvent, AnalyticsService, player, step, name)
end

function Analytics.source(player: Player, currency: string, amount: number, balance: number, kind: string, sku: string?)
	pcall(AnalyticsService.LogEconomyEvent, AnalyticsService, player,
		Enum.AnalyticsEconomyFlowType.Source, currency, amount, balance, kind, sku)
end

function Analytics.clear(player: Player)
	logged[player] = nil -- call from PlayerRemoving
end

return Analytics
```

## Related
- [[Soft Launch And Store Page]]
- [[Discovery And Recommendation Signals]]
- [[Update Cadence]]
- [[Cost Curves And Tuning]]
- [[Retention Principles For Roblox Games]]

## Sources
- https://create.roblox.com/docs/production/analytics — dashboards, watchlist, benchmarks from 100 DAU, not a discovery signal
- https://create.roblox.com/docs/production/analytics/retention — D1/D7/D30 definitions, cohorts, dip after influx, improvement advice
- https://create.roblox.com/docs/production/analytics/funnel-events — funnel signatures, 10 funnels, server-only, validation advice
- https://create.roblox.com/docs/production/analytics/economy-events — LogEconomyEvent arguments, 5 currencies, transaction types
- https://create.roblox.com/docs/production/analytics/custom-events — 100 custom events, cardinality, 24 h aggregation
- https://create.roblox.com/docs/production/analytics/performance — crash rate, memory guidance, frame rate
- https://create.roblox.com/docs/production/analytics/acquisition — acquisition sources and attribution metrics
