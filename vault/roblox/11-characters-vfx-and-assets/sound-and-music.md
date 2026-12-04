# Sound Effects And Music

> Give every action a short, consistent sound, keep music optional and on-mood, and only use audio you are allowed to use, so the game feels responsive and stays safe from takedowns.

## When to use
- Adding feedback sounds to clicks, hits, pickups, purchases and UI.
- Choosing, uploading or licensing music.
- Building volume settings or fixing audio that is too loud, too quiet or missing.

## Rules
1. Give every player action a sound, kept short (rule of thumb: under one second for clicks, hits and pickups). Why: sound is the cheapest feedback layer and the one players miss most when it is absent.
2. Normalise loudness so effects of the same importance play at the same volume. Why: one sound much louder than the rest makes players mute the game.
3. Route audio into separate groups for music, effects and UI, and give players volume or mute controls for at least music and effects. Why: many players listen to their own music, and a mute option keeps them playing instead of leaving.
4. Use the newer audio objects (AudioPlayer, AudioEmitter, AudioListener, AudioDeviceOutput and Wires) for new audio systems, and keep Sound objects only for simple cases. Why: Roblox now discourages Sound, SoundGroup and SoundEffect in favour of the modular audio objects.
5. Play UI and personal feedback sounds as non-positional 2D audio on the client. Why: they should sound the same wherever the camera is.
6. Play world events (a boss roar, a door, another player's hatch) as positional audio with a distance falloff tuned to the map. Why: positional sound tells players where things happen and stops distant noise filling the mix.
7. Play the acting player's feedback sounds on their client immediately, and have the server trigger only shared world sounds. Why: client playback has no delay and server-played sounds replicate to everyone.
8. Randomise pitch slightly on repeated effects, and step pitch up along combos or streaks. Why: identical repeats grate, rising pitch signals a growing reward.
9. Give each rarity tier or milestone its own sting that escalates with value. Why: players learn to recognise a rare drop by ear before they look.
10. Use a seamless looping music track per zone or mode and crossfade when the player changes area. Why: abrupt cuts and audible loop seams feel broken.
11. Stay inside the upload limits: files under 20 MB and 7 minutes, 48 kHz or lower, MP3, OGG, WAV or FLAC, and 2,000 free imports per 30 days for ID-verified creators (100 if not). Why: uploads outside the limits are rejected and the monthly cap can block a launch day.
12. Never upload music or sounds you do not hold the rights to. Why: uploads are checked for copyright and infringing audio gets removed, which leaves silence or errors in your game.
13. Prefer the Creator Store audio library for music and effects, and use Creator Store music only inside Roblox. Why: it has a large free library cleared for use on Roblox, and DistroKid music is licensed for Roblox only.
14. Grant your private audio to the experience (or upload it under the group for group games). Why: new audio is private to its uploader by default and fails to play where it was not granted.
15. Load only the audio needed for the current area instead of everything at join. Why: audio is part of client memory and join time.
16. Test the mix on phone speakers at low volume. Why: phone speakers drop bass, so effects that rely on low frequencies vanish for many players.

## Checklist
- [ ] Every core action has a short sound with consistent loudness.
- [ ] Music and effects have separate volume or mute controls.
- [ ] UI sounds are 2D; world sounds are positional with tuned falloff.
- [ ] Music loops seamlessly and crossfades between areas.
- [ ] All audio is owned, granted or from the Creator Store library.
- [ ] Private audio is granted to the experience.
- [ ] The mix was checked on phone speakers.

## Examples
Simple 2D effect with pitch variation, using the audio object chain on the client:

```lua
--!strict
local SoundService = game:GetService("SoundService")

local output = Instance.new("AudioDeviceOutput")
output.Parent = SoundService

local function makePlayer(assetId: string): AudioPlayer
	local player = Instance.new("AudioPlayer")
	player.Asset = assetId
	player.Parent = SoundService
	local wire = Instance.new("Wire")
	wire.SourceInstance = player
	wire.TargetInstance = output
	wire.Parent = player
	return player
end

local click = makePlayer("rbxassetid://0") -- replace with your granted sound

local function playClick()
	click.PlaybackSpeed = 0.95 + math.random() * 0.1
	click.TimePosition = 0
	click:Play()
end

return playClick
```

A typical simulator sound list: click tick, coin pickup (pitch rises with streak), purchase confirm, error buzz, gate unlock sting, rarity stings per tier, level-up fanfare, ambient loop per zone, lobby music.

## Related
- [[Hit Reward And Rarity Effects]]
- [[Feedback And Juice]]
- [[Creator Store Asset Vetting]]
- [[Menus And Shop Screens]]
- [[Mesh And Texture Budgets]]

## Sources
- https://create.roblox.com/docs/audio/assets — upload limits, formats, sample rate, privacy defaults, sound effect versus song classification, Creator Store library.
- https://create.roblox.com/docs/audio/objects — audio objects, 2D versus 3D setups, Sound discouraged, distance attenuation, effects.
- https://create.roblox.com/docs/reference/engine/classes/Sound — PlaybackSpeed, TimePosition, Loaded and deprecated members.
- https://devforum.roblox.com/t/amplify-your-experiences-with-new-music/3164792 — DistroKid music in the Creator Store, Roblox-only use, Audible Magic screening.
- https://create.roblox.com/docs/performance-optimization/improve — load only the audio needed for the current section.
