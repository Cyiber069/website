# YouTube Shorts channel: checkpoint

Last updated: 14 Dec 2026

## Objective
New faceless channel of 30 to 60 second animated explainer and story Shorts in the Zack D. Films format, later feeding 5 to 10 minute long-form videos. Own look, own voice, no copying of his scripts, characters or branding.

## Decisions so far
- Format is viable, but Shorts pay little; long-form is the money side (see first research in chat, 14 Dec).
- Scripts follow `.claude/skills/retention-shorts-script/SKILL.md` (built from five of his TikToks).
- Production kit is `.claude/skills/3d-science-shorts/` (user-supplied, MIT licence, one audio fix in `scripts/encode.py`).

## Done
- Kit installed and setup check prints READY (Python 3.13, Kokoro voice, word timer, OpenCV, Chrome).
- Local 3D route run end to end on the kit's turtle example (draft stills, voice, 907 frames, 30.2 s MP4, 1080 by 1920).
- Stills route run on the harbour example: voice, image prompts, editor with captions and counters, and one living still. Stand-in pictures were used because no image credits are available.
- Five reference videos transcribed with word timings and studied frame by frame.

## Learned by running the kit (14 Dec)
- Export failed its loudness check on the Kokoro voice (too peaky for gain alone). Fixed once in `scripts/encode.py` with a peak limiter; both routes share that code and now pass at about -14.7 LUFS, under -1 dBTP. This is the only change made to the kit.
- Stills route editor: 48 s video from 18 pictures in about 90 seconds. Its default caption font is plain; pass `--font FILE.ttf` for a rounder bold one.
- Living stills: motion is subtle (texture drift, embers). The `spray` mask also grabs pale steam nearby, so box the jet tightly and check the mask preview.
- Open issue: a hand-written scene using the `pipes` and `machines` views showed large black rectangles in some draft stills. The kit's own turtle and harbour examples render clean. Cause not found (ruled out: transitions, caption hold, depth mix, the other blocks, two renders running at once). Always scan the stills sheet for black patches before a full render.

## Known limits
- Local 3D route is free but only draws its 30 built-in block types (coast, harbour, lava, clinic, turtle, machines, crew). In this cloud container it renders about 29 frames a minute, so a 30 s short takes about 30 minutes.
- Any other story needs the stills route: about 20 to 30 pictures per short, plus a clip for each shot where a person acts.
- Higgsfield has 0 credits (free plan). Quote on 14 Dec: 1 credit per picture, 35 credits per 5 s clip. vidIQ has 2 credits.

## Next action
User decides how pictures get made for the first original test short: buy Higgsfield credits, make pictures by hand in a free image app from the prompts, or use the free `blocky-shorts` look. Then: pick a topic, write the script with the retention skill, source-check it, produce it.
