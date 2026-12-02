# Texture library (CC0, Poly Haven)

25 PBR sets at 2k JPG, 316 MB on disk: 17 fill the requested slots, 8 are extras that the hall will want. Every file was checked against the md5 that the Poly Haven API publishes.

- Manifest: `assets/textures.json` (id, name, slot, `maps` file paths, `urls` for pages, `size_m` in metres, measured albedo / roughness / metalness, three.js hints, source URL, licence, md5).
- Files: `assets/textures/<id>/<id>_<map>_2k.jpg` with `<map>` one of `diff` (base colour, sRGB), `nor_gl` (normal, OpenGL), `rough`, `ao`, `disp` (height, 8-bit), `arm` (AO in R, roughness in G, metalness in B); `metal` and `mask` where the asset has them.
- Contact sheet: `assets/contact_textures.png` (diffuse maps as downloaded). Lit check in three.js r170 through `tools/render.mjs`: `assets/textures/_preview/materials_1.png` to `materials_3.png` (0.8 m blocks at real texel scale) and `desk.png`, `desk_macro.png`; the page is `assets/textures/_preview/index.html`.
- Licence: CC0 1.0, no attribution needed. Source page of each set: `https://polyhaven.com/a/<id>`.
- To add a set or rebuild this file, the manifest and the contact sheet: `assets/textures/_tools/README.md`.
- The numbers in the tables are measured from the downloaded files: albedo = mean linear luminance of `diff` (0 black, 1 white), rough and metal = mean of the `arm` green and blue channels.

## Use in three.js r170

```js
// tex = manifest.textures.find(t => t.id === 'concrete_wall_008')   (or manifest.slots.concrete_wall_clean -> id)
const L = new THREE.TextureLoader();
const load = (url, srgb) => { const t = L.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / tex.size_m[0], 1 / tex.size_m[1]);            // UVs in metres
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const arm = load(tex.urls.arm);
const mat = new THREE.MeshStandardMaterial({ map: load(tex.urls.diff, true), normalMap: load(tex.urls.nor_gl),
  aoMap: arm, roughnessMap: arm, roughness: 1, metalness: tex.three.metalness,
  metalnessMap: tex.three.use_metalness_map ? arm : null });
```

- Only three sets are real metals (`corrugated_iron`, `metal_plate_02`, `rusty_metal_04`); the painted metals are dielectric (metalness 0). `hessian_230` has a non-zero blue channel in `arm` that is not metalness: keep metalness 0 there.
- `disp` is 8-bit: fine for parallax or a bump-level displacement, too coarse for close-up geometry displacement (16-bit PNG/EXR exist on Poly Haven under the same ids).
- Colour can only be multiplied down in a material, so the pale sets (`painted_plaster_wall`, `plastered_wall`, `corrugated_iron`) are the ones to tint.
- Several concretes have a warm cast (`concrete_wall_008` averages `#8d8670`). `measured.neutral_tint` in the manifest is the linear `material.color` that makes the mean neutral grey; multiply further towards steel blue from there.

## Concrete walls (5)

| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |
|---|---|---:|---:|---|---:|---:|---|
| `concrete_wall_008` | concrete_wall_clean | 2.71 | 1.32 | #8d8670 0.238 | 0.74 | 0.00 | Main hall walls and columns: clean cast-in-place concrete with a panel-joint grid and tie-bolt holes; the calmest wall set, with no visible repeat on a 16 x 9 m wall. |
| `concrete_layers` | concrete_wall_stained | 1.55 | 0.76 | #6d655e 0.134 | 0.93 | 0.00 | Damp, stained concrete: dark pour layers with pale drip runs and water marks. Upper walls, beams, stair cores, anything under a leak. |
| `concrete_layers_02` | concrete_wall_formwork | 2 | 0.98 | #7e7b75 0.197 | 0.82 | 0.00 | Board-formed concrete with horizontal plank lines and knot ghosts: the brutalist signature surface for columns, balcony fronts and the telescreen surround. |
| `concrete` | concrete_wall_fluted (extra) | 4 | 1.95 | #736b5c 0.151 | 0.51 | 0.01 | Vertical precast panels with batten ribs and bug-holes on a 4 m tile: pilasters, facade, very large walls where a long repeat matters. |
| `concrete_wall_006` | concrete_wall_dark_damp (extra) | 2 | 0.98 | #5c5146 0.087 | 0.77 | 0.01 | Darkest wall (albedo 0.09): mottled brown-grey with rust blotches and deep pitting. Plinths, basement corridor, the wall behind the last desk rows. |

