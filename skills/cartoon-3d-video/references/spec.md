# spec.json reference

One JSON file describes the whole video. Paths are relative to the spec's folder.

## Contents
1. Top level
2. Coordinates and depth
3. Scenes and timing
4. Layers: characters, props, text, images
5. Animation: move, enter/exit, idle
6. Camera and transitions
6b. Light and look (time of day, glow, colour grade)
7. Captions and audio
8. Catalogue: characters, poses, expressions, props, environments
9. Complete example

## 1. Top level

```json
{
  "format": "vertical",          // vertical 1080x1920 | horizontal 1920x1080 | square 1080x1080
  "style": "cartoon",            // cartoon (default) | ink
  "light": "day",                // day | morning | gold (sunset) | blue (dusk) | night | overcast — see §6b
  "fps": 30,
  "audio": { "voice": "audio/voice.wav", "music": "audio/music.wav", "musicVolume": 0.5, "sfx": [] },
  "captions": true,              // or an object, see §7; omit for none
  "scenes": [ ... ]
}
```

Optional: `width`/`height` (override format), `duration` (defaults to voice length + `tail` 1.2 s), `floor` (ground height, default −2.2 vertical / −3.2 horizontal), `outline` (line colour, cartoon), `font`, `fadeIn`/`fadeOut` (false to disable), `texScale` (texture sharpness, default 1.1), `timeline` (path, defaults to `audio/timeline.json`). Ink style only: `paper`, `boil` (false = no line jitter), `wobble`.

## 2. Coordinates and depth

- Units: at depth `z = 0` the frame is **10 units tall**, centred on (0, 0). Vertical video: x from −2.8 to 2.8. Horizontal: x from −8.9 to 8.9.
- `y` up. The ground is at `y = FLOOR` (−2.2 vertical, −3.2 horizontal). Characters and "bottom-anchored" props default to standing on it.
- `z` is depth: negative = further away (smaller, more parallax, more fog/blur), positive = closer to camera. Useful range −10…+3 for action; sets put scenery at −5…−140. The camera is at z ≈ +15.9.
- In the cartoon style the ground is a real horizontal plane: an object at `z = −8` standing on the ground appears higher on screen and smaller — that's correct perspective, keep `y = FLOOR` (just omit `y`).
- Keep characters' x within about ±(half-width − 1) at z = 0 so arms aren't cut off; further back you have more room.
- Draw order follows z (closer on top).

## 3. Scenes and timing

```json
{ "lines": [3, 5], "bg": "park", "camera": [...], "transition": "wipe", "layers": [ ... ] }
```

- `lines: [first, last]` — scene starts when narration line `first` starts. Scenes are contiguous: each ends where the next begins; the last one ends at the video end. Alternatives: `start`/`end` in seconds, or `duration`.
- Times **inside a scene are relative to the scene start** (seconds), or line references resolved for you:
  `"L4"` = start of line 4 · `"L4.end"` = end of line 4 · `"L4+0.5"` / `"L4.end-0.3"` = with offset.
  Line refs work in `at`, `until`, `move[].t`, `poses[].t`, `exprs[].t`, `camera[].t`, `shake[].t`, `talk` windows and `audio.sfx[].t` (there they are absolute).
- `light` on a scene overrides the top-level light for that scene (see §6b).
- `bg`: environment name (string) or `{ "set": "park", "hide": ["bench"], "overrides": { "tree": { "color": "#c86" } }, "sky": {...}, "ground": {...}, "fog": false }`.
  - `sky`: `{ "top": "#6d9fd6", "horizon": "#d3e6f1", "clouds": 3 }` or `{ "color": "#..." }` for a flat backdrop.
  - `ground`: `{ "type": "dirt|grass|sand|snow|wood|tiles|road|stone|plain", "color": "#...", "tile": 7 }`.
  - `fog`: false, or `{ "near": 28, "far": 260, "color": "#..." }`.

## 4. Layers

Every layer accepts: `id`, `x`, `y`, `z`, `scale`, `rot` (degrees, + = counter-clockwise), `opacity`, `flip`, `at`, `until`, `enter`, `exit`, `enterDur`, `exitDur`, `idle`, `move`, `shadow` (false to disable cast shadow), `blur` (number or false; depth blur in cartoon style).

