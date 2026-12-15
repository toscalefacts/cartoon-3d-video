---
name: cartoon-3d-video
description: Create animated cartoon videos (MP4) with original bold-outline cartoon characters (big round heads, simple bodies, thin limbs, cel shading) living in realistic, illustrated 3D worlds (town, countryside, forest, mountains, road, beach, desert, snow, furnished rooms, detailed cars, real light and shadows), with a construction kit that builds whatever else is asked for (villages, castles, boats, trains, animals, planets, any room), plus voiceover, lip-sync, animated captions, titles, music and sound effects. Handles vertical Shorts/Reels/TikToks (15–60 s), horizontal shorts and long-form YouTube videos (3–15 min). Also has an alternative flat ink-on-paper look. Use this skill whenever the user wants an animated video, cartoon short, explainer, story video, history/curiosity/science video, faceless-channel video, animated characters or a "video con muñecos/dibujos animados", even if they only give a topic or attach a voiceover.
---

# Cartoon 3D video

Turns an idea into a finished MP4: script → voice → scenes described in a JSON spec → rendered by a Three.js engine in a headless Chromium browser → mixed with music, sound effects and captions by ffmpeg. Everything is drawn in code from original designs: no stock assets, nothing copied from existing shows or channels.

Talk to the user in their language. Text inside the video (captions, titles, signs) follows the script's language.

## What the engine gives you

- **Style `cartoon`** (default): clean thick outlines, flat colours with cel shading, round-headed characters, a textured ground plane in true perspective, gradient sky with clouds, distance fog, depth-of-field blur on far scenery, contact and cast shadows, a rounded bundled font (Fredoka) so text looks the same everywhere.
- **Style `ink`**: wobbly hand-inked lines with "boil", hatching, paper grain. Only if the user asks for a hand-drawn or paper look.
- 16 original characters (incl. an astronaut) with 16 poses, 7 expressions, walking/running, blinking, eye darts, mouth flaps synced to the voice, a sway while speaking and squash-and-stretch "takes" when expressions change.
- ~55 props (incl. Great Wall, watch tower, Earth by day/night, space station) and 16 environments (outback, desert, park, forest, farm, city, beach, snow, mountains, night, office, room, classroom, studio, greatwall, space).
- **9 real 3D worlds** (town, countryside, forest, autumn, mountains with lake, road, beach, desert, snow) with realistic light, vegetation, water and detailed cars, finished like an illustration while the cast stays 2D. **Use them by default for outdoor scenes** (spec §6a: `"bg": { "world": "forest" }` + free camera); **7 furnished 3D rooms** (living, bedroom, kitchen, classroom, office, cafe, cinema) with window light by day and lamps at night. Also: cars whose driver's door opens, pedestrian lights, a cinema front, **films playing on screens** and **seamless loops** (`"loop": true`, good for Shorts). Use the 2.5D sets only if the user asks for a simpler look.
- **A construction kit for everything else** (`references/build.md`): any building, village, vehicle, boat, machine, monument, planet, room or object is described as a list of parts in `spec.json` (25 shapes, 45 materials, hinges, spinning and swinging parts), plus ready-made houses, 35 animals that walk, swim and fly, and 8 more lands (jungle, savanna, sea, island, underwater, moon, mars, custom).
- Camera: dolly/zoom, pan, orbit (yaw), pitch, roll, shake, zoom *punches* on beats and a subtle handheld drift, all keyframed, with real parallax.
- Light and camera finish: six light presets (`day`, `morning`, `gold` sunset, `blue` dusk, `night`, `overcast`) that change the sky, haze and cast shadows, plus a post pass with glow, sun glow, colour grade, split toning, vignette and grain. Set `"light"` at the top level or per scene (spec §6b).
- Titles that bounce in, breathe and pop out on their own; words that pop in one by one; captions that pop per chunk with the spoken word highlighted and enlarged; transitions (cut, fade, slide, iris, wipe).

**Whatever the user asks for, make it.** If the place or thing is not in the catalogue, build it with the kit, in the same look; do not tell the user it is not available and do not replace it without saying so. The format stays the same: the 2D cartoon cast with outlines inside an illustrated 3D world.

