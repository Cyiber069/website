# Discovery And Recommendation Signals

> Earn Home recommendations the way Roblox says it ranks games: strong play-through, low first-play bounce, and players who come back on more days.

## When to use
- Deciding what to improve when new-user traffic is flat.
- Choosing thumbnails, titles and the first 3 minutes of play.
- Explaining to the owner why a game gets or loses Home impressions.

## Rules
1. Optimise for long-term retention, not clicks. Why: Roblox states its recommendation goal is to promote games with strong long-term retention.
2. Know the two stages: retrieval picks candidate games for a user, ranking orders them. Why: ads, search, curation and friends can get a game retrieved, but ranking on Home uses only engagement and retention from players who arrived via Recommended for You.
3. Treat play-through rate, first-play bounce and play days per user as the most important signals. Why: Roblox lists these as the top tier for Home ranking.
4. Attack first-play bounce in two windows: under 60 seconds and 61-180 seconds. Why: Roblox measures both, so the spawn view and the first reward each have to land; see [[First Reward Inside Thirty Seconds]].
5. Grow play days per user across D1, D2-7 and D8-28, not just session length. Why: returning on more days ranks higher than one long session.
6. Do not stretch sessions artificially; playtime per user is capped at 60 minutes per user, per game, per day for ranking. Why: forced AFK time adds nothing past the cap and annoys players.
7. Design for intentional co-play (friends joining each other, trading, carrying). Why: co-play days per user is an "important" tier signal.
8. Count monetization as a secondary signal: spend days and Robux per user matter less than retention. Why: aggressive selling that hurts D1 costs more ranking than it earns.
9. Remember signals are averaged over organic Recommended for You arrivals. Why: a burst of ad or YouTube traffic does not directly move ranking signals; the Home-arrived players must enjoy it.
10. Use thumbnail personalization with up to 5 distinct thumbnails and leave a test running at least 7 days. Why: Roblox staff say frequent restarts stop the system finding the best performer.
11. Make thumbnail variants genuinely different (gameplay, characters, environment, motivation). Why: near-identical variants teach the system nothing.
12. Refresh thumbnails with each content update to show the new feature, never clickbait. Why: clickbait can trigger low-quality warnings and raises bounce.
13. Write metadata in natural language that matches what people search ("pet hatching simulator"). Why: search is semantic and matches natural-language queries to games.
14. Check the Creator Dashboard for reduced-exposure banners after each publish. Why: Roblox flags quality or metadata problems there, and they cut impressions until fixed.
15. Use Experience Events, notifications and Today's Picks style surfaces as extra entry points, not substitutes. Why: they bring players back, but ranking still depends on what those players do next.
16. Diagnose a traffic drop in this order: impressions, play-through rate, bounce, D1. Why: each failure has a different fix (thumbnail, title, opening, loop).

## Checklist
- [ ] Custom thumbnails are live, with 2-5 distinct variants in personalization.
- [ ] First 60 seconds give the player a visible action and reward.
- [ ] A reason to return tomorrow is shown before the first session ends.
- [ ] Some feature rewards playing with friends.
- [ ] Title and description use plain words players would search.
- [ ] No reduced-exposure banner is showing on the dashboard.
- [ ] Home Recommendations tab was read for play-through and bounce this week.

## Examples
Signal tiers as Roblox described them, with what to build:

| Tier | Signal | Build to move it |
| --- | --- | --- |
| Most important | Play-through rate | Thumbnail and title that match the game |
| Most important | First-play bounce (0-60 s, 61-180 s) | Instant action, first reward, clear goal |
| Most important | Play days per user | Daily rewards, timed growth, updates |
| Important | Playtime per user (60-min cap) | A loop that holds, not AFK traps |
| Important | Co-play days | Friend boosts, trading, carry mechanics |
| Other | Spend days, Robux per user | Fair offers that fit the loop |

A garden game where crops ripen while offline and shops restock on a timer scores well on play days per user, because players return several times a day to check; that rhythm matters more to ranking than one long session.

## Related
- [[Launch Metrics To Measure]]
- [[Soft Launch And Store Page]]
- [[Sponsored Ads And Ad Credits]]
- [[Retention Principles For Roblox Games]]
- [[13 Retention and Social]]
- [[14 Thumbnails Icons and Store Page]]

## Sources
- https://create.roblox.com/docs/discovery — surfaces, retrieval and ranking, signal tiers, 60-minute cap, metadata guidance
- https://create.roblox.com/docs/production/analytics/acquisition — acquisition sources, Home recommendations tab
- https://devforum.roblox.com/t/5-tips-from-roblox-staff-to-get-the-most-out-of-thumbnail-personalization/3471689 — up to 5 thumbnails, 7-day tests, distinct variants, no clickbait
