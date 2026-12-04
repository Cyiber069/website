# Obby And Tower Obby Playbook

> Makes you build a stage obby, difficulty chart or round-based tower obby with a fair difficulty curve, reliable checkpoints and monetization players thank you for.

## When to use
- Pitching or building a classic stage obby, a difficulty chart obby (DCO) or a tower obby like Tower of Hell.
- Adding an obby course as the spend target of a "+1" or simulator game.
- Reviewing why players quit an obby at a specific stage.

## Rules
1. Pick one of three formats before building: linear stage obby (saved checkpoints, hundreds of short stages), difficulty chart obby (stages grouped by named difficulty, saved progress, stage selector) or round-based tower (random sections, timer, no checkpoints). Why: each format has different save, monetization and replay rules, and mixing them halfway confuses players.
2. For a round-based tower, generate each round from a pool of hand-made sections and run a fixed timer, as Tower of Hell does with 8 randomly chosen sections and an 8-minute round. Why: a fresh tower every round means players learn skills rather than one memorised route, which is the whole replay engine.
3. Speed the round timer up whenever someone finishes, as Tower of Hell doubles its countdown rate per winner. Why: fast climbers no longer wait idle for the full round, so the next tower starts sooner and the server stays busy.
4. Introduce each obstacle alone on a short, easy stage before combining it with others. Why: DevForum DCO builders report that players accept a hard combination of two known obstacles but quit at an unfamiliar one that kills them without warning.
5. Keep the difficulty curve smooth: no sudden spike (easy to very hard) and no drop (hard to trivial) between neighbouring stages. Why: spikes are where new players quit, and drops make the previous hard stage feel pointless.
6. Make the first 3-5 stages finishable by a first-time phone player in under a minute in total. Why: the first reward must land inside the first session minute; see [[First Reward Inside Thirty Seconds]].
7. Mark every kill part with one consistent look (for example red neon) and never use that look on safe parts. Why: unreadable kill bricks feel like cheating, and readability is the top complaint in obby feedback threads.
8. Save the checkpoint on the server the moment it is touched, validating that the stage number is exactly current + 1 (or lower, for revisits). Why: touch-based checkpoints are trivially spoofed by exploiters teleporting to the last stage, and leaderboards then fill with cheaters.
9. On death, respawn at the saved checkpoint instantly, and offer a stage selector for any stage already reached. Why: DCO players ask for it repeatedly, and a selector lets them replay favourites or help friends without losing progress.
10. Run moving and spinning obstacles on the client from a shared server clock (workspace:GetServerTimeNow()) rather than physically simulating them on the server. Why: server-driven platforms stutter on phones and players die to positions that only existed on the server.
11. Sell a Skip Stage developer product at a low price (DevForum creators suggest 20-50 Robux, rule of thumb) and show it at the stage the player has failed several times. Why: it is the main revenue source of stage obbies and converts best at the exact moment of frustration it relieves.
12. Never put pay-only shortcuts (magic carpets, gravity coils) at every checkpoint of a skill obby. Why: it turns a skill game into a pay wall and DevForum creators report it drives players out.
13. In a tower obby, sell server-wide round modifiers and per-round gear, with coin prices scaling by tower length, as Tower of Hell does with mutators (low gravity, extra time) and coils that expire at round end. Why: round-scoped items are a repeatable sink, and server-wide mutators turn a purchase into a social moment for everyone.
14. Give completions a visible status reward: a badge per difficulty or per tower, a win counter on the leaderboard and a trail or title. Why: badges also advertise the game on profiles, which DCO players cite as a reason to try one.
15. Cap stage length and avoid long walking or claustrophobic tight spaces. Why: "walking simulator" stretches and camera-blocking corridors are the most-cited obby anti-patterns on the DevForum.
16. Playtest every stage on a phone with touch controls and on PC, and record the death count per stage in analytics. Why: a jump that is easy with a keyboard can be near-impossible with a thumbstick, and the death heatmap shows exactly which stage to fix.
17. Add a reason to come back beyond finishing: new stage packs on a cadence, timed speedrun leaderboards or daily towers. Why: a finished linear obby has no retention after the last stage.

## Checklist
- [ ] The format (stage, DCO or round tower) is chosen and written in the pitch.
- [ ] Checkpoints are validated on the server (stage must be current + 1) and saved.
- [ ] Kill parts share one look that no safe part uses.
- [ ] Stages 1-5 take a phone player under a minute.
- [ ] Each new obstacle appears alone before it is combined.
- [ ] Skip Stage exists, is cheap and appears after repeated failure.
- [ ] Moving parts run on the client from server time.
- [ ] Deaths per stage are logged to find spikes.

## Examples
Server-side checkpoint validation:

```lua
--!strict
local Players = game:GetService("Players")
local checkpoints = workspace:WaitForChild("Checkpoints") -- parts named "1", "2", ...

local function onTouched(part: BasePart, hit: BasePart)
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	if not player then return end
	local stage = tonumber(part.Name) :: number
	local current = player:GetAttribute("Stage") or 0
	if stage == current + 1 then -- no skipping ahead by teleport
		player:SetAttribute("Stage", stage)
		-- persist via the profile layer; see Session-Locked Saving And Retries
	end
end

for _, cp in checkpoints:GetChildren() do
	if cp:IsA("BasePart") then
		cp.Touched:Connect(function(hit) onTouched(cp, hit) end)
	end
end
```

| Format | Save | Main revenue | Replay engine |
| --- | --- | --- | --- |
| Stage obby | Checkpoint per stage | Skip Stage, trails | New stage packs |
| Difficulty chart | Checkpoint + selector | Skip Stage priced by difficulty | Badges per difficulty |
| Round tower | None by design | Coins, gear, mutators | Random sections, timer |

## Related
- [[Core Loop Archetypes On Roblox]]
- [[First Reward Inside Thirty Seconds]]
- [[Touch Controls And Thumb Zones]]
- [[Game Passes Versus Developer Products]]
- [[Leaderboards Clans And Social Status]]
- [[Racing And Driving Playbook]]

## Sources
- https://obby.wiki/Tower_of_Hell — 8 random sections from a pool, 8-minute timer, timer speeds up per winner, no checkpoints.
- https://roblox.fandom.com/wiki/YXCeptional_Studios/Tower_of_Hell — mutators, gears, coin packs, pro towers.
- https://tower-of-hell.fandom.com/wiki/Mutators — mutators are server-wide, expire with the round, coin prices scale with tower length.
- https://bloxbonuses.com/articles/tower-of-hell-guide/ — no-checkpoint design, coins and skill tree.
- https://devforum.roblox.com/t/how-to-refine-your-obby-game/862904 — readable kill bricks, Skip Stage pricing, avoid pay shortcuts at every checkpoint.
- https://devforum.roblox.com/t/the-guide-to-making-a-difficulty-chartpart-1/1135152 — DCO structure, skip stage 20-50 Robux, introduce obstacles alone first.
- https://devforum.roblox.com/t/keeping-a-consistent-difficulty-scale/604526 — difficulty spikes and drops.
- https://devforum.roblox.com/t/what-not-to-do-when-making-obby-games/4502036 — walking simulators, instakill spam, claustrophobic areas.
- https://devforum.roblox.com/t/thinking-of-making-a-difficulty-chart-obby-what-would-be-the-essentials-in-it/1132474 — stage selector, badges, saved settings.