Read `references/spec.md` before writing a spec, and `references/build.md` whenever the script needs a place, building, animal or object that is not listed there. Audio options are in `references/audio.md`.

## Where this runs: check once per session

The skill works both on the user's own computer (Claude Code, Claude desktop) and in a cloud code-execution sandbox (Claude.ai with code execution). Run the setup check first; it tells you what is there:

```
node <skill>/scripts/setup.mjs --check
```

If it reports something missing, run `node <skill>/scripts/setup.mjs` (no flag) to install it. It never needs admin rights: three.js goes into `scripts/node_modules`, extras into `scripts/.deps` (ffmpeg via npm `ffmpeg-static` or pip `imageio-ffmpeg`; on Linux a headless Chromium via npm `@sparticuz/chromium`). **On the user's own computer, ask before installing.** In a disposable cloud sandbox, just run it. If npm/pip have no network access there, say so plainly and stop; do not pretend to render.

Differences to keep in mind:

| | User's computer | Cloud sandbox (Claude.ai) |
|---|---|---|
| Speed | 2.5D sets 4–20 frames/s with a GPU; 3D worlds are supersampled and slower | software rendering, slow: 3D worlds take about 2–7 s per frame with 4 cores (forest and jungle are the slowest, rooms and sea the fastest). Use `--fast`, keep shorts to 15–30 s, render in the background or in parts (below) |
| Voice | local TTS (Windows/macOS) or the user's file | usually no TTS: ask for the user's recording or ElevenLabs file (uploaded files are typically in `/mnt/user-data/uploads/`) |
| Output | `<project>/out/video.mp4` | copy the final MP4 to the deliverables folder (on Claude.ai: `/mnt/user-data/outputs/`) |

Commands that may outlast a tool-call time limit (full renders in the cloud, long videos anywhere) should run in the background or in parts.

## Workflow

### 1. Intake: one round of questions

Work out from the request what you already know; ask only what is missing, in one round, with concrete options:

- **Idea**: if they only gave a topic, pitch 3–5 short video ideas (hook + angle) and let them pick.
- **Format**: vertical short (9:16, 15–60 s) · horizontal short (16:9, < 2 min) · horizontal long (16:9, 3/5/10/15 min).
- **Voice**: always ask, offering:
  1. *The skill generates it*: free local text-to-speech (`audio.mjs tts`; robotic) or, if a speech-generation tool is available in this session, an AI voice.
  2. *They record it themselves*: you give them the script; they send back an audio file.
  3. *They make it on a site such as ElevenLabs*: you give them the script formatted for it (`references/audio.md`); they send back the file.
  4. *No narration*: music and sound effects only.
- **Look**: default `cartoon`; mention `ink` exists.

### 2. Script

One sentence (or short phrase) per line: each line becomes a timing anchor, a caption and usually a camera beat. Budget about 2.5 words/second (60 s ≈ 150 words; 10 min ≈ 1500). Shorts: hook in the first line, payoff at the end, one idea. Long form: hook, then chapters of 6–15 lines, with a small recap or turn every minute or two. Check facts you state; prefer round, defensible numbers.

Show the script and get a yes before producing audio. Save it as `<project>/lines.json` (a JSON array of strings). One project folder per video: `lines.json`, `audio/`, `spec.json`, output in `out/`.

### 3. Audio

```
node scripts/audio.mjs tts   --lines <p>/lines.json --out <p>/audio [--voice "<name>"]   # generated voice
node scripts/audio.mjs split --voice <their file> --lines <p>/lines.json --out <p>/audio  # their recording
node scripts/audio.mjs music --mood calm|upbeat|playful|mystery|epic --dur <seconds> --out <p>/audio/music.wav
```

Both voice paths write `audio/voice.wav` and `audio/timeline.json` (start/end of every line). After `split`, sanity-check `timeline.json` against the text. Music duration = voice duration + 2 s. Details: `references/audio.md`.

### 4. Storyboard → spec.json

List every place, building, animal and object the script names, and decide for each one: catalogue, or built with the kit (check each built model with a still of its own before going on). Plan scenes before writing JSON: for every line decide where we are, who is on screen, what they do, what text appears and what the camera does. Then write `<p>/spec.json`. What makes it feel animated rather than a slideshow:

