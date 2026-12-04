# Testing On Real Low-End Devices

> Verify every release on at least one cheap Android phone, because Studio and the Device Simulator cannot show real phone speed, memory, heat or network.

## When to use
- Before every public release and major update.
- When the Performance dashboard shows crashes or low FPS on one platform.
- Choosing which test devices to buy or borrow.

## Rules
1. Own or borrow at least one low-end Android phone that matches your audience and make it the baseline for every release. Why: Roblox recommends a low-end baseline because most players are on modest hardware.
2. Add a spread of devices from different makers when possible; Roblox's example set mixes budget phones (Infinix, Motorola, Oppo), a budget tablet and one flagship. Why: GPU and memory behaviour differ by maker, and one phone hides vendor-specific issues.
3. Remember more than half of players use devices scoring 10,000 to 20,000 on Passmark. Why: that, not your development PC, is the speed class to design for.
4. Do not use fast handhelds or gaming PCs as performance evidence. Why: they are much faster than a mid-range phone; use them only for input and UX checks.
5. Use the Device Simulator only for layout and touch checks and label it that way. Why: it does not slow your computer to phone speed or limit memory.
6. Time the full join flow on the baseline phone from tapping Play to controlling the character, and treat more than a few seconds of waiting as a problem. Why: slow joins lose players before the game starts.
7. Open the Developer Console Memory tab on the phone and record total and category memory in the busiest area. Why: phone memory is shared with the OS and background apps, so desktop numbers are meaningless.
8. Turn on Performance Stats on the phone to watch FPS, memory and ping while playing. Why: it shows live numbers without stopping play.
9. Capture MicroProfiler dumps from the phone and analyse them on your computer. Why: only an on-device profile shows what is slow on that device.
10. Play 10 to 15 minutes of real gameplay and watch for a steady frame-rate decline. Why: that is thermal throttling and only appears in long sessions.
11. Test on mobile data or weak Wi-Fi as well as home Wi-Fi. Why: Studio's network simulation does not capture all real cellular jitter and loss.
12. Check touch targets, text size, icon clarity and contrast at arm's length on the smallest supported screen. Why: legibility problems only show at real size and distance.
13. Connect a Bluetooth controller mid-session and confirm the game switches prompts and stays playable. Why: input switching is a real phone behaviour that emulators rarely exercise.
14. Listen on the phone speaker and on headphones. Why: phone speakers lose bass and quiet sounds, so key audio cues can disappear.

## Checklist
- [ ] Baseline phone named and tested this release.
- [ ] Join-to-control time recorded on the baseline phone.
- [ ] Memory in the busiest area recorded from the on-device Developer Console.
- [ ] A 10 to 15 minute session showed stable frame rate.
- [ ] Mobile data or weak Wi-Fi test done.
- [ ] Text and buttons checked at arm's length on the smallest screen.
- [ ] Controller connect mid-session tested if gamepad is supported.
- [ ] Hand-off says which results came from real devices and which from the simulator.

## Examples
Device log for a release:

| Device | Join to control | FPS busiest area | Memory busiest area | 15 min trend | Notes |
| --- | --- | --- | --- | --- | --- |
| Budget Android, 3 GB RAM | 11 s | 42-55 | (record value) | Drops to ~35 after 9 min | Hub fountain particles in red frames |
| Mid-range iPhone | 5 s | 60 | (record value) | Stable | |
| Desktop | 3 s | 60 | (record value) | Stable | |

Action from this log: the budget phone throttles; profile the hub, cut fountain particles, retest the 15-minute run.

## Related
- [[Designing For The Phone-First Player Base]]
- [[Memory Budgets And Profiling Tools]]
- [[Graphics Quality Battery And Heat]]
- [[Playtest Checklist For PC And Phone]]
- [[Pre-Launch QA Gate]]

## Sources
- https://create.roblox.com/docs/performance-optimization/test-on-hardware — baseline device, example devices, Passmark range, handheld caveat, join time, throttling, network and UX checks
- https://create.roblox.com/docs/studio/microprofiler — capturing MicroProfiler data on mobile
- https://create.roblox.com/docs/studio/testing-modes — what the Device Simulator emulates
