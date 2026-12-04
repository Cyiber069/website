# Rate Limiting Client Requests

> Give every remote a per-player, per-action token bucket on the server, so spamming a valid request cannot multiply rewards or exhaust server budgets.

## When to use
- Adding any RemoteEvent or RemoteFunction handler.
- Anything a player can trigger repeatedly: collecting, buying, rolling, redeeming codes, chat-like features.
- Investigating auto-clicker or remote-spam reports.

## Rules
1. Enforce limits on the server; a client cooldown is only a courtesy for honest players. Why: exploiters fire remotes directly and skip client code.
2. Limit per player and per action. Why: tapping to collect needs a different allowance from rebirth or buying.
3. Set each limit from the designed cadence plus a burst tolerance (rule of thumb: 1.5-2x the intended rate, burst of a few). Why: requests arrive bunched on poor mobile connections.
4. Call the limiter first in every handler, before type checks and lookups. Why: the cheapest check should reject spam before expensive work.
5. Reject unknown action names. Why: forgetting to register a rule then fails safe instead of unlimited.
6. Drop excess requests silently; never queue them. Why: a queue turns spam into delayed rewards.
7. Count violations and treat sustained overflow as automation; log it, and kick only on extreme, persistent abuse. Why: occasional overflow is lag, and false kicks cost real players.
8. Remove the player's buckets in `PlayerRemoving`. Why: per-player tables otherwise leak memory on long-running servers.
9. Add a server-wide limit in front of anything that spends a shared budget (DataStore writes, MessagingService publishes, HTTP calls). Why: per-player limits alone still let 50 players together exhaust a per-server budget.
10. Spam-test each remote from a test client at 10x its intended rate. Why: the test proves no extra reward and no server slowdown.

## Checklist
- [ ] Every remote handler calls the limiter first.
- [ ] Each action has a rule based on its designed cadence.
- [ ] Unknown actions are rejected.
- [ ] Excess requests are dropped, not queued.
- [ ] Buckets are cleared on leave.
- [ ] Spam test produced no extra rewards.

## Examples
```lua
--!strict
local RateLimit = {}

type Bucket = { tokens: number, last: number }
type Rule = { perSecond: number, burst: number }

local rules: { [string]: Rule } = {
	Collect = { perSecond = 4, burst = 6 },
	BuyUpgrade = { perSecond = 5, burst = 10 },
	Rebirth = { perSecond = 0.5, burst = 1 },
	RedeemCode = { perSecond = 0.2, burst = 3 },
}

local buckets: { [Player]: { [string]: Bucket } } = {}

function RateLimit.check(player: Player, action: string): boolean
	local rule = rules[action]
	if not rule then return false end
	local now = os.clock()
	local mine = buckets[player] or {}
	buckets[player] = mine
	local b = mine[action] or { tokens = rule.burst, last = now }
	mine[action] = b
	b.tokens = math.min(rule.burst, b.tokens + (now - b.last) * rule.perSecond)
	b.last = now
	if b.tokens < 1 then return false end
	b.tokens -= 1
	return true
end

function RateLimit.clear(player: Player)
	buckets[player] = nil
end

return RateLimit
```

The numbers above are placeholders; derive real ones from each action's designed speed.

## Related
- [[Server-Authoritative Remotes]]
- [[Session-Locked Saving And Retries]]
- [[MessagingService And MemoryStore]]
- [[Community Groups And Codes]]

## Sources
- https://create.roblox.com/docs/scripting/security/security-tactics — remotes can be fired at any frequency; plan maximum rates per feature
