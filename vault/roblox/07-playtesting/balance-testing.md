# Balance Testing

> Prove the economy paces correctly with numbers and simulated players before real players find the broken upgrade or the wall where everyone quits.

## When to use
- After changing costs, rewards, multipliers, rebirth or drop rates.
- Before adding a new zone, world or pet tier.
- When retention data shows a cliff at a specific level or time.

## Rules
1. Write down the intended pacing first: target minutes to each early upgrade, first rebirth and each new zone. Why: you cannot test balance without a target to compare against.
2. Price upgrades from income: cost equals current income per second times the seconds you want the player to wait. Why: this keeps time-to-next-goal on target instead of guessing raw numbers.
3. Build the economy as a table in one ModuleScript and generate a spreadsheet or log from it. Why: one source of truth stops the shop, server and docs disagreeing.
4. Script a simulated player that always buys the cheapest affordable upgrade and logs time to each milestone. Why: a greedy bot runs hours of progression in seconds and shows walls and runaway curves.
5. Also simulate the "best choice" player who buys the upgrade with the shortest payback time (cost divided by income gained). Why: it finds dominant upgrades that make every other option pointless.
6. Flag any step where time to the next goal more than doubles compared to the previous step (rule of thumb). Why: sudden walls are where players quit; smooth growth keeps them.
7. Simulate three spenders: free, one-pass, and all-passes. Why: the free path must stay reasonable and the all-pass path must not skip the game in minutes.
8. Check that gamepass multipliers stack the way the shop text says (added or multiplied) and that the server applies them once. Why: stacking bugs either cheat buyers or break the economy.
9. Test rebirth math across at least 5 rebirths: what resets, what stays, and how much faster the second run is. Why: a rebirth that is not clearly faster feels like a punishment.
10. Check that number formatting and storage survive the largest values the curve reaches (for example above 1e15). Why: integer-looking numbers turn into precision errors and broken labels late in the curve.
11. For AFK or offline earnings, simulate a full night and confirm the reward is meaningful but capped. Why: uncapped offline income breaks the economy; tiny income gives no reason to return.
12. For random drops, simulate 100,000 rolls and compare observed rates with the displayed odds. Why: displayed odds must be true, and rounding mistakes are common; see [[10 Rarity and RNG]].
13. Use a Studio-only time multiplier or admin command to jump to late-game states, and remove or gate it before publish. Why: you need to test late content without hours of play, but a shipped speed command is an exploit.
14. Recheck balance after every live change with the same simulation and compare with the last run. Why: small tweaks compound and the regression is only visible side by side.

## Checklist
- [ ] Target pacing (minutes per milestone) is written down.
- [ ] Greedy and best-payback bots ran and their milestone times are logged.
- [ ] No step more than doubles time-to-next-goal without a deliberate reason.
- [ ] Free, one-pass and all-pass runs are all within intended ranges.
- [ ] Five rebirths were simulated and each run is clearly faster.
- [ ] Simulated drop rates match displayed odds.
- [ ] Late-game numbers display and save correctly.
- [ ] Debug time multipliers cannot run in a live server.

## Examples
Greedy simulation (run in Studio, server datamodel):

```lua
--!strict
local Economy = require(game:GetService("ServerScriptService").Systems.Economy)

local cash, level, t = 0, 1, 0
local log: {string} = {}
local lastStep = 0
while level <= 60 and t < 6 * 3600 do
	cash += Economy.incomeAt(level) -- one simulated second
	t += 1
	local cost = Economy.costOf(level + 1)
	if cash >= cost then
		cash -= cost
		local step = t - lastStep
		table.insert(log, `L{level + 1} at {t}s (step {step}s)`)
		lastStep = t
		level += 1
	end
end
return table.concat(log, "\n")
```

Reading the output: if level 11 takes 40 s and level 12 takes 160 s, that 4x jump is a likely quit point; lower cost 12 or raise income at 11.

## Related
- [[Cost Curves And Tuning]]
- [[Rebirth And Prestige Systems]]
- [[Automated Checks In Studio]]
- [[Soft And Hard Currencies]]
- [[10 Rarity and RNG]]

## Sources
- https://www.gamedeveloper.com/design/my-approach-to-economy-balancing-using-spreadsheets — spreadsheet balancing with normalized inputs and adjustable weights
- https://create.roblox.com/docs/education/developer/beta-testing-experiences — tracking drop-off points and retention during betas
