# Hack for Hearts explainer video

`hack-for-hearts-explainer.mp4`: a 3:34, 1080p motion-graphics explainer of the Hack for Hearts challenge
(Strep A → skin sores → rheumatic fever → rheumatic heart disease, who it affects, where the chain can be
stopped, the SToPPING ARF point-of-care test trial, the people involved, key words and respectful framing).

Voiceover, music and the four cinematic clips were generated with Sunra (ElevenLabs TTS, ElevenLabs Music, HappyWan).

## Source
`source/` holds the composition: `index.html` (GSAP timeline, 1920×1080), `timing.json` (scene and caption
timings measured from the voiceover), `chunks.json` (caption text), `build_timing.py` (re-times scenes
from the voiceover files) and `render.js` (Playwright frame renderer). The audio and video assets are not
committed; they live in the Sunra project "Hack for Hearts explainer video".