- **Change something every 2–4 s in shorts, every 4–8 s in long form**: a new scene, a camera move, a pose/expression change, a prop popping in, a title.
- Tie scenes to narration with `"lines": [a, b]` and time actions with line references (`"L3"`, `"L3+0.4"`, `"L3.end"`), so timing follows the real voice.
- The speaking character gets `"talk": true` (or line windows); mouth and body follow the voice.
- Give characters intent: `poses`/`exprs` timelines (think → surprised → cheer), walking with `move` + `"face": "auto"`, entering with `enter`.
- Punctuate key words with `"punch": ["L2"]` (a quick zoom bump) and a sound effect at the same time.
- Use light as mood: pick a top-level `light` that fits the story and change it per scene for an emotional turn or to show time passing (e.g. `gold` for the ending). One or two light changes per short is plenty.
- Use depth: characters at different `z`, props in front (`z` > 0) and behind; `yaw` and `zoom` camera moves so parallax shows.
- Titles: 2–5 words, `box: "banner"` or `"label"`, `maxWidth` ≈ 5.4 in vertical. They animate in and out by themselves; `"reveal": "words"` makes words pop one by one. Captions already carry the narration, so titles should add a number, a name or a punchline, not repeat the sentence.
- Reuse a consistent cast and a few environments; vary camera framing instead of inventing new places every line.
- Long videos: generate the spec programmatically or by chapters, but keep one `spec.json`.

### 5. Check stills before rendering

```
node scripts/render.mjs <p>/spec.json --stills auto      # one frame per scene → out/stills/*.jpg + sheet.jpg
node scripts/render.mjs <p>/spec.json --stills 2.5,7,12  # specific times
```

Look at `sheet.jpg` (and single stills when something looks off): nobody cut off by the frame edge, faces not hidden by captions/titles/props, characters standing on the ground, text readable and inside the frame, scenes varied. Fix and re-check. Stills are cheap; renders are not.

### 6. Render

```
node scripts/render.mjs <p>/spec.json               # → out/video.mp4 (video + mixed audio)
node scripts/render.mjs <p>/spec.json --draft       # half resolution preview
node scripts/render.mjs <p>/spec.json --fast        # without a GPU: 3D world at 3/4 size, sharp titles and captions, 24 frames/s
```

The script prints frames, workers and GPU/software mode, and at the end the output's size, duration and whether it has audio. Tell the user the estimate for anything longer than a minute or two and run it in the background.

**In parts** (cloud time limits, very long videos): render slices, then join and mix once:

```
node scripts/render.mjs <p>/spec.json --part 1/4   # … then 2/4, 3/4, 4/4 (separate calls, any order)
node scripts/render.mjs <p>/spec.json --join       # concatenates out/parts/* and mixes the audio → out/video.mp4
```

Use the same `--scale`/`--draft` flags for every part. Other flags: `--workers N`, `--cpu` (force software WebGL).

### 7. Verify and deliver

Check the summary line render.mjs prints (resolution, duration ≈ voice + tail, `audio: yes`), extract 2–3 frames from the final file with ffmpeg and look at them, then deliver the MP4 (cloud: copy it to the outputs folder) with a short report: length, format, scenes, voice source. Offer concrete tweaks (pacing, a scene, music mood, caption style, a better voice).

## Troubleshooting

- `three is not installed` / `ffmpeg not found` / `No Chrome…` → run `node scripts/setup.mjs`.
- `GPU WebGL unavailable here: using software rendering` → normal in sandboxes and servers; use `--fast`. Before a full render, time one second (`--from 1 --to 2 --out test.mp4`), multiply, and tell the user the estimate; if it is too long, offer a shorter video, fewer forest scenes, 2.5D sets, or rendering on their own computer with Claude Code (a graphics card is many times faster).
- Page error → the message names the bad layer/prop; check names against `references/spec.md`.
- Mouth not moving → the character needs `"talk": true` or line windows, and `audio.voice` must exist.
- No TTS engine → ask the user for a recording/ElevenLabs file, or render without voice.
- Text cut off at the edges → lower `size` or set `maxWidth`.
