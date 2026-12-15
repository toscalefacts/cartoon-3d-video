# Building anything: the construction kit

Nothing the user asks for has to be in the catalogue. If a place, building, vehicle, animal or object is missing, **build it here** from parts, inside `spec.json`. Never answer "the skill does not have that", never swap it silently for something else, and do not edit the engine for it. Cartoon style, 3D worlds only.

## Contents

1. How to work
2. Where it goes: models in the spec
3. Houses and buildings in one line
4. Animals
5. Shapes
6. Materials
7. Repeating, mirroring, moving
8. Places: other lands and rooms
9. Recipes
10. Checks and limits

## 1. How to work

1. Split the request into **place** (§8), **main object**, **living things** and **small details**. "A stone house with a slate roof in a country village" = world `countryside`, 2-4 `house` models of different size, a fountain, a cobbled path, a dog.
2. Write down real sizes in metres first (door 2.1 high, car 4.5 long, castle tower 8-12, sailing boat 7).
3. Block out the big volumes (3-6 parts), render one still, then add what makes it recognisable: the silhouette first, then openings, trims and colour changes. 10-40 parts is usual. Two or three materials per object look better than one.
4. Render a still from the final camera and look at it. Fix floating, sunken or crossing parts. Do this for each new model before you build the whole video.

## 2. Where it goes

```json
{ "models": { "well": { "parts": [
      { "shape": "cylinder", "mat": "stone", "r": 0.8, "h": 0.9 },
      { "shape": "cylinder", "mat": "water", "r": 0.62, "h": 0.02, "pos": [0, 0.9, 0] },
      { "shape": "box", "mat": "wood", "size": [0.14, 1.9, 0.14], "pos": [0.85, 0, 0], "mirror": "x" },
      { "shape": "roof", "type": "gable", "mat": "shingle", "size": [2, 0, 1.5], "pitch": 40, "over": 0.15, "pos": [0, 1.9, 0] } ] } },
  "scenes": [ { "bg": { "world": "countryside" }, "layers": [ { "model": "well", "x": 5.2, "z": -13, "ry": 20 } ] } ] }
```

- **Inside a model: metres.** y up, the front faces +z, `pos` is the **bottom centre** of the part (for `ball`, its centre; for `limb`, the path points are absolute).
- **The layer: scene units, as always** (1 m = 2.6 units): `x`, `z`, `ry` (degrees), `scale`, `move`, `at`, `until`. Without `y` the model stands on the terrain. Grass, bushes and trees leave its plot free by themselves (not for models with `move`).
- A model can contain other models (`{ "model": "tower", "pos": [4, 0, 0], "scale": 0.8 }`) and be used many times.
- One-off: `{ "model": "build", "parts": [...] }`. Directly as a layer too: `house`, `animal`, `tree`, `hull`, `rock`, `fence`, `wall`, `roof`, `stairs`, `smoke`, `light`, `flag`, `text`, `flowers`.

## 3. Houses and buildings

```json
{ "model": "house", "x": -9, "z": -33, "ry": 14, "w": 8, "d": 6, "h": 3.1, "wall": "stone",
  "roof": { "type": "gable", "mat": "slate", "pitch": 43 },
  "front": [ { "type": "door", "x": 0.3, "arch": true, "color": "#2f5d54" },
             { "type": "window", "x": -2.4, "shutters": "#2f5d54", "flowers": true } ],
  "right": [ { "type": "window", "x": 0 } ], "chimney": { "x": -2.9 }, "lamp": true }
```

- `wall`: any material; `color` tints it. `w` width, `d` depth, `h` height to the eaves (2.8 per floor). `trim`: `"stone"` or `"wood"` around openings, `trimColor`, `frame` (window frames), `corners: false`, `beams: true` (half-timbered).
- `roof`: `type` `gable` | `hip` | `pyramid` | `shed` | `flat`; `mat` `slate` | `tile` | `thatch` | `shingle` | `corrugated` | `planks` | any; `pitch` degrees, `over` overhang, `axis: "z"` turns the ridge (gable end to the front), `color`.
- Openings in `front`, `back`, `left`, `right`: `x` from the wall's centre, `y` sill height, `w`, `h`, `arch`. Windows: `shutters` (colour), `flowers`, `bars`, `panes`; lit by themselves at night. Doors: `color`, `window`, `step: false`, `open`: degrees or keys `[{ "t": 0.5, "a": 0 }, { "t": 1.4, "a": 80 }]`. `type: "hole"` = empty opening (arches, ruins, garages).
- `chimney`: `true` or `{ x, z, h, w, mat, smoke: false }` (or a list). `lamp: true` = wall lamp, lit at night.
- Bigger buildings = several `house` blocks in a model with different heights and roofs: church = nave + square tower (`pyramid` roof), farm = house + barn (`planks`, `corrugated`), palace = `ashlar` blocks + `hip` roofs, skyscraper = `box` `concrete` + a repeated `gloss` window.
- `wall` alone: `{ "shape": "wall", "mat": "stone", "w": 7, "h": 5, "t": 1.2, "gable": 0, "openings": [...] }`. `roof` alone also has `type: "cone"` and `"dome"` (`r`, `h`) for towers.

