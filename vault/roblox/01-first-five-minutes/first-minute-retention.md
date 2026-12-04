# First Minute Retention And Failure Points

> Makes you measure where new players leave in the first minutes, compare against real Roblox benchmarks, and remove the failure states that cause early quits.

## When to use
- Instrumenting a new game before launch.
- Reading the onboarding funnel and D1 retention after launch.
- Designing deaths, losses, theft or other failure in the first minutes.

## Rules
1. Log every onboarding step with `AnalyticsService:LogOnboardingFunnelStepEvent` from the server, starting with step 1 in `PlayerAdded`. Why: funnel events only count from the server in published games, and the funnel starts at the first step logged.
2. Number steps in play order and keep each step a single completed action, such as "Planted first seed". Why: the funnel chart shows drop-off between consecutive steps, so vague steps hide where players leave.
3. Validate step numbers on the server and log each step once per player. Why: only the first instance counts, while repeats still use the analytics rate limit.
4. After changing steps, read the funnel only from a date after the change. Why: Roblox flags renamed steps and mixed date ranges give misleading drop-off.
5. Fix the single largest step drop first, then re-measure. Why: Roblox's own Plant example shows one step losing 70% of players, and one fix there beats ten polish fixes elsewhere.
6. Judge D1 against real numbers: GameAnalytics' 2026 Roblox report puts median D1 at about 10% and the top 1% of games at about 22%, for games over 1M monthly users. Why: comparing against made-up targets leads to wrong conclusions about whether onboarding works.
7. Use the Analytics dashboard's similar-experience benchmarks (50th to 90th percentile range) as your primary comparison. Why: they compare you with games in your genre, which matters more than a platform-wide average.
8. Aim for the fun to start within five minutes of entering, and far sooner for simple genres. Why: Roblox's retention docs recommend getting users to the fun in five minutes or less.
9. Treat session length as context, not a target: the same report puts median game session length near 10 minutes and the top 1% around 21 minutes. Why: a first session far shorter than your genre's norm points to an onboarding leak.
10. Make the first minutes failure-free: no deaths, no theft, no losing currency until the player has completed the core loop several times. Why: losing before understanding reads as unfair and players leave rather than retry.
11. In steal or PvP games, give new players a protected window, such as Steal a Brainrot's 30-second base lock on join that can then be re-locked for longer. Why: having your first unit stolen within a minute is a reason to quit, not to play.
12. When failure is introduced, show why it happened and what to do next in one line, and keep most progress. Why: a clear cause turns failure into a lesson instead of a loss.
13. Watch for silent failures: the player stands still, walks in circles or opens menus repeatedly; log "idle for N seconds before step X" as an analytics event. Why: confusion rarely shows up as a death, it shows up as stillness.
14. Make sure the opening works on a low-end phone with slow load, since a crash or a 30-second black screen is the most common invisible failure. Why: Roblox's retention guidance tells creators to monitor crashes, frame rate and errors across devices with each update; see [[12 Mobile and Performance]].
15. Test the first five minutes with fresh players who have never seen the game, and watch without helping. Why: the developer cannot unsee the solution, so only new eyes find the confusing step; see [[Watching New Players Play]].

## Checklist
- [ ] Every onboarding step is logged once, from the server, numbered in order.
- [ ] Step 1 fires on PlayerAdded.
- [ ] The largest funnel drop has been identified and has an owner.
- [ ] D1 is compared against dashboard benchmarks, not a guess.
- [ ] No death, theft or loss can happen before the core loop is learned.
- [ ] Idle-before-step events are logged.
- [ ] The opening was tested on low-end phone emulation and by a fresh player.

## Examples
Reference numbers (GameAnalytics 2026 Roblox report, games over 1M MAU, Aug 2025 to Jul 2026):

| Metric | Median | Top 1% |
| --- | --- | --- |
| D1 retention | 10.3% | 22.2% |
| D7 retention | 1.6% | 9.1% |
| D30 retention | 0.5% | 4.7% |
| Game session length | 9.8 min | 21.1 min |

Note: this sample is large games only; small games and your genre may differ. Use the in-dashboard benchmark for your genre where available.

Funnel step design for a garden game:

| Step | Name |
| --- | --- |
| 1 | Joined |
| 2 | Bought first seed |
| 3 | Planted first seed |
| 4 | Harvested first crop |
| 5 | Sold first crop |
| 6 | Bought second seed type |
| 7 | Unlocked first gear |

## Related
- [[First Reward Inside Thirty Seconds]]
- [[Launch Metrics To Measure]]
- [[Watching New Players Play]]
- [[Playtest Checklist For PC And Phone]]
- [[Core Loop Anti-Patterns]]

## Sources
- https://create.roblox.com/docs/production/analytics/funnel-events — server-only logging, step behaviour, 180-day expiry, Plant 70% drop example.
- https://create.roblox.com/docs/production/analytics/retention — D1/D7/D30 definitions, fun in five minutes or less, monitoring crashes and frame rate.
- https://gamedevreports.substack.com/p/gameanalytics-key-roblox-and-roblox — GameAnalytics 2026 Roblox benchmarks for retention and session length.
- https://devforum.roblox.com/t/analytics-similar-experience-benchmarks-broader-access/2210285 — similar-experience benchmark ranges.
- https://allthings.how/steal-a-brainrot-roblox-efficient-stealing-events-and-rebirths — Steal a Brainrot base lock on join and relock timing.
