# 09 Luau Standards

> The code layout, typing, networking, data, performance, testing and tooling rules every script in a factory game must follow.

## Pages
- [[Code Layout In Roblox Services]]: where code lives, one entry script per side, init/start services and config modules.
- [[Strict Typing And The Task Library]]: `--!strict`, shared types, the task library and house style.
- [[Server-Authoritative Remotes]]: validating every remote, plus speed, teleport and physics sanity checks.
- [[Rate Limiting Client Requests]]: per-player token buckets for every remote and shared budget.
- [[Rojo Project Layout]]: file-based project structure, naming and sync routine.
- [[Session-Locked Saving And Retries]]: ProfileStore or custom locking, UpdateAsync saves, budgets and ordered retries.
- [[Memory Leaks And Profiling]]: connection and player cleanup, per-frame budgets, Script Profiler and MicroProfiler.
- [[MessagingService And MemoryStore]]: cross-server messages and shared short-lived state within quotas.
- [[Error Handling Logging And Testing]]: pcall edges, logging, error counting and automated tests for game math.
- [[Using Studio MCP Tools Safely]]: driving Studio through its built-in MCP server without risking live data.

## Read this first if
- You are creating any script or system: [[Code Layout In Roblox Services]] and [[Strict Typing And The Task Library]].
- You are adding a RemoteEvent or anything players trigger: [[Server-Authoritative Remotes]] and [[Rate Limiting Client Requests]].
- You are touching saves, trading or gifts: [[Session-Locked Saving And Retries]].
- Servers lag or memory climbs: [[Memory Leaks And Profiling]].
- You are working in Studio through MCP or in a Rojo project: [[Using Studio MCP Tools Safely]] and [[Rojo Project Layout]].