- `concrete_layers`: Strong horizontal banding every 1.55 m: on big walls scale the tile x2 or break it up with concrete_wall_008.
- `concrete`: Old asset: roughness map is low (mean 0.51) and the normal map is soft; raise roughness x1.5 and normalScale to 1.5-2.

## Floors and ground (4)

| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |
|---|---|---:|---:|---|---:|---:|---|
| `concrete_floor_worn_001` | concrete_floor_smooth | 3 | 1.47 | #565754 0.094 | 0.54 | 0.01 | Hall floor: worn-smooth blue-grey slab with fine scratches. Roughness mean 0.54 gives a soft sheen that carries CRT and lamp reflections; 3 m tile. |
| `hangar_concrete_floor` | concrete_floor_rough | 2 | 0.98 | #34302d 0.030 | 0.77 | 0.01 | Rough, near-black floor (albedo 0.03): pitted and scuffed. Aisles, service areas, under the desks, loading dock. |
| `asphalt_02` | exterior_asphalt | 3 | 1.47 | #5b5b55 0.103 | 0.77 | 0.02 | Exterior ground: cracked asphalt with coarse aggregate on a 3 m tile. Darken and gloss it for the wet night look. |
| `rubber_tiles` | floor_tile_rubber | 2 | 0.98 | #202125 0.015 | 0.75 | 0.01 | Near-black rubber floor tiles (albedo 0.015) with shallow seams, about 0.5 m per tile: the dark floor between desk rows, lift lobby, control room. |

- `concrete_floor_worn_001`: For a polished/waxed look multiply roughness by 0.5-0.7.
- `asphalt_02`: Dry albedo is mid-grey (0.10). Wet look: material.color 0.45, roughness x0.45 (or lerp to 0.08 inside a puddle mask); keep normalScale 1.

## Metal (6)

| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |
|---|---|---:|---:|---|---:|---:|---|
| `green_metal_rust` | painted_metal_green | 1 | 0.49 | #3f4d34 0.066 | 0.50 | 0.00 | Institutional green paint on steel with chips, blisters and rust runs: desk frames, lockers, filing cabinets, dado panels, doors. 1 m tile. |
| `rusty_metal_sheet` | painted_metal_grey | 2 | 0.98 | #776e56 0.159 | 0.82 | 0.00 | Grey-blue paint worn through to orange rust: cable trays, duct panels, shutters, the backs of signs. 2 m tile. |
| `blue_metal_plate` | painted_metal_blue (extra) | 2.5 | 1.22 | #2a3f4d 0.046 | 0.28 | 0.00 | Steel-blue painted plate with scuffs, chips and seam lines, semi-gloss (roughness 0.28): terminal housings, desk pedestals, telescreen frame. The palette key colour. |
| `corrugated_iron` | steel_galvanized | 1.12 | 0.55 | #aab3af 0.439 | 0.70 | 0.99 | Galvanised steel with zinc spangle and fine corrugation: ducts, vent covers, lamp reflectors, roofing. Real metalness map (mean 0.99). |
| `metal_plate_02` | steel_bare_plate (extra) | 2 | 0.98 | #55493e 0.070 | 0.66 | 0.91 | Bare worn steel plates with scraped paint and a real metalness map (mean 0.91): floor plates, kick-plates, machine panels, lift doors. |
| `rusty_metal_04` | metal_rusty | 2 | 0.98 | #5b4c42 0.078 | 0.70 | 0.21 | Heavy rust breaking through flaking grey paint; metalness map is mixed (mean 0.21): pipes, exterior doors, neglected fixtures. |