## 4. Animals

`{ "model": "animal", "type": "dog", "x": 3, "z": -2, "ry": -140 }`. They face +x at `ry: 0` (`180` = left, `-90` = towards the camera). With `move` they walk by themselves (they run above 3 m/s); still, they breathe, nod and wag.

- Types: dog, puppy, wolf, fox, cat, rabbit, horse, donkey, zebra, cow, bull, sheep, goat, pig, deer, giraffe, elephant, lion, tiger, leopard, bear · hen, rooster, duck, bird, seagull, crow, penguin (`"flying": true` + `y` flaps) · fish, shark, dolphin, whale (give them `y`).
- Change anything: `color`, `belly`, `spots`, `stripes`, `mane`, `hair`, `socks`, `nose`, `ears` (flop, point, round, side, long, fan), `horns` (short, long, back, antlers), `mat` (fur, wool, skin, scales), and the body: `L` length, `H` height, `G` girth, `neck`, `na` neck angle, `head`, `snout`, `leg`, `tail: [length, angle]`.
- An animal that is not listed = the nearest one with other numbers (hippo: bear with `mat: "skin"`, grey, big `G`; llama: deer with `mat: "wool"`, long `neck`, `horns: ""`), or a model made of `limb` and `ball` parts (dragon, octopus, dinosaur, insect).

## 5. Shapes

Common to all: `mat`, `color`, `pos`, `rot: [x, y, z]` or `ry`, `scale`, `opacity`.

| shape | fields |
|---|---|
| `box` | `size: [w, h, d]`, `round` (edge radius) |
| `cylinder` / `cone` | `r`, `r2` (top), `h`, `sides` (6 = hexagonal) |
| `ball` | `r` or `size`, `half: true` (dome) |
| `limb` | `path: [[x, y, z, radius], ...]`, `squash`: smooth tube of changing thickness (legs, trunks, necks, pipes, cables, branches, horns) |
| `lathe` | `profile: [[radius, y], ...]` from bottom to top, `smooth: false` for hard edges (vases, rockets, bottles, columns, domes, lamps) |
| `extrude` | `points: [[x, y], ...]` outline, `depth`, `bevel`, `holes`, `smooth` (anything flat: wings, sails, fins, signs, gears, letters) |
| `wedge` / `prism` | `size`: ramp / triangular block |
| `ring` | `r`, `tube`, `arc` (stands upright facing +z) |
| `wheel` | `r`, `w`, `spokes`, `hubColor` (`pos` = centre; add `spin`) |
| `rock` | `size`, `seed` |
| `stairs` | `size`, `n` (rise towards -z) |
| `fence` | `w`, `h`, `style: "pickets"`, `gap` |
| `hull` | `size: [length, height, beam]`, bow towards +x; `double: true` (pointed at both ends), `deck: false`, `deckAt`, `rail` |
| `text` | `text`, `size: [w, h]`, `color`, `bg`, `glow` |
| `flag` | `size`, `colors` (stripes), waves by itself |
| `tree` | `kind`: tree, pine, palm, cactus, bush, autumn, snowpine; `variant` 0-2 |
| `flowers` | `size: [w, h, d]`, `colors`, `n` |
| `smoke` | `h`, `r`, `color`, `wind`, `opacity` (steam, dust, fire smoke) |
| `light` | `color`, `power`, `range` (m), `flicker: true` (fires) |
| `group` | `parts: [...]` |

## 6. Materials

- Walls: `stone` (rubble), `ashlar` (cut blocks), `cobble`, `brick`, `plaster`, `concrete`, `marble`, `log`, `planks`, `panels` (metal plates, spaceships), `corrugated`.
- Roofs: `slate`, `tile`, `shingle`, `thatch`.
- Wood and metal: `wood`, `planks`, `metal`, `gold`, `rust`.
- Plain: `paint`, `gloss` (cars, plastic, enamel), `matte`, `rubber`, `skin`, `leather`, `fabric`, `checker`, `stripes`.
- Nature: `rock`, `earth`, `grass`, `sand`, `snow`, `ice`, `fur`, `wool`, `scales`, `lava`, `water`.
- See-through and bright: `clearglass`, `crystal`, `glow` (lights, screens, neon).

Each has a sensible default colour; `color` replaces it. For dark windows on vehicles use `gloss` with `#27333c`.

