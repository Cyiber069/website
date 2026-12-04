# Kid Playtester Perspective

> Test the game the way a young player actually plays it: fast, on a phone, skimming text, tapping everything, and taking every on-screen promise literally.

## When to use
- Reviewing onboarding, shop screens and reward messages for a young audience.
- Planning a session with child testers, or self-testing in a child's style when none are available.
- Checking that offers and random rewards stay honest and compliant.

## Rules
1. Assume a large share of players are children: among age-checked daily users in early 2026, 35% were under 13 and 38% were 13 to 17. Why: design and test for the reading level and habits of that audience, not for adult developers.
2. Get a parent or guardian's permission before any session with a minor, keep it short, and record screen only, not faces, unless the guardian agrees. Why: safety and consent come before data.
3. Do not put testers under 13 on text-chat test channels or NDAs. Why: the QA community guidance avoids it, and Roblox's own chat and age rules apply.
4. Self-test in "kid mode": skip every text box, tap the biggest brightest thing, and mash buttons. Why: young players skim and tap rather than read, so anything that relies on reading will be missed.
5. Replace any instruction longer than about 8 words with an icon, arrow or animation (rule of thumb). Why: short text survives skimming and translation; paragraphs do not.
6. Check that the next goal is shown as a picture or number (a pet, a price, a bar), not as a sentence. Why: kids track visual goals much more reliably than written ones.
7. Rapid-tap and double-tap every button, including purchase and confirm buttons. Why: mashing is normal play for young players and exposes double grants and accidental purchases.
8. Make every Robux purchase need a clear deliberate tap on a prompt that names the item and price, never a button placed where a gameplay tap lands. Why: accidental purchases by children cause refunds, angry parents and policy trouble.
9. Read every reward and offer message literally, as a child would, and remove anything that could be taken as a promise the game does not keep. Why: young players believe what the screen says and feel cheated when it is false.
10. Confirm paid random items show odds before purchase and that nothing resembles real-money gambling. Why: it is required by policy and is the line regulators and parents watch; see [[Paid Random Items Compliance]].
11. Watch for confusion about what costs Robux versus in-game currency, and make the two look clearly different. Why: children mix them up, and a Robux button that looks like a cash button is a trust problem.
12. Test that losing is gentle: death, failed rolls and theft (in steal games) should cost little and show a fast way back. Why: harsh early losses make young players quit or ask a parent for Robux in frustration.
13. Ask children neutral questions such as "What happened there?" rather than "Did you like the shop?". Why: kids tend to give the answer they think you want.
14. Compare what the tester says they want next with your planned next goal. Why: if a child wants something your loop does not offer, either the goal is hidden or the loop is wrong.

## Checklist
- [ ] Guardian permission was given for any minor tester, and the session was short.
- [ ] A "kid mode" self-test (skip text, tap brightest, mash) was run on phone layout.
- [ ] No instruction longer than about 8 words remains in the first five minutes.
- [ ] Rapid taps on purchase and claim buttons caused no extra grants or prompts.
- [ ] Robux and soft-currency buttons are visually distinct.
- [ ] Paid random items show odds before purchase.
- [ ] No reward message promises something the game does not deliver.

## Examples
- Weak: a popup reading "Collect coins by walking into them, then sell them at the counter to buy upgrades from the shop."
- Better: a bouncing arrow to the nearest coin, a counter that flashes when full, and a sell pad with a big coin icon and a "+" number popping up on touch.
- In a steal game, a kid who loses a prized item in their first minute often leaves; a short protection window after joining and a visible "get it back" path keep them in.

## Related
- [[Watching New Players Play]]
- [[Tutorial-Less Onboarding]]
- [[Paid Random Items Compliance]]
- [[Fair Offer Design]]
- [[13 Retention and Social]]

## Sources
- https://about.roblox.com/newsroom/2026/02/moving-beyond-self-reported-age — age split among age-checked daily users
- https://devforum.roblox.com/t/guide-effectively-qa-testing-your-roblox-experience/2199838 — avoid under-13 testers on text platforms and NDAs
- https://create.roblox.com/docs/education/developer/beta-testing-experiences — think-aloud with target-age participants, neutral scripts
