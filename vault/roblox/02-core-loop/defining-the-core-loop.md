# Defining The Core Loop

> Makes you write the core loop as one sentence, prove it is fun in grey-box form, and keep it server-authoritative before any progression is added.

## When to use
- Starting any new game, before writing systems.
- A prototype exists but testers stop playing quickly.
- Choosing between game ideas that the owner must approve.

## Rules
1. Write the loop as one sentence: "The player [verb]s [thing] to earn [resource], which they spend on [upgrade] so they can [verb] bigger or faster." Why: if the loop cannot be said simply, a new player will not discover it in thirty seconds.
2. Check the loop has all three parts Roblox's core loop guide names: a minute-to-minute interaction, a most-repeated action, and a progression engine. Why: without a progression engine the guide warns a game becomes repetitive and shallow.
3. Make the repeated action contain a small decision or skill: where to go, what to target, when to cash in, when to risk it. Why: pure waiting gives nothing to do and nothing to master.
4. Make upgrades change something the player sees or does: a bigger tool, faster movement, a new area, a new pet on screen. Why: a number changing in a menu is forgettable.
5. Keep one full early turn of the loop well under a minute. Why: fast early cycles deliver many rewards while the player is still deciding whether to stay.
6. Check the loop still makes sense when numbers are a thousand times larger. Why: progression will scale it; see [[Cost Curves And Tuning]].
7. Make other players matter to the loop, at least visibly: their bigger gear, faster cars or rarer pets in your server. Why: Roblox is played with friends, and seeing others' progress motivates your own.
8. Pick a proven archetype and change one thing (theme, verb or twist) rather than inventing a new genre. Why: players arrive already knowing the archetype's controls and goals; see [[Core Loop Archetypes On Roblox]].
9. Prototype with anchored grey parts, one resource and one upgrade. Why: art hides whether the loop itself is fun.
10. Put all loop rules on the server from the first prototype: the client asks, the server validates and grants. Why: retrofitting authority means rewriting the loop; see [[Server-Authoritative Remotes]].
11. Put every tuning value in one config module from day one. Why: loop tuning is constant and should be data edits, not code hunts.
12. Hand the grey-box to a tester with no explanation; if they keep going unprompted, continue; if not, change the verb, not the art. Why: polish cannot rescue a loop nobody repeats.
13. Do not over-polish the core before a retention layer exists. Why: the Pyramid of F2P design notes polish on the core has quickly diminishing returns compared with building the retention game on top.
14. Write down what the player will be doing on their hundredth turn and why it still feels different from the first. Why: the loop has to survive repetition, and the answer shapes the progression plan.
15. Get the loop sentence approved by the owner before building beyond the grey-box. Why: the project rule is to approve the idea before building, and the sentence is the idea.

## Checklist
- [ ] The loop sentence is written at the top of the design or config file.
- [ ] Minute-to-minute action, repeated action and progression engine are each named.
- [ ] The action has at least one decision or skill.
- [ ] The first upgrade is visible in the world.
- [ ] A grey-box build exists and someone other than its author played it.
- [ ] Rewards are granted by server code that validates the action.
- [ ] Tuning values live in a config module.

## Examples
Loop sentences:
- The player mines rocks to earn ore, which they spend on pickaxes so they can mine tougher rocks.
- The player buys units off a conveyor to earn cash per second, which they spend on rarer units so they earn faster, while defending them from thieves.
- The player plants seeds to harvest crops, which they sell for seeds that grow more valuable crops.

```lua
--!strict
-- Server: one turn of a collect loop
local Config = require(script.Parent.Config)

local function onCollect(player: Player, node: BasePart)
	local profile = Profiles.get(player)
	if not profile or not Nodes.isValidTarget(player, node) then return end
	profile.Coins += Config.NodeValue * profile.Multiplier
	Nodes.respawnLater(node, Config.NodeRespawnSeconds)
end
```

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Feedback And Juice]]
- [[Secondary And Meta Loops]]
- [[Build Order From Prototype To Launch]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/production/game-design/core-loops — three parts of a core loop and the action RPG example.
- https://gamedeveloper.com/design/the-pyramid-of-free-to-play-game-design — core loop, retention game, superfan game; diminishing returns of core polish.
