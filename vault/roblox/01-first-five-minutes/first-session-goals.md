# First Session Goal Ladder

> Makes you give the player goals at three distances, seconds, minutes and next visit, so there is always a reason to continue and a reason to return.

## When to use
- Planning unlock order for the first session.
- Writing quests, objective lines or achievement lists.
- Playtesters stop after the first few upgrades with no clear reason.

## Rules
1. Keep a seconds-goal, a minutes-goal and a next-visit goal visible at every point of the first session. Why: short goals alone feel aimless, long goals alone feel like grind, and overlap means finishing one happens in sight of another.
2. Show every goal with numeric or bar progress, such as "42 / 100". Why: visible progress makes the remaining effort feel smaller as it shrinks.
3. Front-load unlocks: new mechanics, zones or items arrive often in the first minutes and then stretch out. Why: early novelty builds the habit before the grind arrives; tune spacing with [[Cost Curves And Tuning]].
4. Set early level or XP thresholds low so the first level-ups come quickly. Why: Roblox's onboarding guide recommends low early thresholds to show progression fast.
5. Reveal the next rung before the current one ends: show the locked zone's gate and price while the player is still in the first zone. Why: a finished goal with no successor is a natural exit point.
6. Introduce the long goal (rebirth, collection index, far zone) by the five-minute mark, even if locked. Why: players decide within minutes whether there is depth; see [[Rebirth And Prestige Systems]].
7. Make collection goals visible as an index with empty silhouettes, as in pet and steal games. Why: empty slots are a goal the player sets for themselves.
8. Tie collection milestones to permanent bonuses, the way Steal a Brainrot's index gives a base multiplier for completing a share of a rarity tier. Why: a collection that also boosts income stays relevant after the novelty fades.
9. Give the first-session goals a clear order but let players skip ahead. Why: a forced sequence frustrates players who find a better path.
10. End onboarding on a deliberate celebration such as a big effect, sound and reward for the first milestone. Why: Roblox's onboarding guide recommends ending onboarding with a moment of joy so players leave feeling accomplished.
11. Aim for the player to be partway to something meaningful when a typical first session ends. Why: an unfinished goal is remembered and pulls the player back; see [[Session Pacing And Stopping Points]].
12. Add one play-time goal for the first session, like Be a Lucky Block's free unit for collecting five units and playing 25 minutes in a session. Why: a clear "stay a bit longer" target lengthens the first session without nagging.
13. Keep goals as data in a config module, not code. Why: unlock order is the thing you will reorder most during tuning.
14. Grant goal rewards on the server from server-tracked stats. Why: client-reported progress can be faked to farm rewards.
15. Record a timed first-session playthrough listing when each goal completes. Why: the gaps in that list are where players leave.

## Checklist
- [ ] At every point in the first five minutes, a seconds-goal and a minutes-goal are visible.
- [ ] A long goal is visible by the five-minute mark.
- [ ] Every goal shows numeric or bar progress.
- [ ] Onboarding ends on a celebration moment.
- [ ] Goals are data in a config module, rewarded by the server.
- [ ] A timed playthrough with unlock times exists.

## Examples
| Distance | Example | Purpose |
| --- | --- | --- |
| Seconds | Next upgrade is 8 coins away | Keeps hands busy |
| Minutes | Unlock zone 2 for 500 coins | Gives the session a shape |
| Next visit | Rebirth at 10,000 coins, index 12 / 40 | Gives a reason to return |

```lua
--!strict
export type Goal = { id: string, text: string, stat: string, target: number, reward: number }

local Goals: { Goal } = {
	{ id = "collect10", text = "Collect 10 coins", stat = "CoinsCollected", target = 10, reward = 25 },
	{ id = "firstUpgrade", text = "Buy your first upgrade", stat = "UpgradesBought", target = 1, reward = 50 },
	{ id = "zone2", text = "Unlock the second zone", stat = "ZonesUnlocked", target = 2, reward = 200 },
}
return Goals
```

## Related
- [[Session Pacing And Stopping Points]]
- [[Cost Curves And Tuning]]
- [[Rebirth And Prestige Systems]]
- [[Secondary And Meta Loops]]
- [[13 Retention and Social]]

## Sources
- https://create.roblox.com/docs/production/game-design/onboarding — low early XP thresholds, short/mid/long goals, ending onboarding with a moment of joy.
- https://allthings.how/how-the-money-loop-works-in-steal-a-brainrot-belt-base-and-tool-shop/ — index completion bonus in Steal a Brainrot.
- https://allthings.how/be-a-lucky-block-how-the-core-loop-luck-and-rebirth-systems-work/ — play-time and collection reward in Be a Lucky Block.
