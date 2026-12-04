# Studio Test Modes

> Pick the Studio test mode that can actually prove or disprove the change you made, instead of trusting solo play for everything.

## When to use
- Choosing how to test a change before calling it done.
- Testing replication, remotes, data saving or purchases in Studio.
- Checking layout and input on phone, tablet, console and gamepad without hardware.
- Reproducing lag, packet loss or region-specific behaviour.

## Rules
1. Use Test (F5) for quick logic checks, Test Here to spawn at the camera, and Run (F8) for server-only systems with no avatar. Why: each mode answers a different question and Run skips character setup that can hide or cause bugs.
2. Use Server & Clients with at least 2 clients for anything that touches remotes, shared world state or other players; Studio supports up to 8 clients. Why: one client cannot show what replicates to someone else.
3. Keep Output open and read it colour by colour: blue lines are client output, green lines are server output. Why: the same error means different things on each side, and you need to know which script failed.
4. Treat every red error and every repeating warning from join to leave as a failed test. Why: one setup error often silently stops every later system in that script.
5. Use the client/server toggle during play to inspect both data models. Why: an instance created by a LocalScript exists only on that client, and a solo glance at Workspace will mislead you.
6. Use Pause and Step Forward (one 1/60 s tick) to inspect fast events like hit detection, but remember Heartbeat and PreRender callbacks keep firing while paused. Why: pausing is not a full freeze, so timing bugs can still progress.
7. Turn on the Network Simulator to add latency, jitter and packet loss before testing combat, trading or anything timing-sensitive. Why: Studio's zero-latency loopback hides double-click and race bugs that real phones on Wi-Fi hit constantly.
8. Use the Device Simulator for screen size, pixel density, on-screen keyboard and touch, and the Controller Emulator for gamepads and TV remotes. Why: they are the fastest way to catch layout and input gaps, though they do not slow your PC to phone speed.
9. Use the Player Emulator to test other locales, text elongation and regions, because region can change policy-related settings. Why: paid random items and some social features behave differently by region and you must see both states.
10. Use Team Test only for collaborator sessions and remember only one session runs at a time and ending it kicks everyone. Why: an agent ending a Team Test throws out the owner's playtesters mid-session.
11. Enable Studio access to API services only in a test copy or with a separate DataStore name. Why: Studio runs write to the same stores as live servers and can corrupt real player data.
12. Test data with an empty profile, a profile saved by the previous version, and by stopping the server while a player is inside. Why: these three cases exercise defaults, migration and the BindToClose path where most save bugs live.
13. Exercise every purchase with Studio's simulated purchases, including buying the same product twice quickly. Why: it is the only safe way to prove [[ProcessReceipt Idempotency]] before real Robux are involved.
14. Lower the streaming radius temporarily during a test run if the place uses streaming. Why: it surfaces client scripts that assume distant parts exist; see [[StreamingEnabled Setup]].
15. Name the modes used in every hand-off and state plainly what was not tested on real hardware. Why: the reader must know which claims are verified and which are assumed.

## Checklist
- [ ] The change was tested in the cheapest mode that could prove it wrong, plus Server & Clients with 2+ clients if it touches remotes or shared state.
- [ ] Output showed no errors or repeating warnings on server or clients.
- [ ] UI changes were viewed in the Device Simulator at a small phone size and rotated.
- [ ] Timing-sensitive features were retried with the Network Simulator on.
- [ ] Data tests used empty, old-version and shutdown-with-player cases on a test store.
- [ ] Each developer product was bought twice in a row in Studio and granted exactly once per purchase.
- [ ] The hand-off lists modes used and what was not verified on a device.

## Examples
| Question | Mode | Cannot prove |
| --- | --- | --- |
| Does the upgrade math work? | Test (F5) | Replication, real latency |
| Does the world tick with nobody in it? | Run (F8) | Anything player-driven |
| Can player B see player A's pet? | Server & Clients, 2 clients | Real device speed |
| Does the sell button sit under the jump button? | Device Simulator, small phone | Real thumb feel |
| Does the shop work with a gamepad? | Controller Emulator | Real TV distance and safe area |
| Does the sword double-hit on lag? | Network Simulator on | Real mobile network spikes |
| What do German players see? | Player Emulator | Translation quality |

## Related
- [[Automated Checks In Studio]]
- [[Multiplayer And Exploit Testing]]
- [[Playtest Checklist For PC And Phone]]
- [[DataStore Save Patterns]]
- [[Testing On Real Low-End Devices]]

## Sources
- https://create.roblox.com/docs/studio/testing-modes — test modes, client count, Output colours, pause behaviour, simulators, Team Test limits
- https://create.roblox.com/docs/performance-optimization/identify — Network Simulation and Studio measurement caveats
