# cartoon-3d-video

**A skill for Claude that makes animated cartoon videos**: original characters with big round heads and thick outlines, in real 3D worlds with sunlight, shadows, vegetation, water, detailed cars and furnished rooms, finished like an illustration. It also adds voice, lip sync, animated captions, music and sound effects. You give it a topic and get back a finished MP4.

![3D worlds and rooms made with the skill](docs/preview.gif)

![Stills: village, castle, sailing boat, volcano with a dinosaur, windmill with animals, jungle, hospital and snowy cabin](docs/stills.jpg)

> The scenes above are in [`examples/construye-todo`](examples/construye-todo). More in [`examples/mundos-3d`](examples/mundos-3d) and [`examples/interiores-3d`](examples/interiores-3d). Narrated example in [`examples/gran-muralla`](examples/gran-muralla): a 32 s vertical short made with a single prompt: *«crea un short sobre la Gran Muralla China»* ("make a short about the Great Wall of China").

*(Spanish summary at the end · Resumen en español al final)*

## New in 2.3

**Faster without a graphics card** (Claude.ai and other cloud sandboxes), with almost the same picture:

- The world is no longer drawn twice per frame, and what the camera cannot see is skipped.
- New `--fast` mode: titles and captions stay sharp, the 3D world is drawn at 3/4 size, 24 frames/s.
- In a test limited to 4 CPU threads, 2 seconds of a detailed scene took 124 s, down from 269 s with the setting recommended before.
- Claude now times a short sample and tells you the estimate before a full render.

Still slow for long videos: a computer with a graphics card is many times faster.

## New in 2.2

**Ask for (almost) anything.** If a place or a thing is not in the catalogue, Claude now builds it from parts, in the same look:

- **Construction kit**: 25 shapes and 45 materials (stone, slate, tile, thatch, brick, planks, metal, glass, lava...), with parts that spin, swing, open or repeat. Everything is described in `spec.json`.
- **Houses in one line**: walls, roof, doors that open, shutters, flower boxes, smoking chimneys. Combine them into villages, castles, farms or churches.
- **More than 30 animals** that walk, swim and fly.
- **More places**: jungle, savanna, sea, island, underwater, moon, Mars, custom land and rooms of any kind.
- Less memory in videos with many different places.

Very complex things (real monuments, intricate machines) come out simplified. Examples: [`examples/construye-todo`](examples/construye-todo).

## New in 2.1

- **Films on screens**: play any MP4 on a screen inside the video, and zoom in until it fills the picture.
- **Cinema**: a theatre with a vertical screen, and its front on the street.
- **Seamless loops**: the last frame runs into the first one, music included. Good for Shorts.
- **Cars with a driver** at the wheel and a door that opens, plus pedestrian lights.
- Fixed a black square that could appear for one frame in bright scenes.

Example with all of it: [`examples/cine-bucle`](examples/cine-bucle).

## New in 2.0

- **9 real 3D worlds**: town, countryside, forest, autumn, mountains with a lake, road, beach, desert and snow.
- **6 furnished rooms**: living room, bedroom, kitchen, classroom, office and café. Sun through the windows by day, lamps at night.
- **Detailed cars** (sedan, hatchback, SUV, taxi) with curved glass, an interior and working headlights, plus traffic lights.
- **17 pieces of furniture** you can place in any 3D world.
- **Six kinds of light**: day, morning, sunset, dusk, night and overcast.
- **Sharper picture**: with a GPU, 3D scenes are drawn larger and scaled down.

## What it does

1. **Suggests ideas** for the topic and asks for the format: vertical short (9:16), horizontal short or long video (3–15 min).
2. **Writes the script** and shows it to you before going further.
3. **Voice**: it asks where it comes from. It can generate it, you can record it yourself, or you can make it on a site like ElevenLabs (it gives you the script ready to paste). It then splits the audio line by line to sync everything.
4. **Storyboard**: scenes, characters, poses, expressions, titles, camera and transitions, all in a `spec.json`.
5. **Renders** it with Three.js in a headless browser, then mixes the voice with synthesised music (which dips under the voice) and sound effects. Loudness is normalised to −14 LUFS.

Everything is drawn in code: no image libraries, and no characters copied from existing series or channels.

**It includes:**
- 16 characters, 16 poses and 7 expressions.
- 9 real 3D worlds, 7 furnished 3D rooms, cars and furniture.
- A construction kit for any other building, vehicle, animal, object or place.
- 55+ objects and 16 simpler 2.5D environments (outback, desert, park, forest, farm, city, beach, snow, mountains, night, office, room, classroom, studio, Great Wall, space).
- Titles that bounce, captions with the spoken word highlighted, zoom "punches" on key words, and characters that move while they speak.
- An alternative hand-drawn ink-on-paper style.

## Installation

### Claude Code (CLI or Claude desktop app → Code tab)

Option A, as a plugin:

```
/plugin marketplace add toscalefacts/cartoon-3d-video
/plugin install cartoon-3d-video@cartoon-3d-video
```

Option B, copying the skill folder:

```bash
git clone https://github.com/toscalefacts/cartoon-3d-video
cp -r cartoon-3d-video/skills/cartoon-3d-video ~/.claude/skills/
```

