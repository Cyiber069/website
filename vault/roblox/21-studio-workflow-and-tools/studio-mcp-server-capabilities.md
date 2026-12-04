# Studio MCP Server Capabilities And Limits

> Know exactly what Roblox Studio's built-in MCP server can and cannot do, so an agent picks the right tool first time and never claims work it could not have done.

## When to use
- Planning an agent task that will run through the built-in Studio MCP server.
- Choosing between execute_luau, multi_edit, generation tools, subagents and manual owner steps.
- Explaining to the owner why a step (publishing, first save, multiplayer test) needs them.

## Rules
1. Check the server is on before starting: Assistant, then Manage MCP Servers, then Enable Studio as MCP server; a green indicator shows how many clients are connected. Why: tool calls fail confusingly when the toggle is off or Studio is outdated.
2. Treat the server as local stdio only: it runs on the owner's computer beside Studio and is reached through the Studio binary path, not over the network. Why: a cloud agent without the owner's machine attached cannot reach Studio at all, so plan file work instead.
3. Pass `studio_id` on every call and get it from `list_roblox_studios`, which also returns the place name and place ID. Why: with two Studio windows open, a call without the right ID edits the wrong game.
4. Call `get_studio_state` before anything that depends on play mode. Why: it reports whether a playtest is running and which data models (Edit, Server, Client) exist right now.
5. Use `multi_edit` for script changes and `execute_luau` for instance or property changes; `multi_edit` creates the script if the path does not exist. Why: multi_edit keeps several edits to one script in a single operation instead of fragile string surgery in Luau.
6. Remember the search caps: `script_search` returns at most 10 fuzzy name matches and `script_grep` at most 50 hits. Why: a grep that hits the cap has hidden results, so narrow the pattern before concluding something is absent.
7. Use `search_game_tree` with path, type and keyword filters plus a depth limit, then `inspect_instance` on the few hits. Why: dumping the whole tree wastes context and still misses attributes that inspect_instance shows.
8. Hand broad exploration or a scripted playtest to the `subagent` tool (explore or playtest type) when the task has many steps. Why: the subagent works in its own context and returns a report, keeping the main agent's context clean.
9. Treat a Playtest Agent "Pass" as a hint, not proof: Roblox lists false passes, a 50-turn limit, early stops on repeated identical calls, a daily cap and no real-time reflexes. Why: the beta has limited observability, so confirm important results with console output and screenshots.
10. Give the playtest subagent one single-purpose scenario using the game's real UI and object names (for example "open ShopGui, buy Sword, check Backpack"). Why: vague goals produce Inconclusive or Error results.
11. Do not ask the playtest subagent for multiplayer, drag-and-hold or fast-reflex tests. Why: multiplayer is not available in it yet and timing-based actions are reported as unreliable.
12. Use `generate_mesh`, `generate_material`, `generate_avatar` and `generate_animation` (up to 10 seconds, R15) for placeholders and quick props, and log every generated asset. Why: generated assets still need art-direction review and a record of what was made by AI.
13. Prefer `generate_procedural_model` for buildable props, then poll it with `wait_job_finished`. Why: the result is made of primitive parts, so a human can still edit it, and the job is asynchronous.
14. Use `search_asset` with type, price and scope filters and insert with `insert_asset` only after the vetting in [[Creator Store Asset Vetting]]. Why: the search reaches both the Creator Store and the owner's inventory, and Store models can carry scripts.
15. Use `store_image` to turn a local file into a URI for other tools and `upload_image` for batches from HTTP URLs. Why: generation and upload tools take URIs, not file paths.
16. Fetch Roblox docs through `http_get` (allowed documentation URLs only) or the `skill` tool rather than guessing API details. Why: the API changes monthly and the built-in fetch is limited to trusted docs.
17. Never treat `save_place` as shipping: it saves like File, Save and can attach a version note, but players see nothing until the owner publishes. Why: the docs state save_place never publishes.
18. Ask the owner to save a brand-new place manually once before the agent works on it. Why: the agent cannot save a place that has never been saved.
19. Expect `submit_feedback` reports to be sent without asking, but announce each one and stop if the owner objects. Why: the tool sends no source code or personal data, yet the owner should know.
20. Know what MCP cannot see: script type-checker errors and warnings are not exposed to MCP or plugins. Why: an agent must run code or read the Script Analysis window via the owner to catch type errors.

## Checklist
- [ ] `list_roblox_studios` called and the right `studio_id` used throughout.
- [ ] `get_studio_state` checked before play-dependent steps.
- [ ] Any grep that returned 50 hits was re-run with a narrower pattern.
- [ ] Playtest subagent results confirmed with console output or screenshots.
- [ ] Every generated or inserted asset is listed in the hand-off.
- [ ] Hand-off says "saved, not published".

## Examples
| Need | Best tool | Not this |
| --- | --- | --- |
| Rename a remote across 3 scripts | `script_grep` then `multi_edit` | `execute_luau` string replace on Source |
| Set Anchored on 400 parts | `execute_luau` (Edit) | 400 `inspect_instance` calls |
| "Does buying a sword work?" | playtest subagent plus `get_console_output` | trusting Pass alone |
| Placeholder rock | `generate_procedural_model` | free model from an unknown creator |
| Ship the update | owner presses Publish | `save_place` |

## Related
- [[Using Studio MCP Tools Safely]]
- [[Automated Checks In Studio]]
- [[Agent Session Checklist In Studio]]
- [[Building Maps Fast In Studio]]
- [[Studio Test Modes]]

## Sources
- https://create.roblox.com/docs/studio/mcp — enable steps, stdio transport, full tool list, studio_id, datamodel_type, caps of 10 and 50, save_place never publishes, never-saved places
- https://devforum.roblox.com/t/studio-beta-studio-assistant-mcp-playtest-agent/4566767 — playtest subagent results, false passes, 50-turn limit, daily cap, no multiplayer
- https://devforum.roblox.com/t/new-studio-testing-apis-and-assistant-improvements/4657854 — VirtualInput behind input tools, type errors not exposed to MCP, 8 simulated clients
- https://create.roblox.com/docs/parts/procedural-models — procedural models via Assistant or MCP, primitive-part output
