# Leaderboards Clans And Social Status

> Give players visible ways to rank, belong and show off, using leaderboards, clans and status cosmetics that motivate without humiliating anyone.

## When to use
- Adding a global, weekly or in-server leaderboard.
- Designing clans, teams or guilds.
- Adding titles, tags, server announcements or other showing-off features.

## Rules
1. Put the stat players care about most in the player list with a `leaderstats` folder of value objects under each player. Why: the built-in player list shows it with no extra UI, so everyone in the server sees progress at a glance.
2. Build global leaderboards on an `OrderedDataStore`, which stores integers only, and read the top entries with `GetSortedAsync(false, pageSize)` with a page size of 100 or less. Why: ordered data stores are built for sorted reads, and larger pages error.
3. Store huge numbers on ordered stores as a scaled or logarithmic integer and convert back for display. Why: simulator values outgrow what an integer leaderboard can hold, and a log score still sorts correctly.
4. Write leaderboard scores on a timer or on leave, not on every change, and refresh displayed boards on a timer, as a rule of thumb every one to five minutes. Why: data store requests are budgeted per server, and boards do not need to be live to the second.
5. Run a weekly leaderboard beside the all-time one, using a key that includes the week number, and reward the weekly top places with cosmetics or titles. Why: all-time boards freeze into the same names, while a weekly reset gives new and mid-level players a race they can win.
6. Add a friends leaderboard or a "your rank" line so every player sees a position they can improve. Why: being 4,812th globally motivates nobody, but beating two friends does.
7. Show the top players in the hub as a physical board, and as a rule of thumb render the top three as avatar statues. Why: a statue in the spawn area is the status reward top players chase, and it shows newcomers what is possible.
8. Exclude banned or flagged accounts from boards and remove their entries. Why: an exploiter at number one tells honest players the board is meaningless.
9. Use titles, chat tags, overhead rank labels and rare-item auras as status rewards for progress and rank. Why: visible status is what players show off to friends, and it costs nothing in balance.
10. Announce rare moments to the server (or across servers with `MessagingService`), such as a secret-rarity hatch, with the player's display name and the item. Why: it gives the lucky player a moment of fame and shows everyone else that rare items exist.
11. Keep losing gentle: no mocking messages, no public lists of worst players, and no ranking that exposes very low performers by name. Why: humiliation drives quits and is unkind to young players.
12. Let players form clans or teams only with a name passed through Roblox text filtering, a member cap, and a leader who can kick members. Why: names are shown to everyone and must be filtered, and caps keep clan boards competitive.
13. Give clans a shared weekly goal and a clan leaderboard that resets weekly, with rewards for every member who contributed. Why: shared goals turn individual play into an obligation to the team, which is one of the strongest return reasons.
14. Keep clan perks cosmetic or small, as a rule of thumb no more than about +10% to any stat. Why: big clan power bonuses make solo and new players feel locked out.
15. Show rebirth count, rank or prestige next to the name wherever players meet. Why: progress that others can see is a reason to keep progressing; see [[Rebirth And Prestige Systems]].
16. Put status cosmetics on the avatar or pets, where friends see them, not only in a menu. Why: status nobody sees does not do its job.

## Checklist
- [ ] The main stat shows in the player list through `leaderstats`.
- [ ] Global boards use `OrderedDataStore`, integers, and page sizes of 100 or less.
- [ ] Board writes and refreshes run on timers.
- [ ] A weekly board exists beside the all-time board.
- [ ] Banned accounts are excluded.
- [ ] Clan names and all shown text are filtered.
- [ ] Rare moments are announced with display names.

## Examples
```lua
--!strict
local DataStoreService = game:GetService("DataStoreService")

local DAY = 24 * 60 * 60
local WEEK = 7 * DAY
local function weeklyBoard(): OrderedDataStore
	-- the Unix epoch was a Thursday; shifting by 4 days makes weeks start Monday 00:00 UTC
	local week = (os.time() - 4 * DAY) // WEEK
	return DataStoreService:GetOrderedDataStore("Coins_Week_" .. week)
end

local function topTen(): {{key: string, value: number}}
	local ok, pages = pcall(function()
		return weeklyBoard():GetSortedAsync(false, 10)
	end)
	if not ok then return {} end
	return pages:GetCurrentPage()
end

-- log scale for huge values: store math.floor(math.log10(coins) * 1000)
```

| Board | Resets | Reward |
| --- | --- | --- |
| In-server (leaderstats) | Never | Visibility only |
| Weekly global | Monday 00:00 UTC | Title and aura for top 100 |
| All-time global | Never | Hub statue for top 3 |
| Clan weekly | Monday 00:00 UTC | Cosmetic chest for every contributor |

## Related
- [[Trading Systems]]
- [[Friend Invites And Referrals]]
- [[Live Events And Limited-Time Content]]
- [[Rebirth And Prestige Systems]]
- [[11 Characters VFX and Assets]]

## Sources
- https://create.roblox.com/docs/production/analytics/retention — leaderboards, guilds, PvP and tournaments as D30 social mechanics
- https://create.roblox.com/docs/reference/engine/classes/OrderedDataStore.md — integer-only values, GetSortedAsync page size default 50 and max 100, key and value entries
