# Pre-Launch QA Gate

> Use one fixed gate before any public release: every critical bug fixed, every check recorded, publishing requirements met, and bug reports written so anyone can reproduce them.

## When to use
- Before making a game public or opening it to all ages.
- Before publishing any update that changes data, monetization or onboarding.
- When writing or triaging bug reports from testers or players.

## Rules
1. Write every bug report with a one-line title, numbered steps to reproduce, expected result, actual result, device and input type, build or place version, and server and client logs. Why: a developer who cannot reproduce a bug cannot fix it.
2. Add where it happened (zone, menu, round phase) and a screenshot or short clip when possible. Why: location and visuals cut reproduction time sharply.
3. Rate each bug: critical (data loss, currency or item duplication, purchase not granted, crash, game unplayable), high (core loop blocked for some players), medium (workaround exists), low (cosmetic). Why: shared severity words decide what blocks release.
4. Keep tester reports short and let developers correct severity later. Why: long forms discourage testers from reporting at all.
5. Deduplicate reports and reproduce each one yourself before fixing. Why: duplicates waste time and unreproduced fixes often fix the wrong thing.
6. After each fix, rerun the original repro steps and the related checklist section. Why: fixes regularly introduce new problems.
7. Do not release until a full pass of [[Playtest Checklist For PC And Phone]] finishes with zero open critical bugs. Why: a release with a known data or purchase bug costs more than a day's delay.
8. Run playtests early, not only at the gate. Why: tester feedback can force redesigns that are cheap early and painful a day before launch.
9. Confirm all automated checks pass on the exact place version you will publish. Why: a local pass on a different version proves nothing about the release; see [[Automated Checks In Studio]].
10. Verify frame rate, memory and join time on a low-end phone before release. Why: Studio on a PC hides the problems most players will have; see [[Testing On Real Low-End Devices]].
11. Check publishing eligibility early: from 19 May 2026 an all-ages release needs ID verification, two-step verification, Roblox Plus or Premium (or a one-time 1,000 Robux fee) and passing evaluation. Why: missing any of these blocks the release regardless of game quality.
12. Plan for evaluation time: new games are shown first to age-checked users over 16, and games aimed at younger players can take longer to clear. Why: launch dates and marketing must allow for this window.
13. Complete the content maturity questionnaire honestly and match it to what is in the game. Why: a mismatched rating can restrict or remove the game after launch.
14. Confirm odds are shown for every paid random item, purchases are granted exactly once, and test-only commands are disabled. Why: these are the release blockers with real-money and policy consequences.
15. Write a release note listing what was tested, what was not, open non-critical bugs and the rollback version. Why: if launch goes wrong, the team needs to know what to revert to and what was never verified.

## Checklist
- [ ] Zero open critical bugs; every high bug has an owner or a documented reason to ship.
- [ ] Full checklist pass recorded on the release version, desktop and phone.
- [ ] Automated checks pass on the release place version.
- [ ] Low-end phone frame rate, memory and join time measured.
- [ ] Publishing eligibility (age check, ID, 2FA, subscription or fee) confirmed for the owner.
- [ ] Content maturity questionnaire matches the game.
- [ ] Paid random items show odds; test commands are disabled.
- [ ] Release note with tested, untested and rollback version written.

## Examples
Bug report template:

```
Title: Rebirth button does nothing on phone after first rebirth
Severity: High
Version: place v142
Device / input: Android phone, touch (Device Simulator also reproduces)
Steps:
- Fresh profile, reach 1M cash
- Tap Rebirth, confirm
- Reach 1M cash again, tap Rebirth
Expected: confirm dialog opens
Actual: nothing happens; client log shows "attempt to index nil with 'Visible'"
Where: main hub, HUD left stack
Attachments: clip, client and server log
```

## Related
- [[Playtest Checklist For PC And Phone]]
- [[Multiplayer And Exploit Testing]]
- [[Soft Launch And Store Page]]
- [[Launch Metrics To Measure]]
- [[Paid Random Items Compliance]]
- [[Testing On Real Low-End Devices]]

## Sources
- https://devforum.roblox.com/t/guide-effectively-qa-testing-your-roblox-experience/2199838 — bug report contents, severity scale, no release until a full test passes with no critical issues, test early
- https://devforum.roblox.com/t/new-publishing-requirements-evaluation-process-for-games/4573166 — 2026 publishing requirements and evaluation process
- https://create.roblox.com/docs/performance-optimization/test-on-hardware — on-device checks before release
- https://create.roblox.com/docs/education/developer/beta-testing-experiences — launch a beta only once the loop is playable and performs on all targets
