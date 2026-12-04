# Roblox Public Game Data Endpoints

> Pull chart lists and per-game numbers from Roblox's public web endpoints politely, and know exactly what each number can and cannot tell you.

## When to use
- Building or fixing Pulse's market scraper.
- Checking a game's CCU, visits, favourites, likes or age by hand.
- Deciding whether a number is solid enough to put in a pitch.

## Rules
1. Treat the explore, search and games web endpoints as unofficial: the legacy games API is marked "Experimental" in Roblox's reference and the explore and search APIs are undocumented. Why: they can change or break without notice, so the scraper must fail loudly, not quietly write zeros.
2. List sorts with `GET https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=<uuid>` and page through with `sortsPageToken` until `nextSortsPageToken` is empty. Why: the first page holds only about six sorts; genre sorts come on later pages.
3. Read one sort with `GET https://apis.roblox.com/explore-api/v1/get-sort-content?sessionId=<uuid>&sortId=<id>&device=<d>&country=<c>`. Why: it returns roughly 85-100 games per call with universeId, rootPlaceId, name, playerCount, up and down votes, genre and an isSponsored flag.
4. Pass a fresh random UUID as `sessionId` and always pass `device` and `country` explicitly. Why: the response echoes `appliedFilters`, and defaults silently depend on the caller (a server scrape defaults to computer and its own country).
5. Get full game details in batches with `GET https://games.roblox.com/v1/games?universeIds=<id,id,...>`, at most 50 ids per call. Why: on 2026-12-04, 60 ids returned error code 9 "Too many universe IDs were requested" while 50 worked.
6. Read these fields from v1/games: `playing` (CCU now), `visits` (all-time), `favoritedCount`, `created`, `updated`, `maxPlayers`, `genre_l1`, `genre_l2`, `creator` and `price`. Why: together they give size, momentum inputs, age, update rhythm and who made it.
7. Get likes with `GET https://games.roblox.com/v1/games/votes?universeIds=...` (upVotes, downVotes) and a single favourite count with `GET https://games.roblox.com/v1/games/{universeId}/favorites/count`. Why: like share and favourites per visit are the cheapest quality proxies outside the game.
8. Convert a place id from a URL to a universe id with `GET https://apis.roblox.com/universes/v1/places/{placeId}/universe`. Why: game links use the place id, but every games endpoint keys on universe id.
9. Search by keyword with `GET https://apis.roblox.com/search-api/omni-search?searchQuery=<q>&sessionId=<uuid>&pageType=all`. Why: it is the fastest way to count how many copies of a theme already exist.
10. Respect the rate-limit headers and back off on HTTP 429: on 2026-12-04 v1/games answered with `x-ratelimit-limit: 300;w=60` and get-sort-content with `50;w=60` per caller. Why: these are observed values, not documented ones, and Roblox tunes limits per service without warning.
11. Space calls out (one call every 2 seconds is plenty for a daily scan) and cache every raw response to disk with a timestamp. Why: a daily market scan needs a few hundred calls, and the cache lets you recompute without calling again.
12. Do not use cookie-authenticated endpoints, logged-in accounts or third-party proxies for market research. Why: public data needs no login, and using an account to scrape risks that account and breaks Roblox terms.
13. Do not try to call these legacy web endpoints from inside a live game with HttpService. Why: HttpService is documented for a subset of Open Cloud endpoints on apis.roblox.com, and market research belongs in Pulse's off-platform job, not on game servers.
14. Read `created` as the universe creation date, not the public launch date. Why: on 2026-12-04 Up-and-Coming (published within 28 days) included a game whose universe was 217 days old, so age from `created` overstates how old some games are.
15. Read `updated` as "last publish", not "last content update". Why: big games publish small fixes daily, so the date shows activity, not a new feature.
16. Treat `playing` as a snapshot that swings with time of day and day of week. Why: kids play after school and on weekends, so compare samples taken at the same UTC hour and weekday.
17. Spot-check `playing` for multi-place games against a second source before quoting it. Why: in 2019 the endpoint counted only the root place for such games; the reporter said it was fixed by 2021, but it shows these numbers can quietly change meaning.
18. Derive daily momentum from visits deltas between two snapshots 24 hours apart. Why: visits is cumulative and always available, so its daily difference is the closest public stand-in for daily plays.
19. Do not compare raw favourite counts across games. Why: on 2026-12-04, games in Up-and-Coming ranged from about 1 to 89 favourites per 1,000 visits because some prompt or reward favouriting.
20. Never assume revenue from public data; Top Earning gives order, not amounts. Why: per-game Robux is private, and third-party revenue estimates are models, not facts.
21. Treat third-party trackers (RoMonitor, RoWatcher and similar) as cross-checks, not ground truth. Why: they do not publish full methods, can miss games, and their revenue figures are estimates.
22. Validate every response shape before storing it (expected keys present, numbers are numbers, list not empty). Why: when an undocumented endpoint changes, silent bad rows poison weeks of trend history.

