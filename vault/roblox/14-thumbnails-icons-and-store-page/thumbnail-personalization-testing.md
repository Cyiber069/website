# Thumbnail Personalization And Testing

> Use Roblox's thumbnail personalization to find which art wins for which players, read its numbers correctly, and avoid resetting it before it learns.

## When to use
- Setting up Home page thumbnails for a public game.
- Reading the Thumbnail Performance table after an update.
- Planning what to test next and when to stop.

## Rules
1. Upload thumbnails on the Home Page tab (Creator Hub, the game's Places, Thumbnails) and activate between two and five. Why: personalization starts only with two or more active, and five is the maximum.
2. Upload a custom thumbnail before going public. Why: games with only the default thumbnail are not eligible for Home recommendation impressions.
3. Understand that personalization is a multi-armed bandit, not a classic A/B test: traffic starts evenly split and shifts hourly toward the thumbnail with higher qualified play-through rate for each user group. Why: you are not looking for one global winner, and a "loser" may still win for some players.
4. Judge thumbnails by qualified play-through rate (qPTR = qualified plays divided by Home impressions), then confirm with average playtime. Why: a thumbnail that wins clicks but loses playtime is clickbait that hurts your ranking signals.
5. Wait at least seven days, or until your next content update, before changing the active set. Why: Roblox staff warn that frequent restarts stop the model from finding the best performer.
6. Keep several thumbnails active even after one leads. Why: preferences shift and the model can only adapt if alternatives stay in rotation.
7. If one thumbnail clearly wins, wait a few days before removing the others. Why: Roblox staff advise this in case trends change.
8. Make each tested thumbnail a different concept, not a recolour. Why: near-identical thumbnails make differences too small to detect; vary gameplay, character, environment or motivation.
9. Change only one main idea per new thumbnail when you want to learn something specific, such as "face versus no face". Why: if two things change, you cannot tell which one mattered.
10. Expect weak signal under about 1,000 daily active users. Why: Roblox staff say smaller games may not see meaningful results.
11. Expect a temporary drop in qPTR when Home impressions surge, and do not react to it. Why: a wider audience converts less at first, and the rate settles as traffic normalises.
12. Read results after a few hours at the earliest, and decide only after several days that include a weekend. Why: stats appear after hours, but daily and weekend audiences differ.
13. Refresh the test set with each major update: retire the weakest, add two or three new concepts showing the new content. Why: Roblox recommends testing new thumbnails with updates and then holding steady until the next one.
14. Remember personalization covers the Home page only; set the Experience Detail Page images separately. Why: the detail page has its own tab and order, and players who arrive from search see it first.
15. Record every test in a simple log: dates, concepts, qPTR, playtime, winning segment. Why: patterns across tests tell you what your audience wants, which no single test does.
16. Use Roblox's in-game Experiments tools, not thumbnails, for testing gameplay or prices. Why: thumbnail tests measure the click, while in-game changes must be judged on retention and revenue.

## Checklist
- [ ] Two to five thumbnails active on the Home Page tab.
- [ ] Each active thumbnail is a distinct concept.
- [ ] No change to the active set in the last seven days, unless an update shipped.
- [ ] Decisions use qPTR and average playtime, not impressions alone.
- [ ] Detail page images set separately and ordered.
- [ ] Test log updated with dates and results.

## Examples

Reading the Thumbnail Performance table:

| Thumbnail | Impressions | qPTR | Avg playtime | Action |
| --- | --- | --- | --- | --- |
| A: shocked face + mythic pet | High | Highest | Normal | Keep |
| B: pet army | Medium | Middle | Highest | Keep, strong for engaged players |
| C: trading plaza | Low | Low | Low | Replace at next update |
| D: new zone | New | Too early | Too early | Wait a week |

Test log line:

```
2026-12-01 | Winter update | active: A, B, D(new) | retired C | note: D shows ice caves; check after weekend
```

## Related
- [[Thumbnail Composition And Small-Size Readability]]
- [[Seasonal Refreshes Of Store Art]]
- [[Store Art Policy And Clickbait Limits]]
- [[Launch Metrics To Measure]]
- [[Update Cadence]]

## Sources
- https://create.roblox.com/docs/production/publishing/thumbnails — Home Page and Experience Detail Page tabs, two or more active, metrics table, qPTR definition, results after a few hours, keep multiple active, test with updates.
- https://devforum.roblox.com/t/live-now-personalize-your-thumbnails-to-attract-more-users/3257233 — up to five active, even start then hourly reallocation, multi-armed bandit, under 1,000 DAU caveat, wait before removing others.
- https://devforum.roblox.com/t/5-tips-from-roblox-staff-to-get-the-most-out-of-thumbnail-personalization/3471689 — seven-day rule, avoid near-identical thumbnails, qPTR dip after surges, reported average lift.
- https://devforum.roblox.com/t/get-your-thumbnails-ready-for-thumbnail-personalization/3226599 — 1920x1080 spec and best practices for personalization.
- https://create.roblox.com/docs/discovery — custom thumbnail required for Home recommendations; play-through rate and playtime as ranking signals.
