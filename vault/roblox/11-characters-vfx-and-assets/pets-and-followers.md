# Pets And Followers

> Keep pet ownership and stats on the server, render every follower on clients with one cheap movement loop, and make variants from shared models, so pet games feel alive without sinking frame rate.

## When to use
- Building pet, companion or follower systems for simulators and collection games.
- Adding pet variants (shiny, golden, rainbow and similar).
- Fixing jittery, laggy or exploitable pets.

## Rules
1. Keep pet inventory, equipped pets and stat multipliers on the server and save them with your normal data pattern. Why: pets are economy items and must never be granted or boosted by the client.
2. Replicate only lightweight data (for example an attribute on the player listing equipped pet ids), and let each client clone the matching models from ReplicatedStorage. Why: server-moved models send position updates for every pet to every player.
3. Move all followers on a client with one loop that updates every pet, not one script or connection per pet. Why: one loop is cheaper and easier to throttle than dozens of connections.
4. Make follower models anchored, non-colliding and massless, with CanTouch and CanQuery off. Why: followers should never push players, trigger touches or block raycasts.
5. Place pets in formation slots computed from their index (an arc or ring behind the player) and ease toward the slot each frame. Why: fixed slots stop pets overlapping and easing hides network jitter.
6. Raycast for ground height only every few frames or when the player moves far, not every pet every frame. Why: per-pet per-frame raycasts were the main cost in community follower tests.
7. Animate idle motion (bob, hover, wobble) with simple maths on the CFrame rather than Animations for basic pets. Why: a sine-wave bob is nearly free and looks lively.
8. Cap equipped pets and offer more slots as an upgrade or pass (rule of thumb: start at three or four). Why: the cap protects performance and doubles as a progression and monetisation lever.
9. Hide or simplify other players' pets beyond a distance, and update far pets less often. Why: in a full server most followers on screen are someone else's.
10. Build variants from the same mesh with a different colour, material or a small effect, not a new mesh per variant. Why: shared meshes render together and keep memory flat as the catalogue grows.
11. Keep each pet model light: a few parts or one mesh, and no scripts inside the model. Why: dozens of pets per server multiply every part and script.
12. Snap followers to their slots immediately after the owner teleports. Why: otherwise pets visibly race across the map.
13. Keep client-rendered pets in a client-side folder rather than under the character, and clean them up when the owner leaves. Why: they then never fight with streaming or the server's character model.
14. Decide pet actions that affect rewards (attacking coins, mining) on the server, and only animate them on the client. Why: the reward must be server-authoritative even if the motion is cosmetic.
15. Show a pet's name, rarity and level on a BillboardGui only for the owner or on hover. Why: labels on every pet in a full server clutter the screen.
16. Lock pets involved in a trade on the server until the trade completes or cancels, and log every trade. Why: duplication bugs in trading destroy pet economies.

## Checklist
- [ ] The server owns pet inventory, equipping and multipliers.
- [ ] Clients render pets from replicated ids, not server-moved models.
- [ ] One client loop moves all pets; ground checks are throttled.
- [ ] Pet parts are anchored and have collision, touch and query off.
- [ ] Equipped pets are capped and distant pets are culled or slowed.
- [ ] Variants reuse meshes.
- [ ] Trades lock pets on the server.

## Examples
Client follower loop (one loop for every visible pet):

```lua
--!strict
local RunService = game:GetService("RunService")

type Follower = { model: Model, owner: Player, slot: number }

local followers: { Follower } = {}
local SPACING = 4

local function slotOffset(slot: number, total: number): CFrame
	local angle = math.rad(-60 + (120 / math.max(total - 1, 1)) * (slot - 1))
	return CFrame.new(math.sin(angle) * SPACING, 0, math.cos(angle) * SPACING + 3)
end

RunService.Heartbeat:Connect(function(dt)
	local t = os.clock()
	for _, f in followers do
		local character = f.owner.Character
		local root = if character then character:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
		if root then
			local goal = root.CFrame * slotOffset(f.slot, 3) * CFrame.new(0, math.sin(t * 3 + f.slot) * 0.3, 0)
			local current = f.model:GetPivot()
			f.model:PivotTo(current:Lerp(goal, math.min(dt * 10, 1)))
		end
	end
end)

return followers
```

Variant ladder from one mesh: normal, then a golden material, then a rainbow colour cycle plus a low-rate sparkle emitter. Pet-collection games commonly let players combine several copies of a pet into the next variant, which gives duplicates a use.

## Related
- [[Hit Reward And Rarity Effects]]
- [[Mesh And Texture Budgets]]
- [[DataStore Save Patterns]]
- [[Server-Authoritative Remotes]]
- [[10 Rarity and RNG]]
- [[Part Count And Performance Budgets]]

## Sources
- https://devforum.roblox.com/t/how-to-make-a-very-optimized-pet-follower/3235258 — client-created pet models from lightweight server data, AlignPosition versus CFrame, per-pet raycast cost.
- https://create.roblox.com/docs/performance-optimization/improve — anchoring, disabling collision, pooling, client-side animation of cosmetic objects.
- https://create.roblox.com/docs/workspace/streaming — client-side changes lost on stream-out, keep cosmetic content out of streaming paths.
