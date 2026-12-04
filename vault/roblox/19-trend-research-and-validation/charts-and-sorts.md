# Reading Roblox Charts And Sorts

> Read each Charts sort for what it actually measures, so a ranking turns into the right conclusion about demand, growth or money.

## When to use
- Pulse is doing the daily scan of roblox.com/charts.
- Chief asks "is this genre hot or just big?"
- Picking which sort to watch for a given question (new hits, retention, revenue).

## Rules
1. Read the tooltip text of a sort before using it; each sort carries its own one-line definition in the page and in the API (`topicLayoutData.infoText`). Why: names like "Up-and-Coming" or "Hot" do not say what is ranked, the tooltip does.
2. Use Top Trending to find momentum: it ranks experiences by the largest relative increase in daily active users over the past week. Why: relative growth catches a 5k-to-40k game long before it reaches the top of absolute lists.
3. Use Up-and-Coming to find new hits: its definition is experiences published within the last 28 days, sorted by user growth. Why: it is the only standard sort that filters by age, which is exactly the copy-window question.
4. Use Top Playing Now only for size: it is sorted by concurrent users (CCU) right now. Why: it is dominated by years-old giants and tells you what is big, not what is rising.
5. Use Most Popular for daily-user scale, not live CCU. Why: it ranks by daily users, so it smooths out time-of-day swings that distort Top Playing Now.
6. Use Top Revisited as the retention list: it ranks by the proportion of users who come back after a week. Why: a genre that shows up here repeatedly has a loop that holds players, which is what Home ranking rewards.
7. Use Top Earning as the monetization list: it ranks by total Robux spent in the last 7 days. Why: it shows which loops convert, which a CCU list cannot.
8. Use Fun with Friends to find co-play genres: it ranks by the share of time spent in groups of friends. Why: co-play is a ranking signal on Home, so friend-heavy formats get extra lift.
9. Treat Top Rated with care: it needs both a high number and a high share of likes among games with at least 5,000 daily users. Why: like ratio alone is easy to inflate with like prompts and says little about scale.
10. Remember the eligibility floor on Most Popular, Top Revisited, Top Earning and Fun with Friends: at least 5,000 daily users, top 10% of daily actives, or top 30 most played. Why: a game below that floor is invisible on those lists however good its numbers are.
11. Use the genre trending sorts (Trending in Simulation, Obby & Platformer, Action, RPG, Party & Casual and others) when scouting a specific genre. Why: one big hit can crowd every other title off the global Top Trending list.
12. Set the device filter on purpose: the page defaults to the viewer's own device (computer for a desktop scraper), with options for entry-level phone, standard phone, tablet, console and VR. Why: phone and PC charts differ, and most players are on phones; see [[Designing For The Phone-First Player Base]].
13. Set the country filter on purpose and compare "all" with your target market. Why: a game trending only in one country (for example a local-language roleplay) is a weak signal for a global launch.
14. Do not expect personalization on Charts: Roblox staff say these sorts are the same for everyone and based on statistics. Why: Charts are a fair market view, unlike Home, which is personal.
15. Do not treat Charts as a traffic source to plan around: Roblox staff said Discover drew under 5% of overall traffic, while over 40% of surveyed users find games on YouTube or TikTok. Why: Charts are for reading the market; players arrive mostly through Home and social video.
16. Read the sorts as a sequence for one game: Up-and-Coming, then Top Trending, then Most Popular, then Top Revisited or Top Earning. Why: a game moving along that path is turning from a spike into a lasting hit.
17. Note when a game sits in Top Trending but never shows up in Top Revisited after 2-3 weeks. Why: that is a spike with weak week-one retention, so copying its theme is riskier than copying a game that retains.
18. Ignore the "isSponsored" entries when reading organic momentum. Why: sponsored slots are bought placement, not demand.
19. Expect sorts to change names and definitions; re-read the sort list (get-sorts) each week and log new or removed sorts. Why: Roblox has renamed and added sorts several times since 2024 ("Hot Right Now", "Top Playing Now", genre sorts).
20. Record a game's rank together with its CCU and the date, never the rank alone. Why: rank 10 on a Tuesday morning and rank 10 on a Saturday evening mean very different player counts.

## Checklist
- [ ] Each sort used in the report is named with its tooltip definition.
- [ ] Device and country filters are stated in the report.
- [ ] Sponsored entries are removed from momentum counts.
- [ ] New hits come from Up-and-Coming or Top Trending, not Top Playing Now.
- [ ] Retention claims cite Top Revisited, revenue claims cite Top Earning.
- [ ] Ranks are logged with CCU and a UTC timestamp.

## Examples
Sort definitions as returned by the explore API on 2026-12-04 (device=computer, country=all):

| Sort id | Question it answers |
| --- | --- |
| `top-trending` | Who grew fastest in daily users this week (relative)? |
| `up-and-coming` | Which games published in the last 28 days are growing? |
| `top-playing-now` | Who has the most CCU right now? |
| `most-popular` | Who has the most daily users (above the floor)? |
| `top-revisited` | Whose players come back after a week? |
| `top-earning` | Where are players spending Robux this week? |
| `fun-with-friends` | Where do friends play together most? |
| `top-rated` | Who has many likes and a high like share? |
| `top-paid-access` | Which paid-access games earn most per day? |
| `trending-in-<genre>` | Same as Top Trending, inside one genre |

Reading a live case: on 2026-12-04 a tycoon-style "snipe animals into your pen" game sat first on both Up-and-Coming and Top Trending at about 128k CCU, 20 days after its universe was created, with a 96% like share. Same day, Top Playing Now was led by Adopt Me!, Brookhaven and a months-old egg-stealing game: big, but not news.

## Related
- [[Roblox Public Game Data Endpoints]]
- [[Spotting A Trend Early]]
- [[Daily Market Study Routine]]
- [[Discovery And Recommendation Signals]]
- [[Retention Benchmarks For D1 D7 And D30]]

## Sources
- https://apis.roblox.com/explore-api/v1/get-sorts — live sort ids, filters and tooltip definitions (fetched 2026-12-04)
- https://apis.roblox.com/explore-api/v1/get-sort-content — live sort contents for top-trending, up-and-coming, top-revisited, top-earning, top-rated, top-playing-now
- https://devforum.roblox.com/t/testing-an-enhanced-discover-page-top-charts-and-new-sorts/2954676 — non-personalized sorts, country and device filters, Discover under 5% of traffic, 40% use YouTube/TikTok
- https://devforum.roblox.com/t/introducing-top-playing-now-on-charts/3529809 — Top Playing Now ranked by CCU, live globally