- `green_metal_rust`: Painted metal is a dielectric: metalness 0. Old asset with a soft normal map; normalScale 1.5 helps.
- `corrugated_iron`: Corrugation lives in the normal map (mean tilt 21.8 deg). Leave normalMap off for a flat galvanised sheet. Needs an environment map to read as metal.

## Wood (3)

| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |
|---|---|---:|---:|---|---:|---:|---|
| `wood_table_worn` | wood_desk_worn | 0.55 | 0.27 | #543015 0.040 | 0.72 | 0.01 | Hero desk top: worn, stained, scratched brown wood. A 0.55 m tile gives 0.27 mm per texel, enough for the pen-on-paper close-ups. |
| `lacquered_cherry_wood` | wood_desk_dark | 1 | 0.49 | #2f1d0f 0.015 | 0.25 | 0.01 | Dark lacquered desk top (albedo 0.015, roughness 0.25): glossy, with plank seams, knots and fine scratches; reflects the desk lamp and the CRT. |
| `flamed_black_veneer` | laminate_dark (extra) | 1 | 0.49 | #56504d 0.083 | 0.69 | 0.00 | Charcoal veneer that reads as dark laminate: a cool-toned alternative desk top, wall panelling, cabinet sides. |

- `lacquered_cherry_wood`: Consider MeshPhysicalMaterial clearcoat 0.6, clearcoatRoughness 0.15 over roughness 0.5 for a deeper lacquer.

## Plaster (2)

| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |
|---|---|---:|---:|---|---:|---:|---|
| `plastered_wall_03` | plaster_wall | 4 | 1.95 | #897d72 0.212 | 0.91 | 0.00 | Dingy brown-grey plaster with scuffs and hairline crazing on a 4 m tile: corridors, office partitions, ceiling soffits. |
| `painted_plaster_wall` | plaster_painted_pale (extra) | 2 | 0.98 | #aba3a0 0.374 | 0.92 | 0.00 | Pale painted plaster (albedo 0.37) with faint streaks: tint with material.color for two-tone institutional walls (green dado, cream above). |

## Fabric, leather, paper (5)

| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |
|---|---|---:|---:|---|---:|---:|---|
| `hessian_230` | fabric_coarse | 0.269 x 0.267 | 0.13 | #8f7a5a 0.204 | 0.58 | 0.25 | Coarse jute hessian with an open weave: banners, sacking, pin-board backing. 0.27 m tile; an alpha mask of the weave holes is included. |
| `brown_leather` | leather_seat | 0.4 | 0.20 | #512e10 0.037 | 0.66 | 0.03 | Matte dark-brown upholstery leather with fine grain and soft wrinkles: chair seats and backs, desk blotters, door padding. 0.4 m tile. |
| `linoleum_brown` | paper_cardboard | 2 | 0.98 | #997b59 0.216 | 0.65 | 0.00 | Stand-in for cardboard: a tan fibrous surface that reads as kraft board or a manila folder when one tile is mapped to 0.25 m. At its real 2 m scale it is a period brown linoleum floor. |
| `plastered_wall` | paper_plain_substitute (extra) | 2 | 0.98 | #b0a89d 0.398 | 0.91 | 0.00 | Stand-in for writing paper: pale (albedo 0.40), matte, with a fine fibre-like crackle. Map one tile to 0.25 m and tint slightly warm for forms and memo sheets. At real scale it is a pale plaster wall. |
| `book_pattern` | book_cloth (extra) | 0.3 | 0.15 | #454017 0.050 | 0.77 | 0.03 | Cloth book binding in olive (diff) and oxblood (diff_col2), plus a strip of stacked page edges (page, 2048x1484): ledgers, policy and history binders, file spines. |

