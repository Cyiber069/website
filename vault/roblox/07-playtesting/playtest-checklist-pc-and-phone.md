# Playtest Checklist For PC And Phone

> Run this fixed list on a desktop window and a small phone layout before every hand-off, and record pass, fail or not-tested for each line.

## When to use
- Before handing off any feature, fix or content update.
- Before publishing a new place version.
- After a change to input, UI, data or monetization code, even a small one.

## Rules
1. Run the whole list twice: once with a fresh profile and once with an existing profile from the previous version. Why: onboarding bugs hide behind saved progress and migration bugs hide behind empty data.
2. Run it on a desktop window and on a small phone layout every time, not only the device the change was "for". Why: fixes for one input method regularly break the other.
3. Time from join to control of the character and from control to first reward; the first reward should land inside 30 seconds. Why: this is the onboarding target in [[First Reward Inside Thirty Seconds]].
4. Confirm one clear objective is on screen at every moment in the first five minutes and no purchase prompt appears before the first upgrade. Why: early prompts read as pushy and kill first-session trust.
5. On phone, complete every action with touch alone and confirm no game button sits under the thumbstick, jump button or top bar. Why: a feature that needs a key does not exist for most of the audience; see [[Touch Controls And Thumb Zones]].
6. On PC, complete every action with mouse and keyboard and check that key hints appear only for keyboard users. Why: showing "Press E" to a phone player is a dead instruction.
7. If gamepad is supported, open, navigate and close every menu with the stick and A/B only. Why: a menu that cannot be closed by controller traps console players.
8. Check text legibility and clipping at the small phone size, using the longest currency value the economy can produce. Why: "1.25Qd" fits where "1,250,000,000,000,000" does not, and late-game numbers break HUDs.
9. Earn, spend, upgrade and rebirth once each and compare totals with the config values. Why: display and server values drift apart when formatting or multipliers are applied in two places.
10. Tap buy and claim buttons rapidly about 10 times and confirm only the intended number of grants. Why: double-grant bugs are the most common free-currency exploit; see [[Rate Limiting Client Requests]].
11. Leave and rejoin, then stop the server with a player inside, and confirm progress is intact both times. Why: these are the two save paths players hit every day.
12. With 2 clients, confirm each sees the other correctly and a late joiner sees the current world state. Why: most replication bugs need a second player to appear.
13. Buy each pass and product in Studio's simulated purchase flow and confirm a pass bought mid-session applies without rejoining. Why: players who pay and see nothing ask for refunds and leave bad ratings.
14. Walk and teleport across the whole map with Output open and the busiest area loaded, and watch frame rate and memory against the budget. Why: missing-instance errors and frame drops show up at edges and hubs; see [[Part Count And Performance Budgets]].
15. Record any failure with numbered reproduction steps in the format from [[Pre-Launch QA Gate]]. Why: "shop broken" cannot be fixed; "step 3 fails" can.

## Checklist
- [ ] Every rule above has a recorded result for both desktop and small phone.
- [ ] Fresh-profile and existing-profile runs were both done.
- [ ] Join-to-control and control-to-first-reward times are recorded.
- [ ] Rapid-tap test produced no extra grants.
- [ ] Rejoin and server-stop saves both kept progress.
- [ ] Two-client and late-join checks passed.
- [ ] Every failure has numbered repro steps.
- [ ] The report names device presets and test modes, and says what was not tried on a real phone.

## Examples
Result table to paste into a hand-off:

| Check | Desktop | Small phone | Notes |
| --- | --- | --- | --- |
| First reward under 30 s | Pass (14 s) | Pass (19 s) | Phone slower: walk to node |
| Touch-only actions | n/a | Fail | Rebirth needs R key; repro in bug list |
| Rapid tap x10 on Claim | Pass | Pass | 1 grant each |
| Server stop with player inside | Pass | Pass | |
| Gamepad menus | Not tested | Not tested | No gamepad support planned |

## Related
- [[Studio Test Modes]]
- [[Watching New Players Play]]
- [[Pre-Launch QA Gate]]
- [[Mobile-First HUD Zones]]
- [[Testing On Real Low-End Devices]]

## Sources
- https://create.roblox.com/docs/studio/testing-modes — modes and simulators used to run the checklist
- https://create.roblox.com/docs/performance-optimization/test-on-hardware — touch, text and input-switch checks on devices
- https://create.roblox.com/docs/production/publishing/adaptive-design — every action on touch, gamepad and keyboard; prompts matching active input
