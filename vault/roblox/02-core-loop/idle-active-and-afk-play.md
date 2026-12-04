# Idle Active And AFK Play

> Makes you balance active play, passive income and AFK features so idling is a pleasant bonus, active play is always better, and nothing breaks the economy or platform rules.

## When to use
- Adding per-second income, auto-collect, auto-hatch or AFK zones.
- Deciding what an "auto" game pass does.
- Players report being kicked while idle, or the best strategy is to stand still.

## Rules
1. Decide per archetype what is passive and what is active: income per second can be passive, but buying, placing, stealing, defending and choosing upgrades should be active. Why: Steal-style and lucky block games earn passively but the decisions that grow income need the player.
2. Make active play out-earn idling by a clear margin in the config. Why: if standing still is optimal, the game has stopped being a game.
3. Use passive income to bridge the dull parts: earn while walking, while waiting for a restock, while away. Why: passive income fills gaps instead of replacing play.
4. Let placed units keep earning while the player is offline, capped and shown on return. Why: Be a Lucky Block's offline income gives a returning player something to spend immediately, and the cap protects the economy.
5. Require a short active step to claim passive income, such as walking to a collect pad as Steal a Brainrot does. Why: a collect step brings the player back to the base and into the next decision.
6. Sell automation (auto-collect, auto-clicker, auto-hatch) as convenience that saves taps, not as a stronger income source. Why: automation that out-earns play makes free players feel the game is not for them; see [[Fair Offer Design]].
7. Give free players a weaker version of every automation, unlocked by progress. Why: the feature becomes a goal rather than a wall, and the pass stays a convenience.
8. Expect players to idle on Roblox's built-in idle disconnect, which the community reports at about 20 minutes and which developers cannot turn off. Why: AFK features beyond that need a design that works with the kick, not against it.
9. Never ship anti-idle tricks that fake input or keep the client awake. Why: bypassing the platform's idle timeout is working around Roblox's own systems and risks moderation.
10. If you offer an AFK zone, pay a small, fixed-rate reward with a clear rate shown, like an AFK roll every set number of seconds. Why: a predictable trickle is fair and does not compete with active play.
11. Detect inactivity on the client with input events and confirm on the server by checking that no meaningful actions arrived. Why: `Player.Idled` is reported as unreliable by developers, and server-side state is the only trustworthy record.
12. Stop paying active-play rewards to inactive players and stop counting them toward server events. Why: AFK players should not take shared rewards from active ones.
13. Pause timers that need attention (stealable base, defence waves) or switch the base to safe while the player is detected idle. Why: losing everything during a short break turns an idle moment into a reason to quit.
14. Show passive income as a rate on the HUD ("+120/s") and the accumulated amount on the source. Why: the rate is what upgrades improve, so it is the number players compare.
15. Rate-limit and validate every auto-action on the server exactly like a manual one. Why: automation remotes fired at high frequency are an easy exploit path; see [[Rate Limiting Client Requests]].

## Checklist
- [ ] The config shows active play earning clearly more than idle.
- [ ] Offline earnings are capped and shown on return.
- [ ] Paid automation saves taps but does not out-earn play.
- [ ] Free players have a weaker automation unlock.
- [ ] No anti-idle input faking.
- [ ] AFK detection is confirmed on the server.
- [ ] Auto-actions are validated and rate-limited on the server.

## Examples
Active versus idle earnings per minute (illustrative tuning target, not a measured value):

| Mode | Earns |
| --- | --- |
| Active play | 100% (baseline) |
| Passive income while active | Included in baseline |
| Standing idle in game | About a third of baseline |
| Offline | Capped at a few hours of idle rate |

```lua
--!strict
local IDLE_AFTER = 120 -- seconds without a validated action

local lastAction: { [Player]: number } = {}

local function noteAction(player: Player)
	lastAction[player] = os.clock()
end

local function isIdle(player: Player): boolean
	return os.clock() - (lastAction[player] or 0) > IDLE_AFTER
end
```

## Related
- [[Session Pacing And Stopping Points]]
- [[Fair Offer Design]]
- [[Game Passes Versus Developer Products]]
- [[Rate Limiting Client Requests]]
- [[Core Loop Anti-Patterns]]

## Sources
- https://devforum.roblox.com/t/stop-disconnecting-players-when-they-idled-for-20-minutes/1261990 — community reports of the 20-minute idle disconnect and why developers cannot disable it.
- https://allthings.how/be-a-lucky-block-how-the-core-loop-luck-and-rebirth-systems-work/ — offline income from placed units.
- https://allthings.how/how-the-money-loop-works-in-steal-a-brainrot-belt-base-and-tool-shop/ — collect step at base slots.
- https://create.roblox.com/docs/reference/engine/classes/Player — Player.Idled event exists.
