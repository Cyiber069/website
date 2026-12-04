# Battlegrounds And Fighting Playbook

> Makes you build a battlegrounds or fighting game whose combat feels instant on a phone, is hard to exploit, and earns from cosmetics instead of power.

## When to use
- Building a free-for-all battlegrounds game in the style of The Strongest Battlegrounds (TSB).
- Writing a melee combat system (M1 chains, block, dash, skills, ultimate) for any genre.
- Fixing "my hits don't register" or exploit reports in a fighting game.

## Rules
1. Give every character the same control skeleton: M1 basic chain, block, dash, four skills on keys 1-4 (on-screen buttons on mobile) and a meter-based ultimate, as TSB does. Why: a shared skeleton means a player who learns one character can play all of them, and only the moves change.
2. Make the M1 chain four hits with the strongest last hit ending in a launch or knockback, as every TSB character does, and add a short recovery after the chain (rule of thumb: a fraction of a second). Why: the forced choice between extending with a skill or cashing out on the fourth hit, plus a punish for mashing, is where timing skill comes from.
3. Put depth in timing, not inputs: perfect blocks, dash cancels, block-breaks and combo routes. Why: new players land hits in seconds while veterans separate themselves, which [[Core Loop Archetypes On Roblox]] calls the core of the archetype.
4. Reward a perfectly timed block with an offensive payoff, such as a guaranteed critical or a counter window on the next attack (rule of thumb). Why: a defensive skill with a payoff keeps fights from becoming who-attacks-first.
5. Build each character's ultimate meter from landing hits, and make awakening a visible transformation with a new moveset. Why: the meter turns the whole fight into a build-up toward a spectacle moment both players can see coming.
6. Detect hits on the attacker's client with spatial queries (GetPartBoundsInBox for most melee) for instant feedback, and decide damage on the server. Why: pure server hitboxes feel late at 100+ ms ping, while client-decided damage lets exploiters kill anyone.
7. On the server, re-check every hit claim: attacker and target alive, move off cooldown, attacker not stunned, distance within the move's range plus a small latency allowance, target not in i-frames or blocking from the front. Why: this is the validation layer DevForum combat builders describe as what stops reach and cooldown exploits.
8. Keep each character's state (idle, attacking, stunned, blocking, ragdolled, i-frames) in one server-owned table and gate every action through it. Why: most combat bugs are two states overlapping, such as attacking while stunned.
9. Play animations and VFX on the client and only replicate the event (who used which move, where). Why: animations replicate automatically from the owning client, and server-spawned effects multiply network traffic in a 20-player brawl.
10. Use a dash cooldown and give the victim an escape from long combos (a ragdoll cancel, burst or stun cap) so a player cannot be juggled forever. Why: infinite combos are the fastest way to make new players quit a battlegrounds game.
11. Ship a small free roster first and add characters one per major update, as TSB has turned early-access characters free over time. Why: each new character is an update headline that brings players back, and a free roster keeps the game fair.
12. Sell early access to the newest work-in-progress character rather than permanent exclusive power, as TSB does with a 299 Robux Early Access pass. Why: paying for "first" is accepted by players, while paying for a stronger character splits the community.
13. Monetize identity and hosting: kill sounds, emote slots and pages, custom capes, VIP tags, awakening outfits and a private server plus pass with admin toggles. Why: TSB's pass list is almost entirely self-expression and private-server control, and combat stays unbought.
14. Treat kills as the progression currency: unlock cosmetics by kill counts and show kill totals on per-character and all-time leaderboards, as TSB does. Why: kill-gated cosmetics turn ordinary play into progression, and TSB counts finisher kills double to reward style.
15. Do not count kills in private servers. Why: private-server kill farming would make leaderboards and kill-gated cosmetics meaningless, which is why TSB excludes them.
16. Add a training area with dummies and a move list, and a separate zone or mode for 1v1 duels. Why: new players need somewhere to learn combos without being farmed, and duels give rivals a fair space.
17. Test with simulated latency (Studio's Network settings) and a phone on cellular. Why: fighting feel breaks first under ping, and most players are not on a wired PC.

## Checklist
- [ ] Every character shares the M1, block, dash, four skills, ultimate skeleton.
- [ ] M1 spam has a built-in punish.
- [ ] Hits are detected on the client and validated (range, cooldown, state, i-frames) on the server.
- [ ] One server-owned state machine gates all actions.
- [ ] Combos have an escape (ragdoll cancel or burst).
- [ ] Nothing sold changes damage, health or cooldowns.
- [ ] Private-server kills do not count.
- [ ] Mobile has on-screen buttons for all four skills, dash and block.

## Examples
Server validation of a client hit claim:

```lua
--!strict
local MOVES = { M1 = { range = 7, cooldown = 0.35 }, Uppercut = { range = 8, cooldown = 6 } }
local PING_SLACK = 4 -- studs of tolerance for movement during latency

local function validateHit(attacker: Model, target: Model, moveId: string, state: any): boolean
	local move = MOVES[moveId]
	if not move then return false end
	if state.of(attacker) ~= "Idle" and state.of(attacker) ~= "Attacking" then return false end
	if not state.cooldownReady(attacker, moveId, move.cooldown) then return false end
	if state.of(target) == "IFrames" then return false end
	local a = attacker:GetPivot().Position
	local t = target:GetPivot().Position
	return (a - t).Magnitude <= move.range + PING_SLACK
end
```

| TSB-style pass | What it sells | Power? |
| --- | --- | --- |
| VIP | Tag, custom cape, hide kills | No |
| Early Access | Unfinished new characters | Temporary novelty |
| Private Server+ | Admin toggles in own server | No (kills off) |
| Kill Sound, emote slots | Self-expression | No |

## Related
- [[Core Loop Archetypes On Roblox]]
- [[Server-Authoritative Remotes]]
- [[Rate Limiting Client Requests]]
- [[Multiplayer And Exploit Testing]]
- [[Touch Controls And Thumb Zones]]
- [[Arena Shooter Playbook]]

## Sources
- https://sportskeeda.com/roblox-news/the-strongest-battlegrounds-a-beginner-s-guide — TSB controls, four-hit M1 combo, kills as cosmetic currency, no paid combat advantage.
- https://allthings.how/how-to-do-burst-damage-in-the-strongest-battlegrounds/ — 8 moves per character, fourth M1 launches, M1 string cancels into skills.
- https://devforum.roblox.com/t/combat-hitbox-server-or-client/4535993 — client hitboxes with server validation of range, cooldown and i-frames.
- https://devforum.roblox.com/t/creating-a-battlegrounds-like-hitbox/3623640 — GetPartBoundsInBox for battlegrounds hitboxes.
- https://devforum.roblox.com/t/making-a-battlegrounds-like-game/3760296 — states, damage always server-side, animations on client.
- https://devforum.roblox.com/t/structuring-a-2d-fighter/1340167 — lag compensation and server simulation of hits.
- https://rblxguide.com/games/the-strongest-battlegrounds/updates/how-to-unlock-every-character — roster made free over time, kills unlock cosmetics, private-server kills do not count.
- https://the-strongest-battlegrounds-rblx.fandom.com/wiki/Gamepasses — pass list and prices.
- https://playsurge.gg/breakdowns/the-strongest-battlegrounds — cosmetic and event monetization, combat not pay-to-win.
