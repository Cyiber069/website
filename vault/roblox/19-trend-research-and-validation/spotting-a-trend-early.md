# Spotting A Trend Early

> Tell a rising format from a one-day spike using growth rate, game age, copy count and social video, early enough to still ship into it.

## When to use
- Pulse flags a game climbing Top Trending or Up-and-Coming and Chief must decide if it is a trend.
- Writing the "why now" line of a game pitch.
- Checking whether a theme already peaked before committing build time.

## Rules
1. Define a trend as a mechanic or theme that is lifting several unrelated games, not one hit. Why: one hit can be a fluke of a creator video; three or more games from different creators rising on the same idea means players want the format.
2. Track every candidate as a time series: CCU at a fixed UTC hour, daily visits delta, like share and favourites, sampled at least once a day. Why: a single snapshot cannot show direction, and direction is the whole question.
3. Compute week-over-week growth of daily visits delta and of same-hour CCU. Why: Top Trending ranks by relative growth in daily users over a week, so this mirrors how Roblox itself sees momentum.
4. Weight growth by age: rapid growth in a game under 30 days old is a stronger trend signal than the same growth in a years-old game. Why: an old game rising usually means an update or event, while a new game rising means a new format is landing.
5. Check whether the rise came from an update, a holiday event or a creator video before calling it a trend. Why: event spikes such as limited-time admin events fade when the event ends; a format trend keeps growing between events.
6. Read the shape of the curve: steady daily gains across a full week beat one vertical jump. Why: a step that then flattens is usually a one-off push (video, ad burst), while compounding growth means Home is recommending it.
7. Require the game to hold at least 70% of its peak CCU 3-4 days after the peak before treating it as durable (rule of thumb). Why: spikes from one video typically collapse within days, while real hits plateau.
8. Use like share as a quality filter, not a trend signal: below about 75% likes on a growing game means players come but are unhappy (rule of thumb). Why: unhappy growth rarely retains, and Home ranking now leans on retention across day 1, days 2-7 and days 8-28.
9. Check whether the leader appears in Top Revisited within 2-3 weeks. Why: that sort measures week-one return; a format that never reaches it is a novelty, not a genre.
10. Count copies with keyword search on the core verb and noun (for example "throw X for Y", "steal a X") and log each copy's universe creation date and CCU. Why: the copy count and their dates tell you how far into the wave you are; see [[Copycat Waves And The Shipping Window]].
11. Treat a title pattern spreading across many games as the strongest early sign. Why: when "X for Animals", "Steal a X" or "+1 X" names multiply, many teams have independently seen the same demand.
12. Watch for remixes: a game that grafts a hot mechanic onto a new verb and climbs fast. Why: a remix succeeding shows the mechanic travels, which is a safer bet than copying one hit's theme.
13. Separate the theme (brainrot characters, eggs, animals) from the loop (steal from bases, throw for distance, grow and sell). Why: themes burn out fast while loops can be re-themed for months.
14. Check the loop against your genre playbooks before chasing it; see [[15 Genre Playbooks A]] and [[16 Genre Playbooks B]]. Why: a trend you cannot build well in the factory's normal build time is a trend you will miss.
15. Check device mix: run the same sort with the phone and computer filters. Why: a trend that only lives on PC is smaller than it looks, because most Roblox players are on phones.
16. Look for the trend in short-form video before it peaks on Charts: search TikTok and YouTube Shorts for the game name and the core verb, and count recent uploads by different creators. Why: Roblox staff report that over 40% of surveyed users find games through YouTube or TikTok, so video usually leads Charts.
17. Weigh many small creators above one big creator. Why: one big video makes a spike that fades, while dozens of small creators posting the same game means kids are sharing it themselves.
18. Note which moment the clips show (a rare pull, a steal, a huge number, a ragdoll fail). Why: the clip moment is what the audience wants, and your game must make that moment happen within the first minutes.
19. Check upload dates and view velocity, not lifetime views. Why: a 2-million-view video from last spring says nothing about this week.
20. Treat meme sources as fuel with a short shelf life: brainrot-style memes spread from TikTok into Steal a Brainrot and its many imitators. Why: memes give an instant audience but age fast, so the loop must stand on its own once the meme fades.
21. Cross-check with Roblox's own data surfaces weekly: Charts genre trending sorts and the search box autocomplete. Why: both reflect real player behaviour and are free.
22. Write every trend call as a dated note: format, leader game, age, growth, copy count, clip moment, verdict. Why: a log of calls lets Chief see later which signals predicted hits and tune the rubric.
23. Never treat a trend as permission to copy a game's art, name or code. Why: Roblox demotes experiences whose thumbnails, titles, descriptions or placefiles closely resemble existing ones, and owners of hits have sued replica makers.

## Checklist
- [ ] At least three unrelated games show the same format rising.
- [ ] Growth is measured week over week at a fixed hour, not from one snapshot.
- [ ] The cause of the spike (update, event, video, organic) is named.
- [ ] Leader's age, like share and Top Revisited status are recorded.
- [ ] Copy count with creation dates is logged.
- [ ] Short-form video check is done with upload dates.
- [ ] Theme and loop are written down separately.
- [ ] The call is saved as a dated trend note.

## Examples
Trend note format (Pulse writes one per candidate):

| Field | Example (observed 2026-12-04) |
| --- | --- |
| Format | Shoot or snipe animals from a distance, keep them in a pen for income |
| Leader | Snipe-for-animals tycoon, universe created 2026-11-14 |
| Size now | about 128k CCU, 26.6M visits, 96% likes |
| Sorts | 1st on Up-and-Coming and Top Trending |
| Copies | about 8 near-direct copies created 2026-11-20 to 11-30, most under 100 CCU |
| Theme vs loop | theme animals; loop = ranged catch, idle pen income, upgrade weapon, train stat |
| Clip moment | very long shot landing on a rare animal |
| Verdict | strong; window for a direct copy is closing, a remix of the loop is still open |

Signals that a spike is not a trend: one creator video, a single game with no copies after 10 days, CCU back under half of peak within 4 days, or likes under about 70%.

## Related
- [[Reading Roblox Charts And Sorts]]
- [[Copycat Waves And The Shipping Window]]
- [[Scoring Game Ideas]]
- [[Daily Market Study Routine]]
- [[Discovery And Recommendation Signals]]
- [[18 Marketing and Growth]]

## Sources
- https://apis.roblox.com/explore-api/v1/get-sorts — Top Trending, Up-and-Coming and Top Revisited definitions (fetched 2026-12-04)
- https://apis.roblox.com/search-api/omni-search — keyword search used to count copies and their dates (2026-12-04)
- https://devforum.roblox.com/t/testing-an-enhanced-discover-page-top-charts-and-new-sorts/2954676 — over 40% of surveyed users find games via YouTube or TikTok
- https://about.roblox.com/newsroom/2026/06/optimizing-discovery-great-games-reach-millions-players-roblox — 28-day lookback, day 1, 2-7 and 8-28 retention signals
- https://rowatcher.com/news/how-youtubers-and-tiktokers-move-the-charts-in-2026 — creator-driven spikes, brainrot meme origin, a 233-to-878 CCU jump within an hour of a creator promotion
- https://devforum.roblox.com/t/improving-user-experience-by-reducing-exposure-of-low-quality-content/3299107 — demotion of copycat thumbnails, titles, descriptions and placefiles
- https://www.thestar.com.my/tech/tech-news/2026/03/25/robloxs-hit-game-steal-a-brainrot-battles-its-many-imitators — hundreds of imitators, lawsuits against replica makers
