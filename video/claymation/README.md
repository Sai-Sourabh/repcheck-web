# RepCheck claymation film (LinkedIn, 9:16, 68 s)

Edit project for the claymation explainer. Clay shots were generated in ElevenLabs
(Seedance 2.0 Mini, 720p); everything else is drawn in `page.html`.

## Layout expected next to these files (not committed)
- `fr/c1 … c6/0001.jpg…` clay clips as 1080x1920 JPEG frames at 30 fps:
  `ffmpeg -i clayN.mp4 -vf "fps=30,scale=1080:1920:flags=lanczos" -q:v 2 -frames:v 240 fr/cN/%04d.jpg`
- `img/app1.png app2.png steps.png sleep.png` phone screenshots, `img/wordmark.png` (public/brand/repcheck-wordmark-red.png)
- `../src/vo.wav` the voiceover (48 kHz)

## Change one thing
- Caption text, timing, position: `SCENES` at the top of `page.html` (`|` forces a line break, `capY` moves the pill).
- Preview frames: `python3 stills.py 17 46.5` → `/tmp/st_<t>.jpg`
- Re-render one scene: `python3 scene.py app1 16 20` (writes `seg/app1.mp4`)
- Voice placement / music: `mix.py` (`CH` = source start, end, place-at)
- Join: `ffmpeg -f concat -safe 0 -i concat.txt -c copy video.mp4`, then mux `audio.wav` at CRF 14.

Only the scene you change needs re-rendering; clay clips cost credits only if regenerated.
