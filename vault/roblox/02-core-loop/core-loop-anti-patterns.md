# Core Loop Anti-Patterns

> Makes you spot and remove the common loop mistakes that make Roblox games feel empty, unfair, grindy or broken before players find them.

## When to use
- Reviewing a prototype or a game with weak retention.
- Before handing off a new loop or a balance change.
- Playtesters leave without saying why.

## Rules
1. Remove any loop where the best strategy is to stand still. Why: a game whose optimal play is no play loses active players first; see [[Idle Active And AFK Play]].
2. Remove upgrades that only change a hidden number. Why: invisible upgrades feel like no upgrade; make each one change something seen or heard.
3. Avoid a long first grind before any upgrade. Why: players who see no progress in the first minute leave before the loop teaches itself.
4. Avoid a dead stop: a moment where the current goal is done and nothing else is shown. Why: that moment is where most sessions end; see [[First Session Goal Ladder]].
5. Avoid walls where the next zone costs far more than the current zone pays in a reasonable session (rule of thumb: if a fresh tester cannot reach the next gate in one normal session, check the curve). Why: a sudden cost cliff reads as a pay wall even when it is not; see [[Cost Curves And Tuning]].
6. Do not let a single action pay so much that all other actions become pointless. Why: dominant strategies shrink the game to one button.
7. Do not stack many currencies in the first session; keep one soft currency until the core is learned. Why: each currency is something to teach, and confusion causes quits; see [[Soft And Hard Currencies]].
8. Do not make the loop require a walk longer than the action itself. Why: long walks between earn and spend make the loop feel like travel; add teleports or move the shop.
9. Do not make failure erase progress early in the game. Why: early losses feel unfair and new players leave instead of retrying.
10. Do not put the only fun behind a paywall or a pass. Why: offers should accelerate a loop that already works for free players, and free players who hit a wall leave before they can become payers; see [[Fair Offer Design]].
11. Do not use energy or stamina systems that stop the core action entirely. Why: they turn a willing player into a waiting one.
12. Do not trust the client with rewards, prices, damage or steal checks. Why: any client-decided outcome will be exploited within days of launch; see [[Server-Authoritative Remotes]].
13. Do not add new loops to fix a boring core. Why: secondary loops multiply the core's fun, so they also multiply its boredom; fix the verb first.
14. Do not copy a trend's surface (theme, names) without its working loop structure. Why: trend games succeed on their loop; a reskin without the loop gets clicks and no retention.
15. Do not ship pressure patterns aimed at kids: fake timers, guilt messages on exit, or gambling-like paid spins without odds. Why: they break Roblox policy and trust, and can get the game moderated; see [[Paid Random Items Compliance]].

## Checklist
- [ ] Active play beats idling.
- [ ] Every upgrade has a visible or audible effect.
- [ ] First upgrade within the first minute; no dead stops in the first session.
- [ ] No sudden cost cliffs at zone gates.
- [ ] One soft currency in the first session.
- [ ] No energy system blocks the core action.
- [ ] All outcomes decided on the server.
- [ ] No fake timers, exit guilt or paid spins without odds.

## Examples
| Symptom in playtest | Likely anti-pattern | Fix |
| --- | --- | --- |
| Tester AFKs near a pad | Idle beats active | Raise active reward, cap idle |
| "What do I do now?" after zone 1 | Dead stop | Show zone 2 gate and price earlier |
| Tester quits at first boss | Early failure erases progress | Keep progress, explain the loss |
| Only one button pressed all session | Dominant action | Lower its yield or add a decision |
| Tester asks what gems are for | Too many currencies | Hide second currency until later |

## Related
- [[Defining The Core Loop]]
- [[Idle Active And AFK Play]]
- [[Cost Curves And Tuning]]
- [[Fair Offer Design]]
- [[First Minute Retention And Failure Points]]
- [[Watching New Players Play]]

## Sources
- https://create.roblox.com/docs/production/monetization — fair discounts, no fake countdowns, no pushy language with minors.
- https://create.roblox.com/docs/production/game-design/core-loops — progression engine prevents a repetitive, shallow loop.
- https://gamedeveloper.com/design/the-pyramid-of-free-to-play-game-design — retention layers built on a working core.
