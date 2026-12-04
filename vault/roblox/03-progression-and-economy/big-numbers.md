# Big Numbers And Number Formatting

> Keep huge simulator numbers correct on the server and readable on a phone, and decide early whether the economy needs a big-number type at all.

## When to use
- Designing a simulator or "+1" game whose currency will reach millions and beyond.
- Building the HUD counter, shop prices and leaderboards that show large values.
- Saving or comparing values that may pass a quadrillion.

## Rules
1. Know the limits of a Luau number: it is a 64-bit double with about 15 significant digits and a maximum around 1.7e308. Why: every design choice about big numbers follows from these two limits.
2. Treat 2^53 (about 9.007e15, nine quadrillion) as the ceiling for exact whole numbers. Why: above it, adding a small income such as 1 or 10 silently does nothing, which players report as a bug.
3. Decide on day one whether the economy stays below about 1e15 or needs a big-number type, and write that decision in the config module. Why: switching number types after launch means migrating every save and every comparison.
4. Prefer keeping the economy small by tuning curves and rebirth multipliers before reaching for a big-number module. Why: community big-number modules are slower than native numbers, and many need special functions for comparisons.
5. If values must pass 1e15, store them as a mantissa and exponent pair (for example `{m = 1.5, e = 20}`) and do all math on that pair. Why: a double keeps magnitude far past 1e15, but only a pair keeps behaviour predictable past 1e308.
6. Never let NaN or infinity reach a balance or a save; validate with `x ~= x` and `math.abs(x) == math.huge`. Why: one bad value poisons every later calculation and can make a save fail.
7. Compare big values with `>=` against the price the server computed, never with equality. Why: floating-point rounding makes two "equal" large values differ in the last digit.
8. Abbreviate on the HUD with 3 significant digits and a suffix (1.23K, 45.6M, 789B). Why: long digit strings overflow phone layouts and are slower to read than a short number and suffix.
9. Use the common suffix ladder K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, De, then switch to scientific notation like 1.23e45. Why: players of popular simulators already know this ladder, and past Decillion suffixes stop being readable.
10. Round down when abbreviating so 999,950 shows 999K and not 1000K or 1.00M. Why: rounding up can show a player that they can afford something they cannot.
11. Show the full value with thousands separators in a detail view or tooltip. Why: players checking a trade or a price want the exact figure.
12. Format numbers in one shared ModuleScript used by every UI. Why: mixed formats across screens look broken and confuse price comparisons.
13. Tween the HUD counter toward the new value over about 0.2 to 0.5 seconds (rule of thumb) instead of jumping. Why: a rolling number is cheap juice that makes income feel alive; see [[Feedback And Juice]].
14. For leaderboards built on OrderedDataStore, store an integer score such as `math.floor(log10(value) * 1000)` when values exceed the exact-integer range. Why: ordered stores sort whole numbers, and a log score keeps order for huge values.
15. Test the formatter with 0, 999, 1000, 999950, 1e15, 1e100 and negative values before shipping. Why: off-by-one suffix bugs show up only at boundaries.

## Checklist
- [ ] The config states the expected maximum value and whether a big-number type is used.
- [ ] No code path can write NaN or infinity into a balance.
- [ ] One shared formatter is used by HUD, shop, leaderboards and trades.
- [ ] Abbreviation rounds down and shows 3 significant digits.
- [ ] Full values are visible in a detail view.
- [ ] Formatter boundary tests pass.
- [ ] Leaderboard scores are integers.

## Examples
```lua
--!strict
local SUFFIXES = { "", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "De" }

local function abbreviate(n: number): string
	if n ~= n then
		return "0"
	end
	local sign = if n < 0 then "-" else ""
	n = math.abs(n)
	if n < 1000 then
		return sign .. tostring(math.floor(n))
	end
	local tier = 0
	local scaled = n
	while scaled >= 1000 and tier < #SUFFIXES - 1 do
		scaled /= 1000
		tier += 1
	end
	if scaled >= 1000 then
		return sign .. string.format("%.2e", n)
	end
	local decimals = if scaled < 10 then 2 elseif scaled < 100 then 1 else 0
	local factor = 10 ^ decimals
	scaled = math.floor(scaled * factor) / factor -- round down
	return sign .. string.format("%." .. decimals .. "f", scaled) .. SUFFIXES[tier + 1]
end

assert(abbreviate(999) == "999")
assert(abbreviate(1000) == "1.00K")
assert(abbreviate(999950) == "999K")
assert(abbreviate(1.5e6) == "1.50M")
```

| Range | Display | Why |
| --- | --- | --- |
| Under 1,000 | 742 | Exact and short |
| 1e3 to 1e36 | 1.23K ... 9.87De | Familiar suffixes |
| Above 1e36 | 1.23e45 | Suffixes stop being readable |

## Related
- [[Soft And Hard Currencies]]
- [[Cost Curves And Tuning]]
- [[Multipliers And Stacking]]
- [[UI Scaling And Constraints]]
- [[RNG Exploits To Prevent]]

## Sources
- https://create.roblox.com/docs/luau/numbers — double precision, about 15 digits, range near 1.7e308.
- https://devforum.roblox.com/t/protect-your-remotes-utf8-nan-exploits/3444712 — NaN and infinity checks.
