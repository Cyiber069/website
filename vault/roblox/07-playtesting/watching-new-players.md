# Watching New Players Play

> Put the build in front of someone who has never seen it, say nothing, and fix the earliest point where they hesitate.

## When to use
- Before launch and after any change to the first five minutes.
- When analytics show a drop-off but not the reason.
- When the team disagrees about whether something is "obvious".

## Rules
1. Use a tester who has never seen the game, on a fresh profile. Why: prior knowledge or saved progress hides exactly the problems you are looking for.
2. Run at least some sessions on a phone, since about 80% of Roblox daily users were on mobile in 2024. Why: the typical player meets your game on a small touch screen, not a monitor.
3. Say only "play as you normally would and say what you are thinking", then stay silent. Why: any hint you give is one the real player will never get.
4. Do not rescue a stuck tester; note how long they are stuck and whether they recover or quit. Why: in public nobody rescues them, they just leave.
5. Use a short neutral script for think-aloud sessions and ask the same questions in the same order every time. Why: improvised questions lead the tester and make sessions impossible to compare.
6. Keep a timestamped log with columns for time, what happened and a type (wayfinding, UI, reward, bug). Why: types reveal which area fails most and timestamps let you match video later.
7. Record time to first action, first reward, first upgrade and first purchase prompt seen. Why: these map directly to [[First Session Goal Ladder]] targets.
8. Note every tap on something that is not interactive and every miss on something that is. Why: both are signals the art or UI is lying about what can be pressed.
9. Treat every question asked out loud as a missing signal in the world or UI. Why: if they had to ask, the game did not tell them.
10. Note the moment attention drifts and what happened just before it. Why: boredom points mark where the loop runs out of next goals.
11. After the session, ask only "What was the game about?" and "What would you do next?" Why: if the answers do not match your loop and next goal, the design is not communicating them.
12. Fix the earliest problem first and change one thing at a time. Why: later problems are only seen by players who survive the earlier ones.
13. Retest each fix with a different fresh tester, and treat an issue seen by several separate testers as a pattern. Why: a used tester is no longer fresh, and one person's taste is not a trend.
14. When no human is available, an agent may play from an empty profile on phone emulation and log a timeline, but must label it "agent self-test". Why: self-testing finds bugs but is not evidence of what real players understand.

## Checklist
- [ ] At least one fresh tester (or labelled agent self-test) played on a phone-sized layout.
- [ ] A timestamped observation log exists with types.
- [ ] Times to first action, reward, upgrade and purchase prompt are recorded.
- [ ] The two closing questions were asked and answers written down.
- [ ] The earliest point of confusion has a change made or proposed.
- [ ] Evidence type (human tester or agent self-test) is stated.

## Examples
| Time | What happened | Type |
| --- | --- | --- |
| 0:08 | Walked away from the glowing first node toward the shop | Wayfinding |
| 0:31 | Tapped the cash counter expecting a shop | UI |
| 0:52 | First sell; smiled, said "oh, that's a lot" | Reward |
| 2:40 | Asked "what do gems do?" | Missing signal |
| 4:10 | Started spinning the camera, stopped clicking | Attention drift |

Fix order from this log: the 0:08 wayfinding problem comes first (a path or arrow to the node), then the counter at 0:31, because both happen before the first reward.

## Related
- [[Kid Playtester Perspective]]
- [[Tutorial-Less Onboarding]]
- [[First Reward Inside Thirty Seconds]]
- [[Playtest Checklist For PC And Phone]]
- [[Launch Metrics To Measure]]

## Sources
- https://create.roblox.com/docs/education/developer/beta-testing-experiences — think-aloud sessions, neutral scripts, tracking onboarding drop-off
- http://www.pocketgamer.biz/80-of-roblox-users-are-on-mobile-contributing-46-of-robux-revenue/ — 80% of 2024 DAU on mobile
- https://devforum.roblox.com/t/guide-effectively-qa-testing-your-roblox-experience/2199838 — less experienced testers play more like regular players
