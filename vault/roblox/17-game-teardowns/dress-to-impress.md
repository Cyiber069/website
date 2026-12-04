# Dress To Impress Teardown

> Learn how a teen creator's round-based fashion game became a TikTok-driven hit with brand collaborations, and copy its short competitive rounds and player-judged voting.

## When to use
- Building a creative, social or judged game (fashion, building, drawing, roleplay contests).
- Designing short rounds where players rate each other.
- Planning collaborations, story events or code drops.

## Rules
1. Put the whole game in one short round: a theme, a timer, a build, a show, a vote. Why: Dress to Impress gives players 360 seconds to dress for a theme, then walks everyone down a runway for star ratings.
2. Show the theme at the start of every round and keep themes simple and varied. Why: themes such as "back to school" or "Y2K" give every player a creative prompt they can interpret their own way.
3. Let players rate each other on a simple scale and put the top three on a podium. Why: one-to-five stars and a podium make every round a small competition with a visible winner.
4. Cap the number of items per outfit but allow free combination and colouring. Why: an 18-item cap keeps rounds fast while layering and recolouring let players create looks the designer never planned.
5. Embrace emergent creativity from loose rules rather than locking it down. Why: coverage credited the game's quirky, flexible item placement with giving players creative freedom.
6. Offer a duo mode and a timer-free freeplay mode. Why: duos bring friends in together, and freeplay lets players experiment or film content without pressure.
7. Unlock new items through personal rank so playing more gives more options. Why: rank unlocks give every round a progress reward even when you do not win.
8. Make poses and emotes that are easy to recreate in real life. Why: the "Pose 28" emote became a TikTok meme and trend in 2024, spreading the game far beyond Roblox.
9. Design for streamers and an older audience too. Why: celebrities and big streamers played it on stream, and players said it does not feel like a game made only for children.
10. Treat theme voting as an experiment and drop it if it hurts rounds. Why: theme voting every four rounds was added in August 2024 and later removed.
11. Run brand and music collaborations only with clear in-game value and a fair live experience. Why: the Charli XCX collaboration pushed the game to over 651,000 concurrent players, while the 2025 Lady Gaga event drew complaints about the live meet-and-greet.
12. Add an optional story layer with a recurring character during holidays. Why: the 2024 Halloween update added story quests around Lana, the nail technician, giving long-time players something beyond rounds.
13. Spread code drops over hours, not minutes, and load-test redemption. Why: a three-hour Christmas 2024 code crashed the game when everyone redeemed it at once.
14. Use daily rewards such as an advent calendar during holidays. Why: a daily unlock gives a reason to return each day of the season.
15. Add a structured competitive mode once the casual one is stable. Why: Style Showdown, a 10-player elimination tournament, was added in 2025 for players wanting higher stakes.
16. Avoid paid items that look like a voting advantage. Why: VIP items reportedly fuel pay-to-win complaints, which is worse in a game decided by other players' votes.
17. Protect the studio's reputation in public spaces. Why: in 2024 the creator faced serious public allegations, and a game this social depends on trust from players and parents.

## Checklist
- [ ] A new player enters a round within 30 seconds of joining.
- [ ] Theme, timer and item cap are visible on screen.
- [ ] Voting is server-counted and players cannot rate themselves.
- [ ] A freeplay or practice mode exists.
- [ ] At least one emote or pose is easy to film and copy.
- [ ] Code redemption is rate limited and tested at peak load.
- [ ] No paid item affects how votes are counted or shown.

## Examples
- First five minutes: spawn in the lobby, a theme appears, run to the clothing racks, put on items and colours before the timer ends, walk the runway, rate others, see the podium.
- Core loop: theme, dress, show, vote. Meta loop: rank up for items, collect event and collaboration items, story quests, Style Showdown.

```lua
--!strict
-- Server-side round voting: one rating per voter per target, no self votes.
local votes: { [Player]: { [Player]: number } } = {}

local function castVote(voter: Player, target: Player, stars: number): boolean
	if voter == target or stars ~= math.floor(stars) or stars < 1 or stars > 5 then
		return false
	end
	votes[target] = votes[target] or {}
	votes[target][voter] = stars -- overwrite keeps one vote per voter
	return true
end

local function totalFor(target: Player): number
	local sum = 0
	for _, s in votes[target] or {} do
		sum += s
	end
	return sum
end

return { castVote = castVote, totalFor = totalFor }
```

## Related
- [[Social And Server Loops]]
- [[Live Events And Limited-Time Content]]
- [[Community Groups And Codes]]
- [[Leaderboards Clans And Social Status]]
- [[Fair Offer Design]]
- [[Rivals Teardown]]

## Sources
- https://en.wikipedia.org/wiki/Dress_to_Impress_(video_game) — round timer, item cap, star voting, podium, duos, ranks, freeplay, theme voting history, update and collaboration timeline, code crash, records, Pose 28, creator controversy.
- https://www.dazeddigital.com/fashion/article/64382/1/what-is-dress-to-impress-why-is-everyone-so-obsessed-viral-fashion-game-roblox — why it is popular: simple competition, creative freedom, adult players, streamers.
- https://rowatcher.com/news/dress-to-impress-how-a-teen-developer-s-fashion-game-hit-9-7-billion-visits — VIP pay-to-win complaints, Style Showdown, toys, later collaborations (analytics site, numbers are estimates).