### Character
```json
{ "preset": "leo", "x": -1, "z": 0, "face": "right",
  "pose": "explain", "expr": "happy", "talk": true,
  "poses": [{ "t": 0, "pose": "think" }, { "t": "L5", "pose": "cheer" }],
  "exprs": [{ "t": 0, "expr": "worried" }, { "t": "L5", "expr": "happy" }],
  "look": { "shirt": "#2f7f6f", "hair": "cap", "hairColor": "#b33a2e" } }
```
- `face`: `right` (default) | `left` | `auto` (faces the walking direction; `faceIdle` when still).
- `talk`: `true` (mouth follows the voice during the whole scene) or windows: `["L2", "L4"]` or `[[0.5, 2.1]]`. Use windows when two characters alternate lines.
- Walking happens automatically when the character moves along `move` (or with pose `walk`/`run`). Fast moves (> 4 units/s) run.
- `sweat: true` adds a sweat drop (cartoon style).
- `look` overrides preset fields: `build` (normal|tall|stout|kid), `shirt`, `legs`, `shoes`, `skin`, `hair`, `hairColor`, `accessory` (tie|glasses|scarf), `accColor`, `belt` (colour), `mustache`, `beard`.

### Prop
```json
{ "kind": "lightbulb", "x": 0.6, "y": 3.2, "z": 0.4, "at": "L3+0.5", "enter": "pop", "idle": "float" }
```
Props take extra options listed in the catalogue (e.g. `color`, `text`, `values`, `w`, `h`). Bottom-anchored props stand on the ground by default; centre-anchored props (icons, clouds, bubbles) are placed by their centre.

