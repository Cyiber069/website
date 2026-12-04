# Rebirth And Prestige Systems

> Let players reset loop progress for a permanent multiplier so a slowing curve becomes a new, faster run that reuses existing content.

## When to use
- The pacing table shows waits growing too long and you need a long-term layer.
- Designing rebirth requirements, rewards and the confirm dialog.
- Adding a second prestige layer (super rebirth, ascension) to a live game.

## Rules
1. Add rebirth when the pacing table shows waits climbing past what a session can hold. Why: rebirth turns an exponential wall into a choice to start again stronger.
2. Show the rebirth button and its requirement in the first session, even while locked. Why: it is the long goal on the [[First Session Goal Ladder]].
3. Make the first rebirth reachable in the first or second session (rule of thumb: 20 to 60 minutes of play). Why: the mechanic only motivates once a player has felt the faster second run.
4. Make each run feel faster than the last, or at worst about as long. Why: if the requirement grows quicker than the reward, later rebirths feel worse and players stop.
5. Simulate run time for rebirth counts 0 to 20 with the multiplier applied before shipping. Why: requirement growth and reward growth are both exponents, and a small mismatch becomes a wall or a triviality within a few rebirths.
6. Base prestige rewards on a sublinear formula such as a square or cube root of lifetime or run earnings when rewards scale with earnings. Why: idle hits like AdVenture Capitalist and Cookie Clicker use fractional exponents so that doubling prestige takes several times more earnings, which keeps numbers manageable.
7. Reset only loop progress: soft currency, loop upgrades and zone progress. Why: hard currency, purchases, cosmetics, pets and collections are what players own; wiping them feels like theft.
8. Add something new with each rebirth tier: a zone, a cosmetic aura, a rebirth shop item or a new upgrade track. Why: identical content with bigger numbers wears thin.
9. Show a confirm dialog with one line of what is lost and one line of what is gained, with numbers. Why: this is one of the few places onboarding needs words; see [[Tutorial-Less Onboarding]].
10. Offer a "Rebirth x5" or "max rebirth" button once players are many rebirths in (rule of thumb). Why: repeated confirm dialogs for routine rebirths waste taps.
11. Put the rebirth multiplier in its own category in [[Multipliers And Stacking]]. Why: it must multiply with pets and passes, not be diluted by adding to them.
12. Add a second prestige layer only when the first stops creating meaningful goals, and make it reset rebirths for a different kind of reward. Why: a second layer with the same reward type is just a bigger number.
13. Show rebirth count on the leaderboard and above heads (rule of thumb: a short tag). Why: rebirths are the main status signal in simulators, and visible status drives others to rebirth.
14. Make the rebirth request carry no arguments; the server checks the requirement from saved data, resets, increments and saves in one step. Why: any client-sent value is an exploit; see [[Server-Authoritative Remotes]].
15. Save the profile right after a rebirth. Why: losing a rebirth to a crash is the most painful rollback a player can have.

## Checklist
- [ ] The rebirth requirement is visible in the first session.
- [ ] The first rebirth fits in the first or second session.
- [ ] A run-time table for rebirths 0 to 20 exists and does not climb steeply.
- [ ] Purchased, rare and collected items survive rebirth.
- [ ] The confirm dialog states losses and gains with numbers.
- [ ] The rebirth remote takes no arguments and the server saves immediately after.
- [ ] Each rebirth tier adds something new, not only a bigger multiplier.

## Examples
```lua
--!strict
local Config = { BaseCost = 1e6, CostGrowth = 2.5, BonusPerRebirth = 0.5 }

local Rebirth = {}

function Rebirth.requirement(count: number): number
	return Config.BaseCost * Config.CostGrowth ^ count
end

function Rebirth.multiplier(count: number): number
	return 1 + Config.BonusPerRebirth * count
end

return Rebirth
```

Simulate, do not guess:

| Rebirths | Requirement | Multiplier | Estimated run time | Reading |
| --- | --- | --- | --- | --- |
| 0 | 1M | x1 | from pacing table | first run |
| 1 | 2.5M | x1.5 | ... | should be similar or shorter |
| 5 | ... | ... | ... | if it doubles, lower growth or raise bonus |

With a linear bonus and exponential requirement like the example, run time eventually climbs; plan a new layer or a growing bonus before that point.

## Related
- [[Cost Curves And Tuning]]
- [[Multipliers And Stacking]]
- [[DataStore Save Patterns]]
- [[First Session Goal Ladder]]
- [[Retention Principles For Roblox Games]]

## Sources
- https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii — prestige formulas using square and cube roots and how much more players must earn to double prestige.
- https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i — why exponential costs outrun linear production and how prestige pushes production back up.