## Checklist
- [ ] Every request sends explicit device and country (explore) and at most 50 ids (games).
- [ ] The scraper reads rate-limit headers and backs off on 429.
- [ ] Raw responses are cached with a UTC timestamp.
- [ ] Response shape is validated; a failed check stops the run and reports it.
- [ ] No cookies, logins or proxies are used.
- [ ] Age claims say "universe created", not "launched".
- [ ] CCU comparisons use the same hour and weekday.

## Examples
Minimal off-platform fetch (Python, run by Pulse, not inside Roblox):

```python
import json, time, uuid, urllib.request

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "market-research-script"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)

sid = uuid.uuid4()
sort = get(f"https://apis.roblox.com/explore-api/v1/get-sort-content"
           f"?sessionId={sid}&sortId=up-and-coming&device=all&country=all")
assert sort.get("games"), "sort came back empty: endpoint changed?"
ids = [g["universeId"] for g in sort["games"]]
rows = []
for i in range(0, len(ids), 50):                     # 50 ids max per call
    rows += get("https://games.roblox.com/v1/games?universeIds="
                + ",".join(map(str, ids[i:i + 50])))["data"]
    time.sleep(2)                                    # stay well under observed limits
for g in rows:
    assert isinstance(g["playing"], int) and isinstance(g["visits"], int)
```

Field cheat-sheet:

| Need | Endpoint | Field |
| --- | --- | --- |
| CCU now | v1/games, sort content | `playing`, `playerCount` |
| Lifetime plays | v1/games | `visits` |
| Saves | v1/games, favorites/count | `favoritedCount`, `favoritesCount` |
| Like share | v1/games/votes, sort content | `upVotes`/`downVotes`, `totalUpVotes`/`totalDownVotes` |
| Age | v1/games | `created` (universe) |
| Activity | v1/games | `updated` |
| Genre | v1/games | `genre_l1`, `genre_l2` |

## Related
- [[Reading Roblox Charts And Sorts]]
- [[Spotting A Trend Early]]
- [[Daily Market Study Routine]]
- [[Launch Metrics To Measure]]
- [[Rate Limiting Client Requests]]

## Sources
- https://create.roblox.com/docs/cloud/legacy/games/v1 — games API endpoint list, "Experimental" labels, favorites count endpoint
- https://apis.roblox.com/explore-api/v1/get-sorts — sort list, paging token, filters (fetched 2026-12-04)
- https://games.roblox.com/v1/games — response fields and the 50-id cap / error code 9, rate-limit headers (tested 2026-12-04)
- https://devforum.roblox.com/t/in-multi-place-games-web-api-only-shows-number-of-people-playing-in-root-place-not-all-places/287051 — 2019 root-place-only player count bug, marked fixed by the reporter in 2021
- https://devforum.roblox.com/t/documentation-improved-access-to-web-endpoints/2994746 — no reliable documentation of limits on web endpoints
- https://devforum.roblox.com/t/api-update-api-rate-limit-tuning/4906160/1 — Sept 2026 cut to unauthenticated IP limits on several web APIs (e.g. users-api 1,000 to 100 per second)
- https://create.roblox.com/docs/cloud-services/http-service — HttpService calls a subset of Open Cloud endpoints; 500 and 2,500 per-minute limits
- https://www.rowatcher.com/ — third-party tracker; revenue figures are labelled as estimates