## 7. Repeating, mirroring, moving

- `"repeat": { "n": 6, "step": [1.2, 0, 0], "turn": 0 }` · `"around": { "n": 8, "r": 2.2, "arc": 360, "face": true }` (in a circle) · `"mirror": "x"` or `"z"` (adds the other side) · `"jitter": [0.1, 0, 0.1]` (irregular positions).
- `"spin": [0, 0, 40]` degrees/s around its `pos` (blades, wheels, planets) · `"swing": { "axis": "z", "amp": 15, "period": 2, "phase": 0 }` (tails, pendulums, boats rocking) · `"bob": { "amp": 0.1, "period": 2 }` · `"move": [{ "t": 0, "y": 0 }, { "t": "L3", "y": 1.5, "ry": 90 }]` (metres and degrees **added** to its place; also `rx`, `rz`, `scale`; lids, drawbridges, rockets' doors). Put the pivot at the part's `pos` and its pieces around it inside `parts`.
- The whole thing travels with the layer's `move`.

## 8. Places

- More outdoor worlds: `jungle`, `savanna`, `sea`, `island`, `underwater`, `moon`, `mars`, `custom` (bare land). On `sea` the water is 0.45 m below `FLOOR`: give boats `y` = FLOOR - 1.2 minus the draught. Space = `moon` or `custom` with `"sky": { "top": "#02030a", "horizon": "#070910" }, "stars": 1, "clouds": false`.
- Change any land from `bg`: `ground` (colour or 3), `grassColors`, `grass` (false or amount), `treeKind`, `treeCount`, `bushes`, `rocks`, `flowers`, `fence: false`, `path` (half width in m, 0 = none), `pathColor`, `relief` (0 flat, 1 hills), `mountains` (0-1), `craters`, `flat` (radius in m of the flat stage), `snowY`, `sand`, `fog: { near, far, color }`, `sky`, `sun: { az, el }` (`relief`, `mountains`, `craters` and `flat` only in `custom`, `jungle`, `savanna`, `moon`, `mars`, `underwater`). `water: true` fills the low parts. Example, volcano land: `custom` + dark `ground`, `rocks`, `mountains: 0.6`, `fog.color` orange, a `cone` with `lava`.
- Any room: `"bg": { "world": "room", "w": 8, "h": 3.6, "back": 3.4, "front": 6.6, "wall": "#b9c3d0", "wallMat": "panels", "floor": "panels", "floorColor": "#8a95a3", "ceiling": "#6a7684", "windows": [{ "wall": "L", "u": -1 }], "doors": [{ "wall": "R", "u": 1.5 }], "pendant": false, "lamps": 1.5 }`. `wallMat` takes the kit's walls or `wall`, `metro` (white tiles); `floor` takes `floor` (parquet), `tile` or the kit's. Without windows use light `day` and `lamps` 1.5. Furnish it with the furniture models (spec §6a) and your own. Hospital, dungeon, spaceship, shop, lab, church, gym...
- A village or street = several houses along the path: alternate `w`, `h`, `color`, roof and distance, turn each one towards the path (`ry` 60 on the left, -60 on the right, 0 at the end), add a fountain, low walls, trees, lamps.

## 9. Recipes

- **Vehicle**: body (`extrude` side outline with `bevel`, or boxes with `round`), `gloss` dark windows slightly proud of the body, wheels in a group with `spin` and `mirror: "z"`, lights `glow`. Nose towards +x. Wheel spin in degrees/s = -speed(m/s) / radius × 57.
- **Round tower / lighthouse / silo**: `cylinder` + ring of `box` `around` as battlements + `roof` `cone` or `dome`.
- **Windmill**: `cylinder` + `cone` roof + a group at the hub with `spin` holding four blades rotated 90° apart.
- **Campfire**: `cylinder` logs `around`, 3-4 `cone` `glow` with `swing`, `light` with `flicker`, `smoke`.
- **Fountain**: `lathe` basin `ashlar`, `cylinder` `water`, `lathe` column, `smoke` with blue-white colour, small `h` for spray.
- **Robot / statue / monster**: `ball` and `limb` bodies; arms and legs as groups with `swing`. People should stay as the usual 2D cast.

## 10. Checks and limits

- `unknown shape/material/model` in the render output = a typo; the message lists the valid names.
- Faces buried in each other flicker: leave 1-2 cm between coplanar surfaces.
- The sun comes from the left. If a front looks dull, set `"sun": { "az": -30, "el": 35 }`.
- Vertical format sees about 5 m across at 12 m distance with `fov` 48: for a house 8 m wide put the camera 20-22 m away.
- Keep `light` parts to 2-4 per scene, and few models with more than ~150 parts.
- Say honestly that real monuments, brands and characters come out as a simplified original version. Do not build copyrighted characters.
