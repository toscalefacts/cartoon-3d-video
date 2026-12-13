# Audio: voice, music, sound effects

All commands run from the skill's `scripts/` folder (or pass its full path). Outputs go to `<project>/audio/`. ffmpeg is found automatically (system, or the copy `setup.mjs` installs).

## Choosing the voice (ask the user)

| Option | How | Quality | Notes |
|---|---|---|---|
| Generated, local | `node audio.mjs tts --lines lines.json --out audio [--voice "..."] [--rate -1]` | robotic | Free, offline. Windows: SAPI voices (`node audio.mjs voices` lists them; Spanish is usually "Microsoft Helena Desktop", more natural ones may exist if installed). macOS: `say` voices (e.g. "Monica", "Paulina"). Linux: espeak-ng/espeak if installed, or Piper (`--engine piper --model voice.onnx`). Cloud sandboxes usually have none: use the user's file. |
| Generated, AI | a speech-generation tool in this session, if any (e.g. a design/AI connector with text-to-speech) | natural | Generate one file per line or one file for all; then treat it like a recording (`split`). Check the tool's cost/credits with the user first. |
| User records | user sends an audio file | best | Give them the script with one line per paragraph and ask for a short pause between lines. |
| ElevenLabs (or similar site) | user generates it on the site and sends the file | very natural | See below. You cannot use the site for them; they paste the text and download the MP3. |
| None | music + sfx only | — | Still write `lines.json` (it drives scene timing and captions) and use `start`/`end` or `duration` per scene; set `"captions"` with explicit items if you want on-screen text. |

### Script for ElevenLabs (give this to the user)

- One line of `lines.json` per paragraph, in order, nothing else (no scene notes).
- Add a pause between lines so the splitter can find them: a blank line works; on ElevenLabs a `<break time="0.6s" />` tag at the end of each line is more reliable.
- Suggested settings: a narrator voice in the video's language, stability ≈ 0.45, similarity ≈ 0.75, style 0–0.2, model "Multilingual". Download as MP3.
- Same advice for recording at home: quiet room, phone close, one take per line or a short pause between lines.

### From a recording to timings

```
node audio.mjs split --voice "<their file>" --lines <p>/lines.json --out <p>/audio [--noise -35dB] [--min 0.22]
```

Writes `voice.wav` (mono 48 kHz) and `timeline.json` (`[{ i, text, start, end }]`). It estimates where each line should end from the text length and snaps to the nearest real pause. It prints how many boundaries snapped; if some did not, open `timeline.json`, compare with the text and fix the numbers by hand if needed (a noisy recording → try `--noise -30dB`; very short pauses → `--min 0.15`).

If the user re-records only some lines, prefer asking for the whole take again; mixing takes changes the timing of everything after.

## Music

```
node audio.mjs music --mood calm|upbeat|playful|mystery|epic --dur <voice seconds + 2> --out <p>/audio/music.wav
```

A royalty-free synthesised bed (chords, bass, arpeggio). Pick the mood from the story: explainer → calm/playful, history drama → mystery/epic, comedy → playful, motivation → upbeat. The user may also supply their own track (any audio file): point `audio.music` at it; it is looped/trimmed to the video length.

In the final mix the music sits at about half the voice level (`musicVolume`, default 0.5) and ducks under the voice automatically.

## Sound effects

Synthesised on demand, listed in `audio.sfx` with times (line refs allowed):
`pop` (something appears) · `whoosh` (transition, fast move) · `ding` (idea, correct) · `click` · `tick` · `thud` (fall, impact) · `boing` (comic) · `rise` (build-up) · `sparkle` (magic, reveal) · `cash` (money).
Use them sparingly: 1 every 3–6 s in shorts, less in long form. Default volume 0.55.

## Mix

Done by `render.mjs` at the end: voice + music (ducked) + sfx → loudness-normalised to −14 LUFS (YouTube/TikTok level) → AAC 192 kbps muxed into the MP4.
