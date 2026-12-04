# Designing For The Phone-First Player Base

> Design, budget and test for a mid-range Android phone first, because that is the device most of your players are holding.

## When to use
- Starting a new game and setting performance and UI targets.
- Deciding whether a feature, effect or map size is affordable.
- Explaining to the owner why a PC-only test is not enough.

## Rules
1. Treat phone as the primary platform: in 2024 about 80% of Roblox daily active users were on mobile, 17% on PC and 3% on console. Why: the typical player sees your game on a small touch screen.
2. Remember many players use more than one device, so PC and console must still work fully. Why: phone-first does not mean phone-only, and cross-device players expect the same game everywhere.
3. Pick a low-end Android phone as the baseline device, since Roblox's hardware testing guide puts Android at about 65% of a typical game's players. Why: an iPhone or flagship test hides the problems most players have.
4. Assume 2 to 4 GB of device RAM for most Android players; Roblox reports about 60% of Android players fall in that range. Why: memory, not frame rate, is what crashes these devices.
5. Set budgets on the baseline device before building content: frame rate in the busiest area, client memory, and join time. Why: a budget set after the map is built is a rewrite, not a budget; see [[Part Count And Performance Budgets]].
6. Design the HUD for a landscape phone first, then let it grow for tablet, PC and TV. Why: shrinking a desktop layout produces tiny buttons and clipped text; see [[Mobile-First HUD Zones]].
7. Make every action possible with touch alone, without a keyboard key or hover state. Why: a feature that needs a key or mouse hover does not exist for phone players.
8. Keep sessions friendly to interruptions: progress saves often, and returning after a phone call or app switch does not punish the player. Why: phone play happens in short, interrupted sessions.
9. Make AFK and idle states cheap to render, with few effects and no per-frame UI churn (rule of thumb). Why: simulator and idle players leave phones running for long periods, and heat and battery drain push them out.
10. Keep the first download small: a lean ReplicatedFirst, assets loaded when needed, and streaming on. Why: phones on mobile data load slowly and players leave before the game starts.
11. Make important information readable at arm's length on the smallest supported screen. Why: text sized on a monitor becomes unreadable on a 6-inch phone.
12. Check the Performance dashboard by platform after launch, and compare iOS and Android memory and crash charts. Why: averages hide a platform that is crashing.
13. Test on a real phone before every release, not only in the Device Simulator. Why: the simulator shows layout and touch but not phone speed, memory or heat; see [[Testing On Real Low-End Devices]].

## Checklist
- [ ] A named low-end Android baseline device is written in the project notes.
- [ ] Frame rate, memory and join-time budgets exist for that device.
- [ ] Every action works with touch only.
- [ ] The HUD was laid out on a landscape phone first.
- [ ] Idle/AFK screens are light on effects and UI updates.
- [ ] A real-phone test happened for this release.

## Examples
| Decision | PC-first thinking | Phone-first thinking |
| --- | --- | --- |
| Pet follow effects | Particles on every pet | Particles on equipped best pet only, toggle in settings |
| Shop | Hover tooltips | Tap to open a card with price and stats |
| Map | One huge open world | Streamed zones with a clear hub |
| Upgrades | Keyboard hotkeys | Big buttons near the right thumb |
| AFK mode | Same scene running full detail | Dimmed scene, effects off, counter still ticking |

## Related
- [[Touch Controls And Thumb Zones]]
- [[Memory Budgets And Profiling Tools]]
- [[Testing On Real Low-End Devices]]
- [[Mobile-First HUD Zones]]
- [[Part Count And Performance Budgets]]

## Sources
- http://www.pocketgamer.biz/80-of-roblox-users-are-on-mobile-contributing-46-of-robux-revenue/ — 2024 DAU split by platform
- https://create.roblox.com/docs/performance-optimization/test-on-hardware — Android share, RAM distribution, baseline device advice
- https://create.roblox.com/docs/production/analytics/performance — platform breakdowns in the Performance dashboard
- https://create.roblox.com/docs/performance-optimization/improve — lean ReplicatedFirst, loading assets on demand
