# Hack for Hearts explainer video

`hack-for-hearts-explainer.mp4`: a 3:34, 1080p motion-graphics explainer of the Hack for Hearts challenge
(Strep A → skin sores → rheumatic fever → rheumatic heart disease, who it affects, where the chain can be
stopped, the SToPPING ARF point-of-care test trial, the people involved, key words and respectful framing).

`hack-for-hearts-short.mp4`: a 59-second vertical (1080×1920) short for social / quick sharing, covering the
same chain in brief: the sore, Strep A, rheumatic fever, the 94% figure, today's lab wait, the 15-minute clinic test, and the 2031 goal.

Voiceover, music and the four cinematic clips were generated with Sunra (ElevenLabs TTS, ElevenLabs Music, HappyWan).

## Source
`source/` holds the composition: `index.html` (GSAP timeline, 1920×1080), `timing.json` (scene and caption
timings measured from the voiceover), `chunks.json` (caption text), `build_timing.py` (re-times scenes
from the voiceover files) and `render.js` (Playwright frame renderer). The audio and video assets are not
committed; they live in the Sunra project "Hack for Hearts explainer video".

The short uses `short.html` (1080×1920), `short_timing.json`, `short_script.json`, `build_short.py` and `render_s.js`.
