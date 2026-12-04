# In-Game Growth Loops And Sharing

> Build loops where playing the game naturally creates invites, shares and screenshots that bring new players in, and reward them fairly once those players actually play.

## When to use
- Designing invite, share, screenshot or "bring a friend" features.
- Adding share links, launch data or capture sharing to a game.
- Checking why a game with good retention still grows slowly.

## Rules
1. Map the loop before building it: action that makes a proud or funny moment, a prompt to share it, a link that lands the friend in the right place, and a reward for both once the friend plays. Why: a share button with no proud moment behind it is never pressed.
2. Make the game better with friends first, then ask for invites. Why: [[Friend Invites And Referrals]] covers the invite API; the loop only spins if a friend in the server makes the session more fun.
3. Place share prompts right after a peak: a rare hatch, a new record, a finished build, a boss kill. Why: players share feelings, and the feeling fades within seconds.
4. Use `CaptureService` on the client to take a screenshot at the peak (`TakeScreenshotCaptureAsync`) and offer `PromptShareCapture` with launch data pointing to the moment. Why: `PromptShareCapture` takes a launch data string alongside the image, so a brag can become a tracked join path.
5. Ask for the capture only on a player's tap and accept a "no" without asking again that session. Why: forced or repeated share prompts are as unwelcome as forced purchase prompts.
6. Keep everything a player shares inside Roblox's systems and filters: no custom upload of player images, no player-typed text to others without filtering. Why: Roblox requires all user text shown to others to be filtered, and unfiltered sharing tools are a safety risk with a young audience.
7. Use one share link per off-platform channel, and enable custom LaunchData on links that should drop the visitor into a specific place or give a perk. Why: share links are Roblox's tracked replacement for deep links, and per-link analytics show which channel brings engaged players.
8. Validate launch data on the server: decode JSON inside `pcall`, accept only known keys and values, and keep it under the 200-byte limit. Why: Roblox warns launch data is visible and editable in the URL, so it can be forged.
9. Never put secrets or reward amounts in launch data; put an ID that the server looks up. Why: anything in the URL can be changed by a player to claim a bigger reward.
10. Reward referral and share outcomes only after the new player has played, as a rule of thumb about 10 minutes or a first milestone, once per new player ever. Why: rewards on click invite alts and bots, and Roblox removes rewards for inauthentic engagement.
11. Show the reward for both sides on the invite screen ("you both get a Lucky Potion"). Why: a shared reward makes the inviter look generous, not spammy, and Roblox's referral reward banner works the same way.
12. Build visible social proof into the world: other players' best pets on display, leaderboards for the server, names on a finished build. Why: players show off what others can see, and showing off is what makes friends ask "what game is that?"
13. Design co-op or versus moments that need a second player (trading, steals, duos, team bosses). Why: Roblox counts co-play days as an important ranking signal, and two-player moments are what players invite friends for.
14. Keep friends together through every teleport and match by teleporting parties as one group. Why: a friend who gets split into another server ends the reason they joined.
15. Let players save their best captures to their gallery with `PromptSaveCapturesToGallery` on request. Why: saved images get posted later on social apps the game cannot reach directly.
16. Design user-made content that is worth showing: player builds, outfits, named pets or plot decorations, judged in events with cosmetic prizes. Why: UGC turns players into creators of clips, which is the cheapest marketing a game can get.
17. Make returning friends easy to find: a "join friend" button and a notification when a friend reaches a milestone, within Roblox's notification rules. Why: social pull from friends brings players back more often than a reward alone.
18. Measure the loop at every step: share prompts shown, accepted, links clicked, new players, and how many of them played 10 minutes. Why: you can only fix the step where people drop.

## Checklist
- [ ] Every share prompt follows a peak moment and needs a tap.
- [ ] Shares use Roblox's capture, invite and share link systems; all player text is filtered.
- [ ] Launch data is decoded in `pcall`, allowlisted and contains no reward amounts.
- [ ] Rewards pay out only after the new player has played, once per new player.
- [ ] Both sides' rewards are shown before the invite is sent.
- [ ] Parties are teleported together.
- [ ] Each step of the loop has a custom event.

## Examples
Share loop for a pet simulator:

| Step | Implementation | Event logged |
| --- | --- | --- |
| Peak | Legendary hatch animation ends | `ShareMomentShown` |
| Prompt | "Show your friends?" button (tap only) | `SharePromptTapped` |
| Share | `PromptShareCapture` with launch data `{"m":"hatch"}` | `ShareAccepted` |
| Arrival | Server reads LaunchData, allowlists `m` | `ShareArrival` |
| Payoff | After 10 minutes, both get a small luck boost | `ShareRewardGranted` |

Server-side launch data check:

```lua
--!strict
local HttpService = game:GetService("HttpService")
local ALLOWED_MOMENTS = { hatch = true, record = true, build = true }

local function readMoment(player: Player): string?
	local raw = player:GetJoinData().LaunchData
	if typeof(raw) ~= "string" or raw == "" or #raw > 200 then
		return nil
	end
	local ok, decoded = pcall(HttpService.JSONDecode, HttpService, raw)
	if ok and typeof(decoded) == "table" and typeof(decoded.m) == "string" and ALLOWED_MOMENTS[decoded.m] then
		return decoded.m
	end
	return nil
end
```

## Related
- [[Friend Invites And Referrals]]
- [[Social And Server Loops]]
- [[Leaderboards Clans And Social Status]]
- [[Cross-Promotion Between Your Own Games]]
- [[Reading Which Channel Brought Players]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/reference/engine/classes/CaptureService — TakeScreenshotCaptureAsync, PromptShareCapture with launch data, PromptSaveCapturesToGallery
- https://create.roblox.com/docs/production/promotion/share-links — experience links, custom LaunchData, per-channel analytics
- https://create.roblox.com/docs/production/promotion/deeplinking — deep links deprecated in favour of share links, 200-byte launch data, data can be altered
- https://create.roblox.com/docs/reference/engine/classes/Player — GetJoinData LaunchData, decode in pcall, allowlist values
- https://create.roblox.com/docs/production/analytics/custom-events — server-side custom events for each funnel step
