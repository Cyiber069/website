# Creator Store Asset Vetting

> Treat every free model, plugin and audio clip from the Creator Store as untrusted until you have read its scripts, checked its cost and confirmed you may use it, so no backdoor, lag bomb or rights problem reaches a live game.

## When to use
- Before inserting anything from the Toolbox or Creator Store.
- Before installing a Studio plugin.
- When a live game shows strange admin commands, teleports, prompts or chat messages.

## Rules
1. Treat every inserted model as untrusted code until you have read every script inside it. Why: scripts in an asset can run automatically as soon as it is in the game.
2. Check the details page first: creator, ratings and reviews, triangle, vertex and script counts, and the preview. Why: a "decoration" listing that contains scripts, or a brand-new account re-uploading a popular model, is a warning sign.
3. Prefer assets from verified and established creators. Why: verified accounts are identity-checked and established creators have a reputation to lose.
4. Insert new assets into an empty test place, not the live game, and inspect them there. Why: a malicious script cannot reach your real game's data or players from a scratch place.
5. If you only need the visuals, use Disable Scripts on insert, then delete every script you did not ask for. Why: decoration never needs code, and a removed script cannot run.
6. Search the inserted asset's scripts for require, getfenv, setfenv, loadstring, reversed or encoded strings, InsertService, HttpService, TeleportService and MarketplaceService prompts. Why: these are the usual ways a backdoor loads remote code, hides itself or monetises your players.
7. Treat require with a numeric asset ID as remote code you do not control and remove it unless it is a well-known, deliberately chosen module. Why: the module's owner can change what it does at any time.
8. Treat obfuscated code, very long single-line scripts and scripts hidden inside meshes, parts or deep folders as malicious. Why: legitimate creators have no reason to hide code, and the Creator Store restricts obfuscation and remote-code loading.
9. Check imported models for unanchored parts, huge invisible parts, hidden welds and very high triangle counts. Why: a lag bomb hurts players as much as a script backdoor.
10. Install plugins only from trusted creators, read the permissions they request (script injection, HTTP access), and remove plugins you no longer use. Why: a plugin runs with your Studio access and can edit every script in every place you open.
11. Keep HttpService requests disabled unless the game needs them. Why: it removes the easiest route for injected code to talk to outside servers.
12. Only use assets you are allowed to use: they must follow Roblox's terms and IP rules, and restricted assets need the owner's permission or they will not load. Why: assets copying brands, games or characters can get your game moderated even if they were free.
13. Use Creator Store music only inside Roblox, and remember that a Creator Store song added in Studio is granted to the user who inserted it, not automatically to collaborators or groups. Why: DistroKid music is licensed for Roblox use only, and group games can hit permission gaps.
14. Log every third-party asset in the project notes with its ID, creator, date and what you changed or removed. Why: if a creator is later found malicious or an asset is taken down, you can find every copy fast.
15. Replace key placeholder free models (anything in the first view, thumbnails or the core loop) with your own or commissioned art before launch. Why: popular free models appear in hundreds of games and make yours look generic.
16. Report malicious assets with Report Item on their details page. Why: it gets the asset removed before it infects other games.

## Checklist
- [ ] The asset was inserted and inspected in a scratch place first.
- [ ] Every script was read, or scripts were disabled and deleted.
- [ ] A keyword search found no unexplained require, getfenv, loadstring or remote calls.
- [ ] Part count, anchoring and triangle count were checked.
- [ ] Plugins in use are trusted and their permissions reviewed.
- [ ] The asset is allowed for use and logged in the project notes.

## Examples
Studio command bar scan of a selected model (read the results; a match is a prompt to read, not proof of malice):

```lua
local Selection = game:GetService("Selection")
local patterns = { "require", "getfenv", "setfenv", "loadstring", "InsertService", "HttpService", "TeleportService", "PromptPurchase", "reverse" }
for _, root in Selection:Get() do
	for _, d in root:GetDescendants() do
		if d:IsA("LuaSourceContainer") then
			local ok, source = pcall(function() return (d :: any).Source end)
			print("SCRIPT", d:GetFullName())
			if ok then
				for _, p in patterns do
					if string.find(source, p, 1, true) then
						print("   contains", p)
					end
				end
			end
		end
	end
end
```

Signs of a backdoored free model, described generally:

| Sign | What it usually means |
|---|---|
| Script inside a mesh or decorative part | Hidden loader |
| require with a long number | Remote code from another account |
| Very long one-line or unreadable script | Obfuscated payload |
| Creator is a new account re-uploading a famous model | Copy with injected code |

## Related
- [[Terrain Versus Parts And Modular Kits]]
- [[Mesh And Texture Budgets]]
- [[Sound Effects And Music]]
- [[Animation Ownership And Publishing]]
- [[Server-Authoritative Remotes]]

## Sources
- https://create.roblox.com/docs/production/creator-store — scripts can run automatically, Disable Scripts, restrictions on obfuscation and remote-code loading, details page signals, verified creators, reporting.
- https://devforum.roblox.com/t/how-to-detectfind-a-backdoor/569640 — searching for require and getfenv, scripts hidden in parts, suspicious creators, false positives.
- https://create.roblox.com/docs/projects/assets/privacy — restricted assets need permission to load.
- https://create.roblox.com/docs/projects/assets/packages — packages from others may contain malicious scripts.
- https://devforum.roblox.com/t/amplify-your-experiences-with-new-music/3164792 — DistroKid music for Roblox use only, inventory grant per inserting user, groups cannot acquire yet.
