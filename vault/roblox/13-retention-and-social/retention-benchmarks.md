# Retention Benchmarks For D1 D7 And D30

> Read D1, D7 and D30 retention correctly, compare them against the right benchmarks, and know which part of the game to fix for each one.

## When to use
- Judging whether a launched game is healthy.
- Deciding what to work on next after a soft launch.
- Comparing cohorts before and after an update.

## Rules
1. Use Roblox's definitions: D1 is the share of new users who return the day after their first visit, D7 return on day 7, D30 on day 30, grouped by the date of first play. Why: mixing definitions makes numbers from different tools look better or worse than they are.
2. Remember that cohort data arrives late: a cohort's D7 appears seven days after its first-play date and its D30 thirty days after. Why: judging an update on D30 the next day reads an old cohort, not the change.
3. Compare your numbers against the benchmark set on the Experience Overview, toggling between similar experiences and your genre, not against one universal target. Why: a good obby D1 and a good roleplay D1 differ, and Roblox's scorecard colours your KPIs against that peer group.
4. Treat the common "aim for 20 to 25% D1" as a folk rule of thumb, not a Roblox figure. Why: it circulates on forums without a source, and genre ranges published by third parties are also unsourced estimates.
5. Fix D1 first by improving the core loop, the first-time experience and performance on every device. Why: Roblox's retention guide ties D1 to those three, and no later system saves a game players quit on day one.
6. Get players to the fun within the first five minutes. Why: Roblox's guide names five minutes as the target, and every minute before the fun is lost D1; see [[First Reward Inside Thirty Seconds]].
7. Fix D7 with progression that has clear short and long goals, content variety and balanced difficulty. Why: Roblox's guide ties D7 to players seeing a path ahead, and daily systems such as [[Daily Rewards Streaks And Playtime Gifts]] give that path a daily rhythm.
8. Fix D30 with regular updates and social systems such as trading, parties, guilds, PvP, tournaments and leaderboards. Why: Roblox's guide names these as the D30 levers, because content runs out and relationships do not.
9. Judge a change on cohorts of new users who joined after it, compared with cohorts just before it. Why: whole-game averages mix old and new players and hide whether the change helped.
10. Wait for a meaningful cohort before drawing conclusions, as a rule of thumb at least a few hundred new users per cohort. Why: small cohorts swing wildly from day to day.
11. Read retention together with 7-day playtime per user, 7-day conversion and 7-day and 30-day revenue per user from cohort analytics. Why: a change that lifts D1 but cuts playtime or spending can still hurt the game.
12. Watch performance metrics (crashes, frame rate, errors) beside D1, especially on phones. Why: Roblox lists performance as a D1 lever, and a crash on a low-end phone looks like a design problem in retention data; see [[12 Mobile and Performance]].
13. Break retention down by acquisition source (Home Recommendations versus Other, such as external links and ads) on the Retention page before reacting to a drop. Why: Roblox notes a drop can come from a shift in traffic mix rather than a worse game.
14. Do not chase retention numbers with dark patterns such as punishing streak loss or fake urgency. Why: they can lift a metric briefly while damaging trust, and they break Roblox rules; see [[Fair Offer Design]].

## Checklist
- [ ] Retention is read with Roblox's day definitions and cohort timing.
- [ ] Numbers are compared with similar-experience benchmarks in Analytics.
- [ ] Any fixed target in a report is labelled a rule of thumb.
- [ ] The next task targets the weakest of D1, D7 or D30 with the matching lever.
- [ ] Changes are judged on cohorts that joined after them.
- [ ] Playtime, conversion and revenue per user are checked alongside retention.
- [ ] Performance on phones was checked before blaming design.

## Examples
| Weak metric | Likely cause | First thing to try |
| --- | --- | --- |
| D1 | Slow or confusing first session, poor phone performance | Shorten time to first reward; fix crashes and frame rate |
| D7 | No visible goals beyond the first hour | Add a goal ladder, daily rewards, a rebirth preview |
| D30 | Content runs out; nobody to play with | Ship a content update; add trading, clans or weekly boards |

- Worked case (hypothetical): a tycoon has healthy D1 but weak D7, and session data shows players buy every visible upgrade within two sessions. The fix to test is a longer goal (a rebirth and a second floor), judged on the cohorts that join after it ships.

## Related
- [[Launch Metrics To Measure]]
- [[Retention Principles For Roblox Games]]
- [[First Session Goal Ladder]]
- [[Live Events And Limited-Time Content]]
- [[Update Cadence]]

## Sources
- https://create.roblox.com/docs/production/analytics/retention — D1, D7, D30 definitions, cohort timing, cohort metrics, levers for each stage, five-minute fun target
- https://devforum.roblox.com/t/analytics-view-retention-by-acquisition-source-and-select-your-benchmark-set/4010157 — retention by acquisition source, similar-experience and genre benchmark sets
- https://rowatcher.com/news/retention-benchmarks-by-roblox-genre-what-good-actually-looks-like — the folk 20 to 25% D1 rule and unsourced genre ranges
