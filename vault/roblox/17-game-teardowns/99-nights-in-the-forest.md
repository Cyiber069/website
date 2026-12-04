# 99 Nights In The Forest Teardown

> Learn how a three-person team turned a game jam into a 14-million-player co-op survival hit, and copy its run structure, class meta loop and community habits.

## When to use
- Building a co-op survival, "survive N days" or light horror game.
- Designing a run with a base that grows, plus a permanent unlock layer between runs.
- Planning weekly updates, holiday events and community playtests.

## Rules
1. Start every run at a camp with one obvious job: keep the fire alive. Why: a campfire that needs fuel gives a brand-new player a clear first task and a safe place to return to at night.
2. Grow the safe area as the base upgrades, for example by revealing more of the map at each campfire level. Why: tying exploration to base level paces discovery and gives each upgrade a visible reward.
3. Use a scary mascot that never kills instantly and can be pushed back with a simple tool such as a flashlight. Why: the team wanted a frightening deer without losing younger players, and a counter-play tool turns fear into a skill.
4. Add side objectives that change the run, such as rescuing lost children that extend the day limit or boost progress. Why: optional rescues give skilled groups a goal beyond survival and create stories players retell.
5. Let rescued characters stay useful only if players keep investing, such as feeding them. Why: a small upkeep task gives the late run a reason to keep gathering after the base is safe.
6. Pay out the permanent currency at milestones and repeatable dungeons, not only at the end. Why: diamonds come from completing the run, badges and a repeatable cultist stronghold, so even failed runs feel like progress.
7. Spend the permanent currency on classes that change how a run plays, priced from cheap starter classes to expensive late ones. Why: Pocket Gamer lists classes from 10 to 600 diamonds, which gives every player a near goal and a far goal.
8. Design classes that depend on each other, such as hunters feeding cooks. Why: role interdependence makes groups talk and makes co-op feel necessary rather than optional.
9. Keep the run long but allow it to continue past the goal day. Why: a guide notes the run can keep going after day 99, which lets attached groups finish decorating instead of being cut off.
10. Run the hit and damage logic on the client for feel, then have the server verify and roll back rejected results. Why: the programmer chose this for responsiveness and reported it working smoothly about 99% of the time; server checks still stop cheating.
11. Keep part, vertex and instance counts low in every build. Why: the builder named mobile performance as the reason, and a co-op game lives or dies on phones.
12. Prototype in a short jam and only extend projects that are fun. Why: the game began as a week-long jam and became a three-month build from March to June 2025, far faster than the team's earlier six-month projects.
13. Mix a trending format with a proven reference and your own setting. Why: the team combined the "survive a number of days" trend with ideas from Dead Rails and a cozy forest theme.
14. Ship a strict weekly update and hold a short live session with players before it. Why: the team ran a 45-minute "Update Party" sandbox each weekend to talk with players, hand out items and find bugs.
15. Build holiday updates as multi-part events with their own currency, classes and limited items. Why: the three-part Halloween update added candy collection, new classes and a time-limited event store.
16. Watch players who do not know they are being watched and drop ideas that are not working. Why: the creators list unobserved playtesting and moving on quickly as their main lessons.
17. Grow systems step by step under load and fix what breaks. Why: the team scaled by testing until something failed and iterating, which is how they reached a 14 million peak.

## Checklist
- [ ] The first task (feed the fire) is visible within 10 seconds of spawning.
- [ ] Each base upgrade unlocks something the player can see.
- [ ] The main threat has a counter tool the player can find early.
- [ ] Permanent currency is earned during the run, not only at the end.
- [ ] Classes have at least one cheap and one aspirational price point.
- [ ] Client-predicted hits are verified on the server with rollback.
- [ ] A weekly update date and a pre-update community session are on the calendar.
- [ ] Builds meet the part and instance budgets for low-end phones.

## Examples
- First five minutes: spawn at camp with friends, pick up logs and drop them in the fire, grab a flashlight, see the missing-children board, and survive the first night near the fire.
- Core loop: gather fuel, food and materials, upgrade fire and crafting bench, survive the night. Meta loop: earn diamonds, buy and level classes, rescue all children, finish day 99.

| Element | What it does for the player | Copy for a small game |
|---|---|---|
| Campfire level | Safe zone and map reveal | One base object that gates map areas |
| Deer and flashlight | Fear with counter-play | One unkillable threat with a stun tool |
| Lost children | Optional run goals | Two or three optional rescues |
| Diamonds and classes | Reason to start another run | Five classes at rising prices |

## Related
- [[Horror And Co-op Survival Playbook]]
- [[Dead Rails Teardown]]
- [[Secondary And Meta Loops]]
- [[Update Cadence]]
- [[Seasonal And Limited-Time Events]]
- [[Watching New Players Play]]

## Sources
- https://devforum.roblox.com/t/creator-spotlight-the-story-behind-99-nights-in-the-forest/4036940 — team origin, jam to three-month build, design inspirations, scary mascot goal, client-side hits with server rollback, low part counts, 14M peak, weekly Update Party, Halloween update, lessons.
- https://allthings.how/99-nights-in-the-forest-how-to-rescue-and-befriend-all-four-kids/ — kid rescues extending the day limit, befriending and feeding, campfire map reveal, diamonds at day 99, continuing past day 99 (guide site).
- https://www.pocketgamer.com/roblox/99-nights-in-the-forest-classes — class prices from 10 to 600 diamonds and role interdependence.
