# cartoon-3d-video

**A skill for Claude that makes animated cartoon videos**: original characters with big round heads and thick outlines, in worlds with real 3D depth (ground in perspective, sky, fog, shadows and camera moves). It also adds voice, lip sync, animated captions, music and sound effects. You give it a topic and get back a finished MP4.

![Example: Can you see the Great Wall from space?](docs/preview.gif)

![Stills from the example](docs/stills.jpg)

> Example in [`examples/gran-muralla`](examples/gran-muralla): a 32 s vertical short made with a single prompt: *«crea un short sobre la Gran Muralla China»* ("make a short about the Great Wall of China").

*(Spanish summary at the end · Resumen en español al final)*

## What it does

1. **Suggests ideas** for the topic and asks for the format: vertical short (9:16), horizontal short or long video (3–15 min).
2. **Writes the script** and shows it to you before going further.
3. **Voice**: it asks where it comes from. It can generate it, you can record it yourself, or you can make it on a site like ElevenLabs (it gives you the script ready to paste). It then splits the audio line by line to sync everything.
4. **Storyboard**: scenes, characters, poses, expressions, titles, camera and transitions, all in a `spec.json`.
5. **Renders** it with Three.js in a headless browser, then mixes the voice with synthesised music (which dips under the voice) and sound effects. Loudness is normalised to −14 LUFS.

Everything is drawn in code: no image libraries, and no characters copied from existing series or channels.

**It includes:**
- 16 characters, 16 poses and 7 expressions.
- 55+ objects and 16 environments (outback, desert, park, forest, farm, city, beach, snow, mountains, night, office, room, classroom, studio, Great Wall, space).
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

In the cloud there is no graphics card, so rendering is slower. The skill uses software rendering at reduced resolution and, for long videos, renders in parts. For the voice, upload your recording or your ElevenLabs file.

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
```

| Where | Speed (1080×1920, 30 fps) |
|---|---|
| PC with a GPU (GTX 1660) | ~8 frames/s → a 30 s short in ~2 min |
| No GPU / cloud (software, `--scale 0.667`) | ~5 frames/s with 16 cores (fewer cores, proportionally slower) → 30 s in ~3 min |

## How it works

```
lines.json ──► audio.mjs (voice + timeline.json, music, sfx)
spec.json  ──► render.mjs ──► headless Chromium + Three.js (engine/) ──► JPEG frames ──► ffmpeg (x264)
                                                                          └──► mix: voice + music (ducking) + sfx → MP4
```

- `scripts/engine/`: the engine. Each layer (character, object, text) is a canvas drawn with clean outlines and cel shading, placed at its depth in a Three.js scene with a perspective ground, sky, fog and shadows.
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

**cartoon-3d-video** es una skill para Claude que crea vídeos animados de dibujos con personajes propios en mundos con profundidad 3D. Incluye guion, voz (generada, grabada por ti o hecha en ElevenLabs), sincronía de labios, subtítulos animados, música y efectos. Hace shorts verticales y vídeos largos para YouTube.

- **Claude Code**: `/plugin marketplace add toscalefacts/cartoon-3d-video`, o copia `skills/cartoon-3d-video` a `~/.claude/skills/`.
- **Claude.ai**: sube `dist/cartoon-3d-video.skill` en *Configuración → Capacidades → Skills* (con la ejecución de código activada).
- **Uso**: pídele a Claude *«hazme un short animado sobre…»*.