### Text
```json
{ "text": "Day 1", "size": 0.5, "box": "banner", "bg": "#c8503e", "x": 0, "y": 3.9, "maxWidth": 5.4, "reveal": "words" }
```
- `box`: `none` (cartoon: white with outline) | `label` | `banner` | `marker`. `bg` colours the box; `color` the text.
- `reveal`: `words` (cartoon: each word pops in) | `type` | none; `revealDur` seconds. `maxWidth` in units, `align`.
- Titles are pinned to the screen (camera moves don't crop them; `z` is ignored; `"screen": false` puts a text in the 3D world, e.g. a sign). Keep them inside the frame: `maxWidth` ≈ 5.4 vertical / 10 horizontal, `size` 0.38–0.6.
- Cartoon style defaults: titles appear 0.15 s into the scene with a squash-and-stretch `bounce`, boxed ones gently `breathe`, label/banner boxes cast a soft shadow, and every title pops out 0.35 s before its scene ends. `"stay": true` keeps it to the cut; `at`/`until`/`enter`/`exit`/`idle` override any of this.

### Image
```json
{ "src": "assets/logo.png", "h": 2, "x": 0, "y": 1, "anchor": "center", "frame": true }
```
User-supplied pictures only.

## 5. Animation

- `move`: keyframes of `x`, `y`, `z`, `scale`, `rot`, `opacity`: `[{ "t": 0, "x": -4 }, { "t": "L2.end", "x": 1, "ease": "linear" }]`. Ease belongs to the key it arrives at: `linear | in | out | inOut (default) | back | elastic | bounce | step`.
- `enter` / `exit`: `pop | bounce | fade | drop | rise | slide-left | slide-right | grow | spin | none`. `pop` and `bounce` squash and stretch (bounce adds a wobble; it is the title default). A layer with `at > 0` pops in by default; with `until` it pops out.
- `idle` loops: `float | bob | sway | spin | pulse | drift | shake | breathe`.
- Characters act on their own: a sway and a slight bounce while they speak, a squash-and-stretch take when the expression changes (bigger for `surprised`), a settle on pose changes, blinking and eye darts. Use these by changing `exprs`/`poses` on the beats of the script.

## 6. Camera and transitions

```json
"camera": [ { "t": 0, "zoom": 1, "x": 0, "y": 0, "yaw": -4 },
            { "t": "L7", "zoom": 1.4, "x": 0.8, "y": 0.8, "ease": "back" },
            { "t": "end", "zoom": 1.45 } ],
"shake": [ { "t": "L7", "dur": 0.4, "amp": 0.1 } ],
"punch": [ "L3", { "t": "L5+0.2", "amt": 0.12 } ]
```
- `punch`: a quick zoom bump (default +8 %) on a beat, then it settles. Pair it with a sound effect. Use on key words, 1–3 per scene at most.
- The cartoon camera has a subtle handheld drift; top-level `"handheld": false` turns it off, a number scales it (default 1).
- `zoom` > 1 dollies in (1.3–1.6 = close-up on a character at z 0; aim `x`/`y` at the face, about `FLOOR + 4`).
- `yaw` orbits left/right in degrees (±3–10 shows parallax nicely), `pitch` looks from above/below, `roll` tilts, `height` raises the camera without changing the target.
- Shorthand: `{ "from": {...}, "to": {...}, "ease": "inOut" }`. No camera = gentle automatic push-in with a slight orbit.
- `transition` on a scene (into it): `cut` (default) | `fade` | `slide` (coloured panel; `color`) | `iris` | `wipe` (brush). `{ "type": "slide", "color": "#e2aa3c", "dur": 0.6 }`.

## 6a. Real 3D worlds (preferred for every outdoor scene and for the rooms below)

`"bg": { "world": "<name>", "seed": 7 }` builds a solid 3D place with a sun, real shadows, sky reflections, wind, and an illustrated finish. The cast stays 2D with its outlines and is drawn on top, sharp and opaque. Change `seed` for a different layout of the same place. Cartoon style only.

| world | what is there |
|---|---|
| `town` | crossroads with brick houses, shops, trees, lamps, benches; windows and lamps light up with `night`/`blue` |
| `countryside` (`meadow`) | meadow, dirt path, wooden fence, flowers, hills |
| `forest` / `autumn` | woodland path; green with pines / red and gold with fallen leaves |
| `mountains` (`lake`) | alpine peaks and a lake that mirrors them |
| `road` (`highway`) | two-lane road with guard rail through a mountain valley |
| `beach` | sand, surf, palms; the sea is towards -z |
| `desert` | sand, cacti, red mesas |
| `snow` | snowfield, snowy pines, peaks |

- Extra `bg` options: `trees` (multiplier in landscapes, `false` in town), `grass` (multiplier or false), `clouds: false`, `sky: { top, horizon, cover }` (cover 0-1), `sun: { az, el, color, intensity }`, `fog: { near, far }`.
- Scale: 2.6 units = 1 m; a character is ~4.6 units tall. Ground is at `y = FLOOR` (-2.2 vertical, -3.2 horizontal) and is flat around the origin; farther than ~25 units in landscapes it rolls, so keep the cast near x -8..8, z -8..4.
- Use the free camera: `"camera": [{ "t": 0, "pos": [3, 1.8, 14], "look": [0, 2, -20], "fov": 50 }, { "t": "end", "pos": [2, 1.8, 11], "look": [0, 2.2, -20], "fov": 50, "ease": "linear" }]`. The view opens towards -z. In vertical format keep characters within about ±2 of the line of sight.
- `town` layout (units, streets along x and z crossing at 0): carriageway |a| < 7.8, red bike lane to 12, pavement 12-19.8 raised 0.39 (so `y: -1.81` in vertical), facades at 19.8. Zebra crossings at |a| ~ 16. On `road`, lanes are centred at x = 4.6 and -4.6 (straight from z 10 to z -115).
- 3D models (only inside these worlds): `{ "model": "car", "type": "sedan|hatch|suv|taxi", "color": "#b8322c", "x": 4.3, "z": -60, "ry": -90, "lights": true, "braking": false, "steer": 0, "move": [...] }`. Nose points to +x at `ry: 0`; `-90` drives towards the camera (+z), `90` away. Wheels turn by themselves; `lights` throws a real beam at night. `{ "model": "trafficlight", "states": [{ "t": 0, "state": "green" }, { "t": 2, "state": "red" }] }`.
- Finish (top level): `"finish": { "brush": 0.55, "ink": 0.5 }` controls how hand-drawn the world looks (0 = plain 3D; brush up to 1). `"supersample"`: 1-2; by default 2 on a GPU in 1080p (1.5 above), 1 in software (`--fast` uses 0.75). Lower it only if rendering is too slow. `"lite": true/false` forces or disables the lighter calculations used without a GPU (soft contact shading at half size, simpler leaves on distant trees).
### Interiors (furnished 3D rooms)

Same syntax: `"bg": { "world": "living" }`. Sunlight enters through the left windows, lamps come on by themselves with `night`/`blue`, and reflections come from the room itself.

| room | what is there |
|---|---|
| `living` | sofa, armchair, coffee table, rug, bookshelf, floor lamp, TV, plant, pictures |
| `bedroom` | double bed, bedside lamps, wardrobe, armchair, rug |
| `kitchen` | fitted units, sink under the window, oven and hob, fridge, dining table |
| `classroom` (`school`) | chalkboard with a lesson, pupils' and teacher's desks, globe, map, bookcase |
| `office` | desk with two monitors, swivel chair, shelves, sofa, city view |
| `cafe` (`coffee`) | counter with pastries and espresso machine, menus, stools, tables, city view |
| `cinema` | film theatre: stage, red curtains, seats, player with a red button and a vertical (9:16) screen; best with `"light": "night"`, `"lamps": 5, "bounce": 1.5` |

- Extra `bg` options: `lamps` (true/false/0-1.5, to force them on or off), `view: "garden" | "city"` (outside the windows), `sun: { az, el, color, intensity }`, `bounce` (0-1.5 reflected light), `sky`.
- Rooms are about 7 x 9 m (18 x 24 units). Keep the cast within x -3..3, z -2..3 (the back wall is at z -8; check stills for furniture in the way) and the camera at z 7..14, x -5..5, inside the room. Good start: `pos [2.5, 1.6, 10], look [0, 1, -7], fov 50`.
- Furniture also works as a movable model in any 3D world: `{ "model": "chair", "x": 2, "z": -1, "ry": 30, "color": "#c07a4a", "size": 1 }`. Pieces: sofa, armchair, coffeetable, bookshelf, plant, floorlamp, tv, chair, stool, table, desk, officechair, bed, nightstand, wardrobe, rug, schooldesk. The front faces the camera at `ry: 0`.

- Memory: rooms render with one worker by default (about 3.5 GB of RAM at 1080p). The renderer stops itself if the computer is almost out of memory. Do not raise `--workers` for rooms on a 6 GB graphics card.

### Street extras: driver and opening door, pedestrian light, cinema front

Coordinates below are for vertical format (FLOOR -2.2, pavement -1.81).

- **Car door**: add `"door": [{ "t": 0, "a": 0 }, { "t": 0.6, "a": 0 }, { "t": 0.95, "a": -66 }, { "t": 1.4, "a": -66 }, { "t": 1.7, "a": 0 }]` to a `sedan` car (negative angles open outwards; times are scene times). It is the driver's door, which faces +x when `ry` is -90. Give the same car `"door": [{ "t": 0, "a": 0 }]` in its other scenes so it looks identical. Film it from the +x side, slightly behind the door: for a car at x -3.4, z -6, `pos [13, 1.9, -4.2], look [0, 1, -5.7], fov 38`.
- **Driver**: a normal character at `scale` 0.545. For a sedan at (X, Z) with `ry: -90` the seat is at x = X + 0.94, z = Z + 0.26, y = FLOOR + 0.94. Give the character the same `move` as the car (with those offsets). To get out: door open, then move to x = X + 3.2, y = FLOOR + 0.35, scale 0.85, then to x = X + 6, y = FLOOR, scale 1.
- **Pedestrian light**: `{ "model": "pedlight", "x": -12.9, "y": -1.81, "z": -12.4, "ry": 90, "state": "red" }` (`red` or `green`; faces +z at `ry: 0`).
- **Cinema front**: `{ "model": "cinema", "x": 19.3, "y": -1.81, "z": 30, "ry": -90, "w": 8.6, "sign": "CINE", "show": "HOY: ANIMACIÓN 3D", "posters": ["MUNDOS", "CASAS"] }`, walk-in door in the middle. Free its plot in EVERY scene that shows that street: `"bg": { "world": "town", "clear": [{ "side": 1, "from": 7.6, "to": 15.6 }] }` (side 1 = +x, metres along z).
- `"walk": true` in a town `bg` removes benches and bins from the +x pavement with z < 0, for long walking shots: character at x 14.9, camera at x 11.2 about 12 units ahead.

### Films on screens

`{ "video": "film.mp4", "t0": 10.5, "x": 0, "y": 5.86, "z": -10.13, "w": 7.02, "h": 12.48 }` shows a film (path relative to the project) on a flat screen facing +z. Those numbers fit the `cinema` room exactly. `t0` is the video time when it starts (line references allowed; default: the scene start); before that the screen shows a play button (`"button": false` hides it). The film has no sound. With `"screen": true` it fills the picture instead.

To grow from the cinema screen to full picture: end the camera at `pos [0, 5.86, 7.02], look [0, 5.86, -10.13], fov 40`, fade in a second layer of the same film with `"screen": true` during the last 0.3 s, then cut to a scene with `"bg": "studio"` and only that full-screen layer. Keep the same `t0` in all of them.

### Seamless loops

End with `{ "start": 14.5, "end": 16, "loop": true }`: it shows the first scene at negative times, so the last frame runs into the first one. Give the first scene's camera and `move` keys a start before zero (e.g. `"t": -3`) and make that stretch `linear`. Fades are switched off and the music is blended over the seam by itself. For the voice, let the last line lead into the first ("...it all starts with a simple" → "Hello!"). Working example: `examples/cine-bucle` in the repository.

### Limits

- Anything that is not listed here (other buildings, vehicles, animals, objects, lands and rooms) is built in the spec with the construction kit: read `references/build.md`.

## 6b. Light and look

Cartoon style only. The 3D world is rendered off-screen and finished by a "camera" pass: soft glow (bloom) on the brightest things, a sun glow, warm/cool colour temperature, contrast and saturation, split toning (tinted shadows and highlights), vignette and fine grain. Captions and screen titles are drawn after it, so they keep their exact colours.

- `"light"` (top level, or per scene) picks a preset. On outdoor sets it also changes the sky gradient, the haze colour and the cast shadows (direction, length, darkness); interiors and space keep their own backdrop and get a softened grade.

| preset | looks like | use for |
|---|---|---|
| `day` (default; `noon`) | clean, slightly punchier colour | most scenes |
| `morning` | pale warm sky, soft long shadows | openings, calm moments |
| `gold` (`sunset`) | orange-pink sky, sun glow, long shadows, warm faces | endings, nostalgia, "make it sunset" |
| `blue` (`dusk`) | violet sky, cool, glowing whites | mystery, transitions to night |
| `night` | dark blue, low exposure, faint shadows | night scenes, suspense |
| `overcast` (`cloudy`) | grey sky, flat light, no glow | sad or neutral beats |

- Fine-tune any part with an object; unspecified values come from the preset:
  `{ "preset": "gold", "grade": { "exposure": 1, "temp": [1.08, 0.97, 0.84], "contrast": 1.08, "saturation": 1.1, "shadows": ["#5a3f8a", 0.35], "highlights": ["#ffc98a", 0.4], "vignette": 0.3, "grain": 0.018 }, "bloom": { "strength": 0.28, "threshold": 0.93 }, "sun": { "color": "#ffb35c", "at": [0.82, 0.74], "strength": 0.3, "size": 0.4 }, "shadow": { "yaw": -1.2, "opacity": 0.3, "length": 1.9 } }`
  (`temp` multiplies R, G, B; `sun.at` is a screen position 0–1, x right, y up, and follows a visible `sun` prop automatically; `"sun": false` removes it.)
- A light change is a good scene beat: the same place at `day` then `gold` sells "time passed" without a new set.
- `"look": false` (top level) turns the pass off and renders exactly like earlier versions.

## 7. Captions and audio

- `"captions": true` → the narration lines from `audio/timeline.json`, split into chunks; each chunk pops in, and the word being said is highlighted and slightly enlarged (bold style has a soft drop shadow).
- Object form: `{ "style": "bold|label|plain", "maxWords": 4, "size": 0.52, "y": -3.4, "highlight": "#ffd23f", "items": [{ "start": 0, "end": 2, "text": "..." }] }`. `"enabled": false` removes them.
- `audio.voice`: narration (drives lip-sync). `audio.music`: background track; `musicVolume` 0.5 ≈ half the voice level (default), music ducks automatically under the voice (`"duck": false` to disable). `audio.sfx`: `[{ "t": "L3+0.6", "name": "ding", "volume": 0.55 }]`, names: `pop whoosh ding click thud boing rise sparkle tick cash`. Final mix is loudness-normalised to −14 LUFS.

## 8. Catalogue

### Characters (cartoon style; the ink style has its own versions of the first ten)
| preset | look |
|---|---|
| leo | mustard shirt, dark tuft of hair |
| mara | teal shirt, brown bun |
| nora | tall, red shirt, long black hair |
| boss | stout, navy suit, tie, bald, moustache |
| kid | small, red shirt, spiky hair |
| abuela | purple, grey bun, glasses |
| sam | tall, green, red cap |
| profe | stout, white shirt, grey curly hair, glasses, beard |
| sargento | olive uniform, peaked cap, belt, moustache |
| explorer | khaki, safari hat, belt |
| chef | white, chef's hat, moustache |
| dani | blue shirt, curly hair, mustard scarf |
| zoe | small, pink, long orange hair |
| king | stout, crimson, crown, beard, gold belt |
| knight | grey armour tunic, helmet |
| astronaut | white suit, glass bubble helmet |

Hair/hat values: `tuft spiky bun long curly cap peaked safari beanie tophat chef crown helmet bald`.

### Poses
`idle wave point pointup cheer think facepalm shrug hips present explain hold sad scared walk run`

### Expressions
`neutral happy sad surprised angry worried smug`

### Props
- Nature: `tree` (color, seed) · `pine` · `bush` · `flower` · `rock` · `cactus` · `acacia` · `hills` (w, h, amp, color) · `mountain` · `mesa` (w, h, color) · `cloud` (w) · `sun` · `moon` · `star` · `sparkle` · `planet` · `water` (w, h)
- Buildings & places: `house` (color, roof, door) · `barn` · `tent` · `building` (w, h, color) · `skyline` · `streetlamp` · `fence` (w, h, color) · `wall` (w, h, color) · `window` · `door` · `frame` · `sign` (text, color)
- Landmarks & space: `greatwall` (w, h, color) · `watchtower` · `earth` (r, `night: true` = city lights; centred) · `station` (space station; centred)
- Furniture & objects: `desk` · `table` · `chair` · `bench` · `sofa` · `lamp` · `plant` · `crate` · `car` (color) · `rocket` · `laptop` · `phone` · `book` · `document` · `cup` · `gift` · `trophy` · `flag` · `globe` · `magnifier`
- Ideas & icons: `lightbulb` (on) · `coin` (symbol) · `moneybag` (symbol) · `heart` · `arrow` (length, color; use `rot`) · `chart` (values[], colors[]; bars grow in) · `linechart` (values[]) · `clock` (speed) · `gear` (speed) · `question` · `exclaim` · `check` · `cross` · `zzz`
- Speech: `bubble` (text, tail: left|right|none, thought: true, size, maxWidth)
- Ground strips for the ink style: `ground`, `floor`, `road`, `wash`

### Environments (`bg`)
Cartoon: `outback desert park forest farm city beach snow mountains night office room classroom studio greatwall space`.
Ink: `blank park city office room night space mountains beach`.

Interiors (`office room classroom`) have a back wall at z = −8: keep action between z −6 and +2. `studio` is a plain backdrop for title cards and diagrams. `greatwall`: the wall winding over green hills with towers. `space`: dark starry sky, no ground; add `earth` with a large `r` and a very negative `y` for a planet horizon, or a small one as a globe.

## 9. Complete example (vertical short, two scenes)

```json
{
  "format": "vertical",
  "audio": { "voice": "audio/voice.wav", "music": "audio/music.wav", "sfx": [{ "t": "L1+0.5", "name": "ding" }] },
  "captions": true,
  "scenes": [
    { "lines": [0, 0], "bg": "outback",
      "camera": [{ "t": 0, "zoom": 1, "yaw": -6 }, { "t": "end", "zoom": 1.12, "yaw": 2 }],
      "layers": [
        { "preset": "sargento", "x": -1.3, "pose": "hips", "talk": true },
        { "preset": "explorer", "x": 1.4, "z": -2.5, "face": "left", "pose": "think", "expr": "worried" } ] },
    { "lines": [1, 2], "bg": "park", "transition": { "type": "slide", "color": "#3f8f8a" },
      "layers": [
        { "preset": "leo", "face": "auto", "move": [{ "t": 0, "x": -4, "z": -3 }, { "t": "L1.end", "x": 0.6, "z": 0.3, "ease": "linear" }],
          "poses": [{ "t": "L2", "pose": "cheer" }], "exprs": [{ "t": "L2", "expr": "happy" }] },
        { "kind": "lightbulb", "x": 0.7, "y": 3.4, "z": 0.4, "at": "L2+0.3", "idle": "float" } ] }
  ]
}
```
