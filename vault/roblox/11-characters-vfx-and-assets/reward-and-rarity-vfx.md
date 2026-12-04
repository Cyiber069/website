# Hit Reward And Rarity Effects

> Layer sound, particles, motion and numbers so every hit, pickup, level-up and hatch feels rewarding, and scale the spectacle with value using one rarity colour ladder across the whole game.

## When to use
- Adding feedback to clicks, hits, pickups, purchases and level-ups.
- Designing egg, crate or roll reveals.
- Choosing colours and effects for item rarities.

## Rules
1. Build every feedback moment from layers: a sound, a small particle burst, a motion (pop, squash or shake) and, where useful, a number. Why: one layer feels thin, three or four together feel satisfying.
2. Play the acting player's feedback on their own client the instant they act, and let the server confirm the result afterwards. Why: waiting a network round trip for the hit flash makes the game feel laggy.
3. Show damage and income numbers as pooled BillboardGuis that rise and fade within about a second, with a cap on how many show at once. Why: pooled labels avoid creation spikes and a cap stops a fast clicker filling the screen.
4. Fly reward icons from the pickup point to the matching HUD counter, then bump the counter. Why: the eye follows the icon and learns where the currency lives.
5. Scale the size, length and sound of an effect with the value of the event, and keep frequent effects short (rule of thumb: under half a second for every click). Why: if every pickup gets a fanfare, the rare one has nothing left to escalate to.
6. Give level-ups and rebirths a distinct, larger effect than any routine reward: a column or ring around the character, a sound sting and a short on-screen message. Why: milestones should feel different from the loop.
7. Fix one rarity colour ladder for the whole game and use it identically in item frames, text, particles, beams and announcements (a common convention is grey, green, blue, purple, gold, then red or rainbow for the top tiers). Why: players learn the ladder once and read value instantly everywhere.
8. Never signal rarity by colour alone: add a label, a frame shape, a particle intensity step or a different sound per tier. Why: colour-vision differences and small screens make similar hues hard to tell apart.
9. Build egg and crate reveals as anticipation (shake or spin), a short pause, then a burst coloured by the result's rarity. Why: the pause is what makes the reveal exciting.
10. Offer skip and fast-open options for repeat hatches, and show odds before any paid open. Why: repeat players want speed, and paid random items must show odds; see [[Paid Random Items Compliance]].
11. Announce only the top rarities server-wide, with the player's name and the item. Why: rare global announcements are social proof and motivation, frequent ones are spam.
12. Give owned top-tier items a persistent but cheap signature (a low-rate aura or a glint) and cap emitters per player. Why: showing off is part of the fun, but ten pets with heavy auras each will sink frame rate.
13. Put per-player screen effects (reward flash, tint, blur) under the Camera and keep them brief. Why: under Lighting they would change everyone's view.
14. Keep camera shake small and short and provide a setting to reduce or turn it off. Why: strong shake causes discomfort and makes aiming on phones harder.
15. Avoid rapid full-screen flashing or strobing in any effect. Why: it can harm photosensitive players and looks harsh on phone screens.
16. Use Highlight only for the current objective or a selected item, and reuse highlights by changing properties rather than creating new ones. Why: the first highlight carries most of the GPU cost on mobile and adding or removing them causes spikes.
17. Vary pitch slightly on repeated hit and pickup sounds, and raise pitch along a combo or streak. Why: identical repeats become grating, rising pitch tells the player the streak is building.

## Checklist
- [ ] Every core action has at least three feedback layers.
- [ ] The acting player sees feedback instantly, before server confirmation.
- [ ] Number popups are pooled and capped.
- [ ] One rarity ladder is defined in a shared module and used by UI and VFX.
- [ ] Rarity also shows through labels, shapes or sounds, not colour alone.
- [ ] Repeat hatches can be skipped and paid opens show odds first.
- [ ] Camera shake can be reduced and nothing strobes.

## Examples
One shared rarity module used by both UI and effects:

```lua
--!strict
export type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary" | "Mythic"

local Rarity = {}

Rarity.Order = { "Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic" }

Rarity.Info = {
	Common = { color = Color3.fromRGB(170, 170, 170), burst = 6, announce = false },
	Uncommon = { color = Color3.fromRGB(85, 200, 90), burst = 10, announce = false },
	Rare = { color = Color3.fromRGB(70, 140, 255), burst = 16, announce = false },
	Epic = { color = Color3.fromRGB(170, 80, 255), burst = 24, announce = false },
	Legendary = { color = Color3.fromRGB(255, 190, 40), burst = 40, announce = true },
	Mythic = { color = Color3.fromRGB(255, 60, 80), burst = 60, announce = true },
}

return Rarity
```

Feedback scale for a simulator:

| Event | Layers | Length |
|---|---|---|
| Click or hit | Tick sound, 6-particle burst, small number | Very short |
| Coin pickup | Pitch-rising sound, icon flies to HUD | Short |
| Zone unlock | Gate dissolve, sting, banner | About 2 s |
| Legendary hatch | Shake, pause, gold burst, server announcement | Longest |

## Related
- [[Particle Emitters Beams And Trails]]
- [[Feedback And Juice]]
- [[Paid Random Items Compliance]]
- [[Sound Effects And Music]]
- [[10 Rarity and RNG]]
- [[Pets And Followers]]

## Sources
- https://create.roblox.com/docs/effects/highlighting — Highlight cost on mobile, limits, spikes when adding or removing.
- https://create.roblox.com/docs/environment/post-processing-effects — per-player effects under Camera versus global under Lighting.
- https://create.roblox.com/docs/effects/particle-emitters — LightEmission and LightInfluence for glowing effects.
