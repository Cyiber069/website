# Roleplay And Life Sim Playbook

> Makes you build a roleplay town or a round-based dress-up game that gives players a stage and props instead of goals, and earns from self-expression and hosting.

## When to use
- Building a Brookhaven-style town roleplay, a house-and-family life sim, or a school or hospital RP.
- Building a Dress to Impress-style themed competition with voting.
- Choosing passes and safety features for a social game with a young audience.

## Rules
1. Treat the map as a stage, not a level: a compact town with recognisable hot spots (houses, hospital, school, police station, shops) that players fill with their own stories. Why: Brookhaven has no win condition; its retention comes from players inventing scenes with friends.
2. Give every free player a complete experience: a claimable house, cars, jobs, emotes, avatar editing and a pet, as Brookhaven does with over 60 free houses. Why: roleplay needs a full cast, and a town where only payers can act empties quickly.
3. Let players claim a house instantly from a choice of plots, save its customisation, and lock or unlock it. Why: a personal base is the anchor of family and party roleplay and the most-used feature of the genre.
4. Provide role tools rather than tasks: job uniforms, a police cuff tool, a fire hose, hospital beds, a classroom whiteboard. Why: props suggest stories without forcing them, and each new prop is a cheap update.
5. Keep vehicles simple, client-owned and spawnable from a menu near the player. Why: RP players use cars as props for scenes, not racing, so instant access beats realism; see [[Racing And Driving Playbook]] for physics.
6. Sell upgrades to self-expression and convenience as passes: bigger or rarer houses and plots, more vehicles, faster vehicles, music, map themes, disasters at your house, and a broad VIP bundle. Why: Brookhaven's pass catalogue is almost entirely this, from a 30 Robux vehicle upgrade to a 999 Robux VIP, and none is needed to play.
7. Make paid houses variants of free ones and keep secrets and Easter eggs in free houses. Why: Brookhaven's wiki notes about a quarter of houses are paid and that hidden secrets stay in free houses so nobody pays to be part of the town's lore.
8. Sell server-wide effects that everyone sees (map themes, disasters) and point them at private servers. Why: a theme changes the whole server, which makes private servers worth subscribing to for group hosting.
9. Offer rewarded ads that lend a paid feature for a short time (Brookhaven lends houses or vehicles for 10 or 30 minutes), only where ads are allowed for the player. Why: trying a pass for free converts better than a store description; check AreAdsAllowed via PolicyService first.
10. Ship weekly small updates (a new house, a vehicle, a prop) and seasonal decorations, and run free brand or event collaborations. Why: RP players return to see what changed in their town, and Brookhaven credits optional purchases with funding weekly updates.
11. For a competition life sim, run a fixed round: theme reveal, a timed dressing phase, a runway where players rate each other, then a podium, as Dress to Impress does with a 6-minute dressing timer, an 18-item cap and 1-5 star votes. Why: a timed round turns dress-up into a game with a result every few minutes.
12. Keep a large pool of short theme prompts (Dress to Impress lists hundreds) and mix strict themes (one colour) with loose ones. Why: the theme is the only thing that changes between rounds, so variety is the replay engine.
13. Convert votes into a permanent rank with named tiers and a tag above the head (Dress to Impress has 14 star-based ranks). Why: rank is the visible long-term goal in a game with no levels.
14. Put new players in an easier server tier with a tutorial and gate pro servers by rank (Dress to Impress's Casual server has a 5-minute timer and a 13-item cap). Why: new players lose every vote against veterans and quit unless they first compete among peers.
15. Guard against vote manipulation: anonymous votes, no self-votes, and treat outlier low-voters by discounting their votes. Why: players report tactical low voting, and a fair-feeling vote is the whole game.
16. Sell the dress-up equivalents of passes: extra item slots (Dress to Impress sells 18 to 24 items), a VIP dressing room with exclusive items, walks and poses. Why: these widen expression without changing who votes for whom.
17. Build safety in from day one: text chat filtering through TextChatService, a block and report path, no private-message features of your own, and no romantic or dating roleplay prompts. Why: roleplay games attract young players and are where Community Standards issues happen; see [[20 Policy Safety and Compliance]].

## Checklist
- [ ] A free player can claim a house, drive, change jobs and use emotes.
- [ ] Houses save and can be locked.
- [ ] Every paid house has a free near-equivalent, and secrets live in free houses.
- [ ] Server-wide passes exist and make sense in private servers.
- [ ] Rewarded ads check AreAdsAllowed.
- [ ] Competition rounds have a theme, timer, vote, podium and rank gain.
- [ ] New players start in an easier tier.
- [ ] All custom text goes through Roblox filtering, and there is a block and report path.

## Examples
| Brookhaven-style pass | Price band seen | Why it sells |
| --- | --- | --- |
| Vehicle Upgrade | 30 | Cheap first purchase |
| Premium | 275 | Houses, aircraft, pools |
| Theme Pack | 299 | Server-wide, hosts private servers |
| Disaster Pass | 499 | Starts scenes at your house |
| VIP | 999 | Bundle of 100+ items and perks |

Round loop for a dress-up competition:

```lua
--!strict
local PHASES = {
	{ name = "Intermission", seconds = 20 },
	{ name = "Dressing", seconds = 360 },
	{ name = "Runway", seconds = 0 }, -- ends when the last player has walked
	{ name = "Results", seconds = 10 },
}
```

## Related
- [[Social And Server Loops]]
- [[Tycoon Plots And Player Bases]]
- [[Price Points And Pass Catalog]]
- [[Creator Rewards Subscriptions And Ads]]
- [[Live Events And Limited-Time Content]]
- [[Leaderboards Clans And Social Status]]

## Sources
- https://www.brookhavenrp.com/guides/is-brookhaven-free — free houses, vehicles, jobs, pets, events; passes and private servers.
- https://www.brookhavenrp.com/guides/game-passes — what each pass unlocks, server-wide themes for private servers.
- https://robloxdatabase.com/guides/brookhaven-gamepasses/ — pass prices (30 to 999 Robux) and Free Rewards ad loans.
- https://brookhaven.fandom.com/wiki/Brookhaven_RP/Monetization — about 27% of houses paid, secrets only in free houses, watch-ad rewards for 10 or 30 minutes, collaborations.
- https://dresstoimpresswiki.com/wiki/dress-to-impress/game-mode/ — 360-second dressing, 18 items (24 with pass), 1-5 star runway votes, podium, ranks, VIP room.
- https://rblxguide.com/games/dress-to-impress/updates/beginners-guide — Casual server limits, server tiers by stars, 14 ranks, theme pool size.
- https://blockplayguide.com/en-us/dress-to-impress-guide/ — tactical low voting, VIP pricing.
- https://bloxism.com/dress-to-impress/guides/how-to-play-and-rank-up — anonymous votes, no self-vote.
- https://create.roblox.com/docs/reference/engine/classes/PolicyService — AreAdsAllowed.
