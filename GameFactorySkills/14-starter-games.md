# Starting From a Starter Game

> Fork a whole playable game, make it the owner's own, and never break what already works.

## When to use
- The owner picks a starter on the Library page, or a new idea matches a starter's genre.
- Any task inside a game that began as a starter.

## Where they are
The owner's RoAutomation folder on this PC (its path is in your prompt as ROAUTOMATION KIT). Each
`starters/<id>/` has `starter.json` (name, genre, one-line pitch), `guide.md` (how it is built),
`base.rbxl` (the world: maps, models, screens) and `src/` (the code). Read-only: copy, then work on the copy.

## Rules
1. Read the starter's `guide.md` before touching anything.
   Why: each starter has its own wiring (how systems find each other, where saving lives); guessing breaks it.
2. Reskin first, rebuild never: new theme, names, colours and collectible models; keep the loop and systems.
   Why: the loop already plays; the owner's value is a fresh look on a proven game.
3. Replace borrowed meme characters, catalog item names and other creators' art before launch.
   Why: they are not the owner's and can get the game taken down.
4. Keep one save system: add fields to the existing one, never a second DataStore for player data.
   Why: two saves for one player fight each other and lose progress.
5. Product and pass ids start at 0 ("not for sale"). Only the Merchant puts the owner's real ids in.
   Why: a wrong id sells nothing or sells the wrong thing.
6. Rewards, rolls and kills are decided on the server; the client only shows them.
   Why: anything the client decides, an exploiter decides.
7. Check part count and play it in Studio's phone emulator before adding scenery.
   Why: some starters are already heavy (thousands of parts in view of spawn).
8. Play it once on the owner's account and read Output: swap any model, picture, sound or animation that
   doesn't load. Animations owned by another creator never play in the owner's game; publish them under the
   owner's account or use built-in poses.
9. Keep every library's licence and credit lines (for example Satchel, TopbarPlus, MIT notices).
10. Search `library/house/catalog.json` in the same folder for ready assets before making new ones.

## Lessons from launched games