- `hessian_230`: Do NOT feed the arm blue channel to metalnessMap here (it is not zero: mean 0.25); set metalness 0. For a coloured banner use nor_gl + arm with a flat material.color, or tint diff; add sheen 0.3-0.6 on MeshPhysicalMaterial. mask = alphaMap (alphaTest 0.5).
- `linoleum_brown`: Poly Haven has no plain paper or cardboard texture; this and plastered_wall are the nearest matches. Both are shown at desk scale in _preview/desk_macro.png (folder = linoleum_brown, sheets = plastered_wall, one tile mapped to 0.25 m).
- `plastered_wall`: As paper: one tile = 0.25 m, normalScale 0.3, material.color about #fff3dc; draw print and ink into a canvas over the diff map (see _preview/desk_macro.png).
- `book_pattern`: diff_col2 is red, which the film palette excludes: use diff (olive) or desaturate. page is a photo of stacked book edges, not a tileable sheet.

## Tiling at hall scale

Checked in three.js on 16 x 9 m walls seen front-on and on 4 x 60 m floor lanes seen from 2.6 m (`assets/textures/_preview/tiling_walls.png`, `tiling_walls_panelled.png`, `tiling_floors.png`).

| id | when the texture is simply repeated |
|---|---|
| `concrete_wall_008` | No visible repeat on a 16 x 9 m wall. |
| `concrete_layers` | Bands repeat every 1.55 m: obvious on a 16 x 9 m wall when simply repeated; fine once the wall is panelled. |
| `concrete_layers_02` | Light and dark band pairs and the knot blotches repeat every 2 m: obvious on a 16 x 9 m wall when simply repeated; fine once panelled. |
| `concrete` | The stain pattern repeats every 4 m but reads as panel modules. |
| `concrete_wall_006` | Dark vertical bands repeat every 2 m: a visible grid on a 16 x 9 m wall when simply repeated; fine once panelled. |
| `concrete_floor_worn_001` | No visible repeat down a 4 x 60 m lane seen from 2.6 m. |
| `hangar_concrete_floor` | No visible repeat down a 4 x 60 m lane seen from 2.6 m. |
| `asphalt_02` | The long crack runs along V and lines up with itself every 3 m, so down a lane it reads as one continuous seam: rotate the UVs 90 degrees or shift alternate strips. |
| `plastered_wall_03` | Cloudy blotches repeat every 4 m: a faint quilt on a 16 x 9 m wall when simply repeated; fine once panelled. |
| `rubber_tiles` | The tile joints hide the 2 m repeat. |

The fix that worked without any shader work: build a wall from cast panels (2.0 x 1.5 m with a 15 mm joint in the test) and give every panel a random crop of the tile, a random UV offset plus a random mirror. Per panel corner at (x, y) metres from the panel origin: `u = ou + s * x / size_m[0]`, `v = ov + y / size_m[1]`, with `ou`, `ov` uniform in [0, 1) and `s` = +1 or -1 from a seeded PRNG. In the panelled render none of the six walls shows a long-range pattern (`concrete_layers` keeps its bands inside each panel, but they no longer line up across the wall); a panel grid is right for this architecture anyway.

## Requested slots and what fills them

| requested | id |
|---|---|
| 3 concrete walls: clean / stained-damp / formwork lines | `concrete_wall_008`, `concrete_layers`, `concrete_layers_02` |
| 2 concrete floors: worn smooth / rough | `concrete_floor_worn_001`, `hangar_concrete_floor` |
| 1 dark asphalt or wet-looking exterior ground | `asphalt_02` |
| 2 painted metal, institutional grey-green, chipped | `green_metal_rust`, `rusty_metal_sheet` |
| 1 galvanised or brushed steel | `corrugated_iron` |
| 1 rusty metal | `rusty_metal_04` |
| 2 dark wood or laminate for desk tops | `wood_table_worn`, `lacquered_cherry_wood` |
| 1 plaster wall | `plastered_wall_03` |
| 1 vinyl or rubber floor tile | `rubber_tiles` |
| 1 coarse fabric (banners) | `hessian_230` |
| 1 leather or vinyl (chair seats) | `brown_leather` |
| 1 plain paper or cardboard | `linoleum_brown` |

