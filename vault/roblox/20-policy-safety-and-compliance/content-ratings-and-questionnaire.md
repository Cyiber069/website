# Content Ratings And The Questionnaire

> Fill in the Content Ratings Questionnaire accurately and design content on purpose, so the game gets the widest audience it honestly qualifies for and never gets moderated for a wrong answer.

## When to use
- Releasing a game publicly for the first time.
- Shipping an update that adds combat, blood, horror, crude humor, sharing, AI or social features.
- Deciding early whether a game targets all ages or 16+ only.

## Rules
1. Fill in the Content Ratings Questionnaire (Creator Dashboard, Publish settings, Content ratings) before public release, and complete the whole thing rather than only the first question. Why: a game without required ratings is restricted for all players, and only the full questionnaire can earn Minimal, Mild or Moderate.
2. Make sure the game has a name, description and genre saved before starting the questionnaire. Why: the docs list these as a step before you can get a rating.
3. Know the four maturity labels and who they reach: Minimal and Mild reach Roblox Kids (5-8) and Select (9-15); Moderate reaches Select and 16+; Content May Vary reaches only age-checked 16+; Restricted reaches only age-verified 18+. Why: the label decides the size of the audience, and most factory genres want Minimal or Mild.
4. Answer every question for the most mature or extreme moment a player can reach, not the average session. Why: Roblox tells creators to rate on the most extreme content, and moderators compare the answers with what they find.
5. Answer only for content you made, not avatar items players bring in. Why: the questionnaire explicitly excludes player-brought user-generated content.
6. If the game uses Roblox's default camera, tick both "often and far away" and "rarely and close up" for how violence is shown; a locked first-person camera counts as "often and close up". Why: the docs give this exact mapping.
7. Prefer cartoon violence in a fantastical world with unrealistic reactions (poof, ragdoll, respawn) and non-red or particle blood for all-ages games. Why: realism, realistic reactions and realistic blood are what push a rating up, and a lot of realistic blood is 18+ only.
8. Treat jumpscares, sustained tension, eerie audio and disfigured faces as "horrifying" and expect a higher rating, and keep "scary" elements (cartoon monsters, ominous music) occasional in kids games. Why: frequency and horror intensity both raise the rating.
9. Declare crude humor you ship (burp and fart sounds, vomit, poop props) and keep it whimsical rather than realistic. Why: the questionnaire grades crude humor by type and realism, and realistic depictions rate higher.
10. Answer yes to "users can interact or communicate" for nearly every game, and yes to the block, report and chat-moderation questions. Why: Roblox chat and its built-in block, report and moderation tools count, and the docs say most games meet the criteria.
11. Avoid making a social hangout the main theme unless you accept 16+ (no private spaces) or 18+ age-verified (with private spaces). Why: the Roblox questions gate social hangouts by age, and words like "hangout" or "vibe" in the title or description get a game classified as one.
12. Do not ship freehand drawing, spray paint, pixel canvases or other free-form creation that other players can see in an all-ages game. Why: free-form user creation limits the game to 16+; building from your own 3D assets does not count.
13. Do not let players share media (screenshots, clips, images to a feed) through in-game tools in an all-ages game, and gate any such feature on `IsContentSharingAllowed`. Why: media sharing limits the game to 16+ and the questionnaire asks whether you respect that policy flag.
14. Keep any generative AI NPC to short, limited interactions with no cross-session memory unless you accept 18+ age-verified only. Why: extended AI interactions (memory across sessions or endless chat as the main purpose) are 18+ only.
15. Answer yes to digital purchases and to chance-based purchases whenever the game sells paid random items, luck boosts or keys. Why: the questionnaire asks about both, and paid random items are declared there, not in the gambling section.
16. Re-take the questionnaire whenever an update changes any answer, before or with that update. Why: Roblox says you must resubmit when answers change, and inaccurate ratings bring moderation that escalates to the account on repeat.
17. Keep a short ratings log in the project (date, answers changed, reason). Why: when moderation flags a discrepancy you can show what you declared and fix it quickly from the Issues and appeals page.
18. If moderation replaces or removes your rating, fix the content or the answers, resubmit, and appeal from the game's Safety, Issues and appeals page only if you believe it was a mistake. Why: that page is where violations and appeals live for owners and edit collaborators.

## Checklist
- [ ] Name, description and genre are saved.
- [ ] The full questionnaire is completed, not only the first question.
- [ ] Answers reflect the most extreme content in the game.
- [ ] Violence, blood, fear and crude humor answers match what ships.
- [ ] No free-form drawing, media sharing, hangout theme or extended AI in an all-ages game.
- [ ] Paid random items and boosts are declared as chance-based purchases.
- [ ] Ratings log updated with this release.

## Examples
Design choices and their rating direction, from the questionnaire guidance:

| Design choice | Pushes rating | All-ages alternative |
| --- | --- | --- |
| First-person locked camera with weapons | Up (often, close up) | Default third-person camera |
| Red blood splatter that pools | Up (realistic, a lot) | Coloured particles that fade fast |
| Jumpscare every room | Up (horrifying, often) | Spooky music and cartoon ghosts, rare |
| Spray-paint tag on walls | 16+ only | Place pre-made stickers from your own set |
| AI pet that remembers you between sessions | 18+ verified only | AI-free pet with scripted lines |
| Casino lobby decor, nothing playable | 13+ | Arcade theme without betting props |

Pre-release question for any agent: "Which questionnaire answer did this update change?" If the answer is not "none", resubmit.

## Related
- [[Community Standards For Game Makers]]
- [[Age Checks Audiences And Chat Access]]
- [[Moderation Bans Reports And Takedowns]]
- [[Pre-Launch QA Gate]]
- [[Soft Launch And Store Page]]

## Sources
- https://create.roblox.com/docs/production/promotion/content-maturity — labels, account access, questionnaire structure and age gates
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/production/promotion/content-ratings.md — full questionnaire guidance, camera mapping, Roblox questions, moderation and appeals
- https://github.com/Roblox/creator-docs/blob/main/content/en-us/safety.md — update the questionnaire when new content changes answers
