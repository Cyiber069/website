# Horror And Co-op Survival Playbook

> Makes you build a run-based horror or co-op survival game where every threat is telegraphed and counterable, groups must coordinate, and deaths sell revives without feeling like a toll booth.

## When to use
- Building a Doors-style room-by-room horror run or a 99 Nights in the Forest-style day/night co-op survival.
- Designing monsters, their warning cues and counters.
- Planning the lobby, pre-run shop, revive and class economy of a run-based game.

## Rules
1. Build the game as runs that start from a lobby: party up in an elevator or lobby pad, buy a few items, play the run, earn meta currency on any ending, return to the lobby. Why: Doors pays Knobs whether you escape or die, so every run, even a failed one, moves the player forward.
2. Give every threat a warning cue and a counter action, and teach both by the first encounter. Doors' Rush flickers the lights and screams louder as it nears (hide in a closet), Eyes hurts you while you look at it (look away), Screech whispers in dark rooms (turn and look at it). Why: horror that kills without a tell feels unfair, while a tell turns fear into a skill check players brag about.
3. Use sound as the main telegraph and spatialise it with 3D sounds parented to the monster. Why: rising volume and direction tell players how much time they have, and audio still works when the screen is dark.
4. Mix counter types so one habit never solves everything: hide, look away, look at, stay still, run to the next door, drop an item. Why: Doors' roster forces opposite reactions (Eyes versus Screech), and the switch is where tension comes from.
5. Punish over-using the safe action, as Doors' Hide entity pushes players out of closets that are held too long. Why: without a cost, hiding becomes the dominant strategy and the run stalls.
6. Scale threat frequency with progress, as Doors' Ambush starts rare and grows more likely deeper into the run. Why: the early rooms teach, the late rooms test, and difficulty rises without new content.
7. Put scripted set-pieces (chases, bosses) at fixed points with a clear guide, such as Seek's chase where guiding lights mark the correct door. Why: a fixed climax is memorable and shareable, while a random one is just a death.
8. Generate rooms or the map procedurally from hand-built pieces, with seeded randomness on the server. Why: Doors' run-to-run variety comes from random room order and entity rolls, which keeps replays fresh on a fixed art budget.
9. In co-op survival, make one shared resource the fail state and the progression engine at once, as 99 Nights' campfire both keeps the Deer out and, when fuelled, pushes back the fog to reveal more map. Why: a shared fire forces the group to split roles (fuel runner, explorer, defender) and talk.
10. Make the night monster unkillable but deterrable, as 99 Nights' Deer is stunned by a flashlight and cannot enter the fire's circle. Why: an unkillable threat stays scary for 99 nights, while a counter tool keeps players from feeling helpless.
11. Add periodic raids that the group must fight (99 Nights' cultists attack every few days) and let defeated raiders drop crafting materials. Why: raids are the combat beats between quiet gathering, and the drops feed the next crafting tier.
12. Give the run a speed-up the players earn, such as rescuing lost children and building beds in 99 Nights to make more days pass per night. Why: a 99-day goal would be too long without optional objectives that shorten it, and the objectives create exploration goals.
13. Sell classes or starting kits as meta unlocks bought with a currency earned by play (99 Nights' Diamonds from daily quests, strongholds and survival milestones), with Robux packs as a shortcut. Why: classes change how a run feels without making a run winnable by money alone, and the free route keeps the co-op pool full.
14. Level classes through play tasks (99 Nights asks for counts like food cooked or players revived to reach class level 2 and 3). Why: tasks give long-term goals inside the same runs and teach each class's role.
15. Sell revives as consumables with limits: one revive per run, a short window after death, blocked during boss chases, as Doors does. Why: limits keep the run's stakes while the death screen becomes the highest-intent purchase moment.
16. Reward playing with friends, as Doors adds +0.1x Knobs per friend in the run up to +0.3x. Why: a friend bonus turns every player into a recruiter and fills co-op lobbies.
17. Withhold meta currency if a player dies very early (Doors gives no Knobs for a death before door 12). Why: it blocks farming scripts that die instantly over and over.
18. Keep scares within the game's age rating, set the content maturity questionnaire honestly, and avoid gore. Why: horror is popular with young players, and a wrong rating risks moderation; see [[20 Policy Safety and Compliance]].

## Checklist
- [ ] Every entity or monster has a written cue, counter and first-encounter teaching moment.
- [ ] At least three different counter types exist.
- [ ] The safe action has a cost if over-used.
- [ ] Runs pay meta currency on death as well as on escape.
- [ ] Revives are limited to one per run and blocked during set-pieces.
- [ ] Friends in the party give a visible bonus.
- [ ] Early-death farming is blocked.
- [ ] The maturity questionnaire matches the scares.

## Examples
| Threat | Cue | Counter | Teaches |
| --- | --- | --- | --- |
| Rush-type charger | Lights flicker, scream grows | Hide until silent | Hiding spots matter |
| Gaze hazard | Appears on door open | Look away | Camera control |
| Dark-room lurker | Whisper, screen shake | Turn and look at it | Carry light |
| Night stalker (unkillable) | Footsteps, eyes in fog | Flashlight stun, stay in fire circle | Shared fire |
| Raid wave | Horn, raiders on map | Fight, traps | Crafting payoff |

Run reward formula in the Doors style:

```lua
--!strict
local function runReward(doorsOpened: number, floorsEscaped: number, friends: number, boosted: boolean): number
	if doorsOpened < 12 then return 0 end -- anti-farm
	local base = doorsOpened + floorsEscaped * 50
	local mult = 1 + math.min(friends, 3) * 0.1
	if boosted then mult *= 5 end
	return math.floor(base * mult)
end
```

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Sound Effects And Music]]
- [[Lighting And Readability]]
- [[First Purchase Moment]]
- [[Friend Invites And Referrals]]
- [[Fair Offer Design]]

## Sources
- https://www.destructoid.com/all-doors-entities-guide-how-to-survive/ — Doors entity cues and counters (Rush, Eyes, Ambush, Screech, Hide, Dupe, Halt, Dread, Seek guiding lights).
- https://doorsgame.wiki/wiki/Knobs — Knobs per door and floor, friend bonus +0.1x up to 0.3x, no Knobs before door 12, boost formula.
- https://doorsgame.wiki/wiki/Revives — one revive per run, 5-minute window, blocked during Seek, Robux prices.
- https://doorsgame.wiki/wiki/Shops — pre-run shop with a 30-second timer, store contents, price optimization note.
- https://www.destructoid.com/99-nights-in-the-forest-walkthrough/ — campfire circle, fog, Deer and flashlight, cultist raids every few days, kids and beds speeding days.
- https://99nightsinforest.wiki/wiki/diamonds/ — Diamond sources and Robux packs.
- https://99nightsinforest.wiki/wiki/classes/ — class prices in Diamonds, level tasks, daily sales.
- https://earnaldo.com/blog/99-nights-in-the-forest-vs-dead-rails — Dead Rails self-revive and Bonds-bought classes.
