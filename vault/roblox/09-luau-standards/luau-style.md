# Strict Typing And The Task Library

> Start every script in strict mode, type module boundaries, use the task library for all scheduling, and write plain, local, early-return Luau.

## When to use
- Writing or reviewing any Luau file.
- Replacing deprecated `wait`, `spawn` or `delay` calls.
- Defining shared data shapes such as the player profile.

## Rules
1. Put `--!strict` on the first line of every script and module and fix all Script Analysis warnings. Why: the checker catches nil access, misspelled fields and wrong argument types before players do.
2. Annotate parameters and return types at module boundaries and let inference handle locals. Why: boundaries are where mistakes cross files.
3. Define shared shapes once with `export type` in a `Types` module (Profile, PetData, ShopItem). Why: server and client agree on names, and renaming a field surfaces every use.
4. Type everything arriving from a remote as `unknown` and narrow it with `typeof`. Why: client data is untrusted; see [[Server-Authoritative Remotes]].
5. Avoid `any`; if an untyped boundary forces it, contain the cast in one function. Why: one `any` silently disables checking downstream.
6. Handle the optional result of `FindFirstChild` and `FindFirstChildOfClass` instead of asserting. Why: streamed or destroyed instances make "always there" false.
7. Use `task.wait`, `task.spawn`, `task.defer`, `task.delay` and `task.cancel`, never the deprecated `wait`, `spawn` or `delay`. Why: the old globals are throttled and imprecise.
8. Prefer events (`Changed`, `GetAttributeChangedSignal`, `GetPropertyChangedSignal`) over polling loops. Why: polling costs time every frame and reacts late.
9. Never write `while true do` without a yield, and give long loops a stop condition. Why: an unyielding loop freezes the server or client.
10. Wrap every yielding web call (DataStore, MarketplaceService, BadgeService, PolicyService, HttpService, Teleport) in `pcall`. Why: they are network requests and can throw at any time.
11. Use `os.clock()` for intervals and cooldowns and `os.time()` or `DateTime` for calendar timestamps. Why: `os.clock` is precise for durations; `os.time` is comparable across servers.
12. Declare everything `local`, constants in UPPER_SNAKE_CASE, functions and variables in camelCase, modules and types in PascalCase. Why: one convention makes every agent's code readable to the next.
13. Use generalized iteration (`for k, v in t do`), compound assignment and `if` expressions, and return early instead of nesting. Why: shorter code with fewer branches has fewer bugs.
14. Write comments that explain why, not what. Why: the code already says what.

## Checklist
- [ ] Every file starts with `--!strict` and shows no type errors.
- [ ] No `wait`, `spawn` or `delay` globals remain.
- [ ] No unyielding loops.
- [ ] Remote arguments are typed `unknown` and narrowed.
- [ ] Every web call is inside `pcall`.
- [ ] Shared shapes come from one `Types` module.

## Examples
```lua
--!strict
-- ReplicatedStorage/Shared/Types.luau
export type Profile = {
	Version: number,
	Coins: number,
	Rebirths: number,
	Pets: { [string]: number },
	UsedCodes: { [string]: boolean },
}
return {} -- modules must return one non-nil value; types are exported above
```

| Use | Instead of | Why |
| --- | --- | --- |
| `task.wait(t)` | `wait(t)` | Precise, not throttled |
| `task.spawn(f, ...)` | `spawn(f)` | Runs immediately |
| `task.defer(f, ...)` | none | Runs after current work, avoids re-entrancy |
| `task.delay(t, f, ...)` | `delay(t, f)` | Consistent with the library |
| `task.cancel(thread)` | boolean flags | Stops a scheduled thread cleanly |

## Related
- [[Code Layout In Roblox Services]]
- [[Memory Leaks And Profiling]]
- [[Error Handling Logging And Testing]]
- [[Server-Authoritative Remotes]]
- [[DataStore Save Patterns]]

## Sources
- https://create.roblox.com/docs/performance-optimization/improve — avoid per-frame work, split work with task.wait