Gaps and substitutions:

- Paper / cardboard: Poly Haven has one asset in its Paper & Card category and it is peeling wallpaper. `linoleum_brown` (reads as kraft board at small scale) and `plastered_wall` (reads as pale fibrous paper at small scale) stand in.
- Galvanised steel: Poly Haven has no flat galvanised or brushed sheet. `corrugated_iron` is galvanised with a fine corrugation in its normal map; without the normal map it is a flat galvanised sheet with the right spangle, roughness and metalness.
- Asphalt: `asphalt_02` is mid-grey when dry; the wet night look is a material setting (see its note), not a different texture.

## Added for the opening (open2), 30 Nov 2026: 11 sets at 2K, 179.3 MB

Fetched with `assets/textures/_tools/dl_textures.py` (state `lab/v11/open2/assets_state`), each file checked against the md5 of the Poly Haven API; licence CC0 1.0; source page `https://polyhaven.com/a/<id>`. Not yet measured or put into `assets/textures.json`: see `lab/v11/open2/ASSETS_ADDED.md`.

| id | name | what | tile (m) | maps (2k jpg) | MB | source (CC0 1.0) |
|---|---|---|---:|---|---:|---|
| `brown_mud_leaves_01` | Brown Mud Leaves 01 | `land`: the meadow's wet earth between the tufts | 1.30 | diff nor_gl rough ao disp arm | 21.9 | https://polyhaven.com/a/brown_mud_leaves_01 |
| `muddy_tracks` | Muddy Tracks | `land`: ruts that hold water (the track along the wire) | 2.25 | diff nor_gl rough ao disp arm | 20.1 | https://polyhaven.com/a/muddy_tracks |
| `mud_forest` | Mud Forest | `land`: dark wet mud round the puddle | 2.35 | diff nor_gl rough ao disp arm | 19.2 | https://polyhaven.com/a/mud_forest |
| `rocky_gravel` | Rocky Gravel | `land`: the raked strip between the two fences | 1.81 | diff nor_gl rough ao disp arm | 23.5 | https://polyhaven.com/a/rocky_gravel |
| `withered_grass` | Withered Grass | `land`: the meadow far from the lens (under the blades, and beyond them) | 2.00 | diff nor_gl rough ao disp arm | 25.8 | https://polyhaven.com/a/withered_grass |
| `aerial_grass_rock` | Aerial Grass Rock | `land`: the far ground, to the horizon | 15.00 | diff nor_gl rough ao disp arm | 11.6 | https://polyhaven.com/a/aerial_grass_rock |
| `dirty_concrete` | Dirty Concrete | `city`: the yard's wet concrete | 3.00 | diff nor_gl rough ao disp arm | 8.0 | https://polyhaven.com/a/dirty_concrete |
| `preconcrete_wall_001` | Preconcrete Wall 001 | `city`: precast panels on a 4 m tile for the wall's face (far and middle distance; the skin round his window needs finer: see below) | 4.00 | diff nor_gl rough ao disp arm | 3.7 | https://polyhaven.com/a/preconcrete_wall_001 |
| `rust_coarse_01` | Rust Coarse 01 | `wire`: the sign's post, the fence posts' feet, the lamp posts | 2.20 | diff nor_gl rough ao disp arm | 17.9 | https://polyhaven.com/a/rust_coarse_01 |
| `rusty_painted_metal` | Rusty Painted Metal | `wire`: the title board (paint going to rust) | 2.20 | diff nor_gl rough ao disp arm | 9.2 | https://polyhaven.com/a/rusty_painted_metal |
| `mossy_rock` | Mossy Rock | `land`: the faces of built stones and the plinths of posts | 3.00 | diff nor_gl rough ao disp arm | 18.5 | https://polyhaven.com/a/mossy_rock |