On Windows: copy `skills\cartoon-3d-video` to `%USERPROFILE%\.claude\skills\`.

### Claude.ai (web chat) and the Claude desktop chat

1. Download [`dist/cartoon-3d-video.skill`](dist/cartoon-3d-video.skill).
2. In **Settings → Capabilities**, turn on code execution and **Skills**, then upload the file.
3. For the first video, Claude installs what it needs inside its sandbox (three.js, ffmpeg and a Chromium browser, from npm and pip). This needs the sandbox to have network access to package managers.

In the cloud there is no graphics card, so rendering is slower. The skill uses software rendering with its `--fast` mode (roughly a minute of work per second of video with 4 CPU threads, more in forests) and, for long videos, renders in parts. For the voice, upload your recording or your ElevenLabs file.

## Requirements (on your computer)

- **Node.js 18+**.
- **ffmpeg** and **Chrome / Edge / Chromium**. If you don't have them, `node scripts/setup.mjs` gets them without admin rights.
- Optional local voice: Windows (SAPI voices), macOS (`say`), Linux (`espeak-ng` or Piper).

Check your setup:

```bash
node skills/cartoon-3d-video/scripts/setup.mjs --check
```

## Usage

Just ask Claude for it:

> Make a 30-second vertical short about why flamingos are pink

> Animated 5-minute video about the history of money, horizontal, with my voice (attached)

You can also run it by hand (see [`SKILL.md`](skills/cartoon-3d-video/SKILL.md) and [`references/spec.md`](skills/cartoon-3d-video/references/spec.md)):

```bash
cd skills/cartoon-3d-video/scripts
node audio.mjs tts --lines ../../../examples/gran-muralla/lines.json --out ../../../examples/gran-muralla/audio
node audio.mjs music --mood mystery --dur 34 --out ../../../examples/gran-muralla/audio/music.wav
node render.mjs ../../../examples/gran-muralla/spec.json --stills auto   # review stills
node render.mjs ../../../examples/gran-muralla/spec.json                 # final video

# 3D worlds (use interiores-3d for the rooms)
node audio.mjs music --mood upbeat --dur 25 --out ../../../examples/mundos-3d/audio/music.wav
node render.mjs ../../../examples/mundos-3d/spec.json

# cinema, opening car door and seamless loop
node audio.mjs music --mood playful --dur 24 --out ../../../examples/cine-bucle/audio/music.wav
node render.mjs ../../../examples/cine-bucle/spec.json

# houses, animals, castle, boat, moon... built from parts
node audio.mjs music --mood playful --dur 35 --out ../../../examples/construye-todo/audio/music.wav
node render.mjs ../../../examples/construye-todo/spec.json
```

| Where | Speed (1080×1920, 30 fps) |
|---|---|
| PC with a GPU (GTX 1660), 3D worlds | ~7 frames/s → a 30 s short in ~2 min |
| PC with a GPU (GTX 1660), 3D rooms | ~6 frames/s → a 30 s short in ~2.5 min |
| No GPU (software, `--fast`, 24 fps), 3D worlds, limited to 4 CPU threads | ~0.4 frames/s in a countryside scene → a 30 s short in ~30 min |

Forests are slower and rooms faster. The no-GPU figure was measured on a PC limited to 4 threads, not on Claude.ai. Rendering a 3D room at 1080p takes about 3.5 GB of memory.

## How it works

```
lines.json ──► audio.mjs (voice + timeline.json, music, sfx)
spec.json  ──► render.mjs ──► headless Chromium + Three.js (engine/) ──► JPEG frames ──► ffmpeg (x264)
                                                                          └──► mix: voice + music (ducking) + sfx → MP4
```

- `scripts/engine/`: the engine. Characters, objects and text are canvases drawn with clean outlines and cel shading, placed at their depth in a Three.js scene. `world3d.js` (town), `nature.js` (landscapes), `interior.js` (rooms and furniture) and `vehicles.js` (cars) build the 3D worlds; `look.js` adds the light and the illustrated finish.
- `scripts/tools.mjs`: finds ffmpeg and the browser on any system and controls the browser through a pipe (CDP).
- `scripts/setup.mjs`: checks and installs what is missing.

Package the `.skill` again after making changes:

```bash
python build_skill.py
```

## License

[MIT](LICENSE) © 2026 Manu. The Fredoka font ships under the [SIL Open Font License](skills/cartoon-3d-video/scripts/engine/fonts/OFL.txt). Three.js (MIT) is installed from npm.

The characters and environments are original designs. Please don't use the skill to imitate the characters, brands or channels of others.

---

## Resumen en español

**cartoon-3d-video** es una skill para Claude que crea vídeos animados de dibujos con personajes propios en 9 mundos 3D y 7 interiores amueblados (incluido un cine), y un sistema de construcción para crear casi cualquier otra cosa que pidas (pueblos, castillos, barcos, trenes, animales, planetas...), con luz realista, coches detallados y acabado de ilustración. Incluye guion, voz (generada, grabada por ti o hecha en ElevenLabs), sincronía de labios, subtítulos animados, música y efectos. Hace shorts verticales y vídeos largos para YouTube.

- **Claude Code**: `/plugin marketplace add toscalefacts/cartoon-3d-video`, o copia `skills/cartoon-3d-video` a `~/.claude/skills/`.
- **Claude.ai**: sube `dist/cartoon-3d-video.skill` en *Configuración → Capacidades → Skills* (con la ejecución de código activada).
- **Uso**: pídele a Claude *«hazme un short animado sobre…»*.
