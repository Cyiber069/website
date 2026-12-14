# YouTube Shorts channel: checkpoint

Last updated: 14 Dec 2026

## Objective
New faceless channel of 30 to 60 second animated explainer and story Shorts in the Zack D. Films format, later feeding 5 to 10 minute long-form videos. Own look, own voice, no copying of his scripts, characters or branding.

## Decisions so far
- Format is viable, but Shorts pay little; long-form is the money side (see first research in chat, 14 Dec).
- Scripts follow `.claude/skills/retention-shorts-script/SKILL.md` (built from five of his TikToks).
- Production kit is `.claude/skills/3d-science-shorts/` (user-supplied, MIT licence, installed unchanged).

## Done
- Kit installed and setup check prints READY (Python 3.13, Kokoro voice, word timer, OpenCV, Chrome).
- Local 3D route run end to end on the kit's turtle example (draft stills, voice, frames, MP4).
- Stills route run on the harbour example as far as voice and image prompts.
- Five reference videos transcribed with word timings and studied frame by frame.

## Known limits
- Local 3D route is free but only draws its 30 built-in block types (coast, harbour, lava, clinic, turtle, machines, crew). In this cloud container it renders about 29 frames a minute, so a 30 s short takes about 30 minutes.
- Any other story needs the stills route: about 20 to 30 pictures per short, plus a clip for each shot where a person acts.
- Higgsfield has 0 credits (free plan). Quote on 14 Dec: 1 credit per picture, 35 credits per 5 s clip. vidIQ has 2 credits.

## Next action
User decides how pictures get made for the first original test short: buy Higgsfield credits, make pictures by hand in a free image app from the prompts, or use the free `blocky-shorts` look. Then: pick a topic, write the script with the retention skill, source-check it, produce it.
