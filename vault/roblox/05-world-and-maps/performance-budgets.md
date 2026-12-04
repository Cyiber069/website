# Part Count And Performance Budgets

> Decide a frame-rate and memory target on a low-end phone before detailing the map, then measure after every zone and treat any breach as a bug.

## When to use
- Before detailing a blocked-out map.
- After adding a zone, a new effect system or a batch of assets.
- When players report lag, overheating or crashes on phones.

## Rules
1. Measure your own budget instead of copying numbers: detail one representative zone, run it on the weakest phone you can test (or the closest emulation), and record frame rate, client memory and instance count. Why: the right numbers depend on your style and audience, and a budget nobody measured is a guess.
2. Write the per-zone allowance (instances, unique meshes, emitters, lights) into the project notes next to the device it was measured on. Why: a written number is what lets an agent say "stop adding".
3. Measure after each zone is detailed, not at the end. Why: performance is lost one harmless addition at a time and is hard to claw back later.
4. Profile before optimising: use the MicroProfiler and Render Stats (Shift+F2) to see whether a slow frame is physics, rendering or scripts. Why: guessing optimises the wrong thing.
5. Anchor everything that does not need to move. Why: each unanchored part is simulated by physics, and cost scales with moving bodies and their contacts.
6. Reuse the same meshes and textures as much as possible. Why: identical meshes with the same textures are drawn in one call, while variety multiplies draw calls.
7. Set MeshPart.RenderFidelity to Automatic or Performance unless close-up detail is essential. Why: distant copies then use lower detail.
8. Use Box or Hull CollisionFidelity for small and medium decorative meshes, and an invisible simple collider for large complex ones. Why: precise collision geometry is expensive and stays in memory.
9. Turn off CanCollide, CanTouch and CanQuery on pure decoration. Why: the engine then skips collision, touch and raycast work for those parts.
10. Turn off CastShadow on small or distant details and limit dynamic lights. Why: shadow rendering is one of the larger costs on mobile.
11. Avoid stacking transparent surfaces and large or numerous particles. Why: overlapping transparent pixels are drawn several times, and particles batch poorly.
12. Run cosmetic motion (spinning coins, bobbing pickups, idle NPC animation) on each client, not on the server. Why: server-moved parts replicate to every client and cost server physics for things that do not affect rules.
13. Use AnimationController instead of Humanoid for static or decorative NPCs, and disable unused Humanoid states on the ones that need a Humanoid. Why: Humanoids are among the most expensive instances.
14. Spawn NPCs only near players and pool them instead of destroying and recreating. Why: creation and destruction cause spikes, and NPCs nobody sees still cost.
15. Avoid resizing or rescaling characters and large assemblies during play where possible. Why: scale changes trigger expensive rebuilds of character render data.
16. Keep ReplicatedStorage and ReplicatedFirst lean. Why: everything in them is sent to every client before play begins, which lengthens joining on slow connections.
17. Offer a low-detail setting that hides decoration tagged as optional. Why: players on weak devices can keep playing instead of leaving.

## Checklist
- [ ] A written budget exists with the device or emulation it was measured on.
- [ ] All static geometry is anchored.
- [ ] Decorative parts have collision, touch and query off, and small ones cast no shadows.
- [ ] Meshes are reused and RenderFidelity is not Precise without a reason.
- [ ] Cosmetic motion and NPC animation run on clients.
- [ ] Frame rate and memory were measured in the busiest area with a full server.
- [ ] ReplicatedStorage holds only what clients actually need.

## Examples
Quick Studio command bar audit for decorative parts that still collide (run on a copy, review before changing):

```lua
local count = 0
for _, d in workspace:GetDescendants() do
	if d:IsA("BasePart") and d:HasTag("Decor") and d.CanCollide then
		count += 1
	end
end
print("Decor parts still colliding:", count)
```

Where costs come from:

| Cost | Typical cause | Fix |
|---|---|---|
| Physics | Unanchored props, droppers | Anchor, cap, simulate |
| Draw calls | Many unique meshes or materials | Reuse meshes, trim sheets |
| Fill rate | Big particles, stacked transparency | Smaller, fewer, opaque where possible |
| Memory | Large unique textures | 512 or smaller, tint shared textures |
| Scripts | Per-frame loops over many objects | Event-driven or low-rate updates |

## Related
- [[StreamingEnabled Setup]]
- [[Mesh And Texture Budgets]]
- [[Lighting And Readability]]
- [[Feedback And Juice]]
- [[Playtest Checklist For PC And Phone]]
- [[12 Mobile and Performance]]

## Sources
- https://create.roblox.com/docs/performance-optimization/improve — draw calls and instancing, RenderFidelity, CollisionFidelity, CastShadow, transparency, Humanoid costs, NPC pooling, scale changes, lean ReplicatedStorage.
- https://create.roblox.com/docs/effects/particle-emitters — fill-rate and overdraw costs of particles.
