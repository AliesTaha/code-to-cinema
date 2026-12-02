# Prop model library (CC0, Poly Haven)

70 models, 1,499,090 triangles in total, 460 MB on disk. Every model was loaded with GLTFLoader in three.js r170 and rendered through `tools/render.mjs`; the numbers below are what three.js measured, not the catalogue values.

- Manifest: `assets/models.json` (id, name, `gltf` path, `url` for pages, `size_m` [x, y, z] in metres, triangles, materials, textures, texture resolution, source URL, per-material maps, and the pieces of the modular kits under `parts`).
- Files: `assets/models/<id>/<id>_<1k|2k>.gltf` (or `..._three.gltf` where the export needed repair) + `<id>.bin` + `textures/*.jpg|png`. Textures are base colour, OpenGL normal and a packed ARM map (AO in R, roughness in G, metalness in B), which GLTFLoader wires up on its own.
- Units are metres, Y up. Most models sit on y = 0 with the origin under the base; check `bbox_min` / `bbox_max` in the manifest before placing.
- Licence: CC0 1.0, no attribution needed. Source page of each model: `https://polyhaven.com/a/<id>`.
- Contact sheets of the library: `assets/models/contact_01.png`, `assets/models/contact_02.png`, `assets/models/contact_03.png`, `assets/models/contact_04.png`, `assets/models/contact_05.png`, `assets/models/contact_06.png` (1920x1080, up to 12 models each, neutral studio three-point light, ACES).
- `assets/models/contact_07.png`: the hero pieces as single nodes of their kits, with a test card on the CRT glass.
- `assets/models/contact_08.png`: hero props under an amber key and a steel-blue rim on black (`mood=hall`), cut-outs with hashed alpha.
- `assets/models/demo_desk.png`: `_demo_desk.html`: the terminal desk assembled from the library, 269 instanced desks behind it, lens blur by accumulation.
- `assets/models/demo_desk_top.png`: the same desk from above (`view=top`).
- `assets/models/demo_desk_wide.png`: the rows and ceiling lamps (`view=wide`).

Fifteen files had to be repaired for three.js: Poly Haven's glTF export leaves out the separate opacity maps, so the chain-link wire rendered as solid sheets, lamp and camera glass rendered opaque, and the bare bulb rendered black. The repaired file is `<id>_<res>_three.gltf` (base colour and alpha baked into one PNG, alpha mode set, transmission removed); the download is kept untouched beside it. `models.json` points at the repaired file and names the original in `gltf_original`.

`assets/models/props.js` is an optional loader: `loadProp(id, { parts, hide, base, screen })`, `instancedProp(id, matrices)` for the rows, `crtScreenGeometry(id)` and `useAlphaHash(object)`. `_viewer.html` and `_demo_desk.html` load everything through it. Copies of a prop share their materials.

## Best hero props for the desk close-ups

- **television_02** (0.400 x 0.411 x 0.350 m, 2,310 tris, 2k): the terminal. `loadProp('television_02', { screen: material })` adds the CRT glass as a mesh with 0..1 UVs, so the questions and PERMISSION DENIED go on a canvas texture or shader
- **metal_office_desk** (2.00 x 0.787 x 0.947 m, 6,898 tris, 2k): scratched grey steel top at y 0.79 for the pen-on-paper shots; drawers are nodes and can be pulled open
- **stationery_supplies** (0.302 x 0.164 x 0.084 m, 4,412 tris, 2k): `parts: 'pen_fancy'` is the striped ballpoint (1,339 triangles, 0.131 m); the pencils and the steel cup dress the desk
- **office_notepads** (1.10 x 0.022 x 0.660 m, 666 tris, 2k): `parts: 'a4_a'` is one A4 sheet (0.21 x 0.29 m, 120 triangles so it can curl); draw the ten questions on your own canvas and keep this as the paper underneath
- **clipboard** (0.229 x 0.042 x 0.337 m, 6,176 tris, 2k): holds the answer sheet; the steel clip gives a specular highlight in the lamp light
- **classic_laptop** (0.652 x 0.543 x 0.486 m, 14,450 tris, 2k): `parts: 'classic_laptop'` is the base alone: a beige keyboard for the typing and submit shots (scale about 0.7)
- **industrial_pipe_lamp** (0.183 x 0.364 x 0.262 m, 8,626 tris, 2k): dark practical with a glowing filament in frame; `desk_lamp_arm_01` is the taller amber alternative
- **binder_notebook** (0.584 x 0.025 x 0.200 m, 18,077 tris, 2k): open leather binder for the memo, closed one for the stack beside it
- **vintage_wooden_drawer_01** (1.72 x 1.09 x 1.01 m, 5,184 tris, 2k): the card-file chest for policy and history: brass label holders read well in shallow focus
- **hanging_industrial_lamp** (0.550 x 1.36 x 0.550 m, 9,530 tris, 2k): the lamp over the desk and the out-of-focus highlights down the hall

## Desks, seating, storage (12)

| id | size x, y, z (m) | triangles | mat / tex | tex | look | use in the film |
|---|---|---:|---|---|---|---|
| `metal_office_desk` **hero** | 2.00 x 0.787 x 0.947 | 6,898 | 1 / 3 | 2k | Grey steel tanker desk, scratched paint; six drawers and two pull-out trays are separate nodes; top 2.00 x 0.92 m at y 0.79 | The hero terminal desk (sitter on the +Z side). Drawers can slide open for the files beat |
| `SchoolDesk_01` | 0.712 x 0.883 x 0.546 | 4,162 | 1 / 3 | 2k | Single pupil desk: laminate top 0.70 x 0.52 m at y 0.88, grey book box open toward -Z, tubular legs | Instanced rows for the hundreds of seated models (the pupil sits on the -Z side); scale 0.85 for a 0.75 m top |
| `SchoolChair_01` | 0.566 x 1.01 x 0.675 | 5,072 | 1 / 3 | 2k | Navy moulded-plastic school chair on chrome legs, seat at y 0.50; the sitter faces +Z | The seat in every row and the steel-blue accent; fits the -Z side of SchoolDesk_01 as it is, turn it 180 degrees for metal_office_desk |
| `metal_stool_02` | 0.448 x 0.458 x 0.473 | 6,532 | 1 / 3 | 2k | Low round work stool, worn wooden seat at y 0.45 on dark bent-tube legs | Austere alternative seat for the rows; reads well from above |
| `metal_stool_03` | 0.461 x 1.02 x 0.471 | 6,576 | 1 / 3 | 2k | Rusty green steel stool with a back plate, seat at y 0.70 | Supervisor or guard perch; too high for the 0.79 m desk |
| `WoodenTable_01` | 1.80 x 0.549 x 0.657 | 952 | 1 / 3 | 2k | Long low plank table in dark amber wood, 1.80 x 0.66 m top at y 0.55 | Bench along the hall walls or in the dormitory |
| `vintage_wooden_drawer_01` **hero** | 1.72 x 1.09 x 1.01 | 5,184 | 1 / 3 | 2k | Oak card-file chest 1.72 m wide and 1.09 m high, six drawers with brass label pulls, one ajar | The files: policy and history drawers, amber wood for the reading scene |
| `worn_metal_rack` | 0.915 x 1.90 x 0.600 | 6,372 | 1 / 3 | 2k | Olive steel angle rack, four dusty shelves (y 0.43 to 1.90), 0.92 x 0.60 m | Archive shelving, rows of them behind the hall |
| `wooden_bookshelf_worn` | 1.37 x 2.06 x 0.581 | 10,106 | 1 / 3 | 2k | Tall whitewashed bookcase, six shelves, 1.37 x 2.06 m | Archive wall, filled with the encyclopedia set and boxes |
| `tool_cart` | 1.27 x 0.965 x 0.754 | 29,394 | 1 / 3 | 2k | Green enamel steel trolley with two drawers, chipped paint, castors, tray at y 0.90 | File trolley parked in an aisle |
| `hand_truck` | 0.593 x 1.40 x 0.693 | 13,220 | 1 / 3 | 1k | Red tubular sack truck with worn paint, 1.40 m tall | Leaning by the archive under a stack of boxes |
| `old_bed_frame` | 0.905 x 1.20 x 2.00 | 49,990 | 1 / 3 | 2k | Rusty white iron hospital bed, wire-mesh base at y 0.45, 0.90 x 2.00 m | Dormitory rows; nothing soft on it |

## Lamps and light fixtures (12)

| id | size x, y, z (m) | triangles | mat / tex | tex | look | use in the film |
|---|---|---:|---|---|---|---|
| `desk_lamp_arm_01` **hero** | 0.202 x 0.893 x 0.614 | 24,102 | 2 / 3 | 2k | Orange spring-arm drafting lamp, fixed pose; origin on the desk top, the clamp reaches 0.09 m below it; head 0.69 m up, shining down and toward -Z | Amber practical clamped to a desk edge. One mesh: the arm cannot be re-posed |
| `industrial_pipe_lamp` **hero** | 0.183 x 0.364 x 0.262 | 8,626 | 2 / 4 | 2k | Dark pipe-fitting desk lamp with enamel shade, 0.36 m; the Edison bulb is its own emissive node | Desk practical for close-ups; put a warm light at the bulb (0, 0.30, 0.06) |
| `hanging_industrial_lamp` **hero** | 0.550 x 1.36 x 0.550 | 9,530 | 2 / 5 | 2k | Pale green enamel pendant with glass, wire guard and chain; origin at the ceiling hook, hangs 1.36 m | The hall's ceiling lamps in a grid; emitter at y -1.06 |
| `caged_hanging_light` | 1.16 x 0.750 x 0.315 | 22,893 | 1 / 4 | 2k | Green twin-tube fluorescent batten in a wire cage on two chains; origin at the ceiling, hangs 0.75 m | Rows over the desk aisles for the cold steel-blue light |
| `mounted_fluorescent_lights` | 0.912 x 0.035 x 0.645 | 17,820 | 2 / 4 | 2k | Seven white surface-mounted tube fittings 0.88 m long (nodes a to g), some with bare tubes | Ceiling strips in corridors and the file room |
| `industrial_wall_lamp` | 0.274 x 0.430 x 0.140 | 4,446 | 2 / 7 | 2k | Rusty bulkhead lamp, frosted ribbed glass in a cage, 0.43 m tall; back plate at z 0 | Wall lights along the hall and on the facade |
| `industrial_caged_sconce` | 1.21 x 0.913 x 0.389 | 26,576 | 1 / 4 | 2k | Kit: caged jam-jar sconces on conduit (single, double, corner) plus loose fittings, laid out as parts | Conduit-fed wall lights; use nodes a, b, c or light |
| `security_light` | 0.323 x 0.531 x 0.417 | 4,668 | 3 / 4 | 2k | Old yard light: black housing, galvanised collar, prismatic glass refractor, 0.53 m | Over the exterior door and the loading bay |
| `pull_chain_light_socket` | 0.110 x 0.165 x 0.110 | 10,902 | 1 / 3 | 1k | White porcelain ceiling socket with a brass bead chain | Bare-bulb pendant with lightbulb_01 in the file room |
| `lightbulb_01` | 0.060 x 0.100 x 0.060 | 4,372 | 2 / 5 | 1k | Clear incandescent bulb, dusty glass, filament, steel cap, 0.10 m | Screws into the pull-chain socket or any shade; the filament is emissive |
| `street_lamp_01` | 0.704 x 3.87 x 0.387 | 30,610 | 3 / 4 | 2k | Black cast-iron lantern post 3.87 m tall with glass panes; bulb at y 3.27 | Street lights for the rainy exterior |
| `street_lamp_02` | 0.387 x 1.68 x 0.807 | 20,338 | 3 / 4 | 2k | The same lantern on a wall bracket, 1.68 m; origin at the wall | On the ministry facade beside the doors |

## Screens, radios, clocks, surveillance (12)

| id | size x, y, z (m) | triangles | mat / tex | tex | look | use in the film |
|---|---|---:|---|---|---|---|
| `television_02` **hero** | 0.400 x 0.411 x 0.350 | 2,310 | 1 / 3 | 2k | Small grey-white CRT set, 0.40 x 0.41 x 0.35 m, dark curved glass, speaker grille below | The terminal on every desk. The glass (0.317 x 0.237 m) can be cut out as its own mesh for the screen text |
| `Television_01` | 0.600 x 0.457 x 0.471 | 1,918 | 1 / 3 | 2k | Wood-grain 1970s CRT with two dials, 0.60 x 0.46 x 0.47 m | Older terminal for the file room or a supervisor desk; screen 0.38 x 0.29 m |
| `classic_laptop` **hero** | 0.652 x 0.543 x 0.486 | 14,450 | 2 / 3 | 2k | Beige early-90s laptop with trackball and German key legends; base, lid and stand are separate nodes; oversize at 0.65 m wide | Hide the lid and the base is the only keyboard in the library; scale about 0.7 |
| `cassette_player` | 0.130 x 0.237 x 0.049 | 4,830 | 3 / 7 | 1k | White shoebox cassette recorder with piano keys, tape visible behind a smoked window, 0.24 m; stands upright with its back at z 0 | Desk dressing for dictation or monitoring; turn it -90 degrees about X to lay it flat |
| `vintage_radio_transceiver` | 0.574 x 0.434 x 0.413 | 42,350 | 2 / 6 | 2k | Olive military radio set with whip antenna, desk microphone, morse key and cables | Supervisor station or the telescreen control desk |
| `vintage_spacecraft_instrument` | 0.410 x 0.269 x 0.204 | 13,279 | 2 / 4 | 2k | Pale green worn instrument box with a round glass port and knobs, cyrillic labels | Wall or desk instrument that reads as ministry hardware |
| `wall_clock` | 0.321 x 0.321 x 0.047 | 3,658 | 2 / 4 | 1k | Plain white-faced office wall clock with chrome rim, 0.32 m; the three hands are separate nodes | Hall clock; the hands can be animated |
| `Megaphone_01` | 0.371 x 0.300 x 0.229 | 15,814 | 1 / 3 | 1k | Red and white megaphone with coiled cable and hand microphone | Loudspeaker stand-in on a pole or a shelf |
| `ceiling_fan` | 1.46 x 0.516 x 1.46 | 16,356 | 1 / 5 | 2k | Dark four-blade ceiling fan with a small light; origin at the ceiling | Slow fans over the hall |
| `security_camera_01` | 0.170 x 0.286 x 0.554 | 13,571 | 2 / 4 | 2k | White CCTV housing on a wall bracket, lens visible behind the glass, 0.55 m long | Surveillance on every pillar, looking down the aisles |
| `korean_public_payphone_01` | 0.401 x 0.740 x 0.301 | 48,132 | 1 / 3 | 2k | Brushed-steel card payphone with handset, 0.74 m; Korean labels | The only telephone: exterior wall or lobby, not in close-up |
| `fire_alarm` | 0.099 x 0.144 x 0.026 | 2,705 | 1 / 3 | 1k | Red manual pull station, 0.14 m | Wall detail at eye level |

## Desk-top and archive props (12)

| id | size x, y, z (m) | triangles | mat / tex | tex | look | use in the film |
|---|---|---:|---|---|---|---|
| `stationery_supplies` **hero** | 0.302 x 0.164 x 0.084 | 4,412 | 1 / 3 | 2k | Nine nodes: three ballpoints (pen_fancy is the striped one), four pencils, eraser, steel cup; laid out as a vertical fan | The pen in the hand and on the answer sheet; load pieces with parts + base |
| `clipboard` **hero** | 0.229 x 0.042 x 0.337 | 6,176 | 1 / 3 | 2k | Masonite clipboard with a steel clip and worn edges, 0.23 x 0.34 m | Holds the answer sheet in the writing close-up |
| `office_notepads` **hero** | 1.10 x 0.022 x 0.660 | 666 | 1 / 3 | 2k | Ten nodes: A4 sheets and a stack, yellow legal pad and sheet, note and sticky stacks; loose sheets have no thickness | The paper: a4_a under the pen, stacks for dressing |
| `binder_notebook` **hero** | 0.584 x 0.025 x 0.200 | 18,077 | 1 / 3 | 2k | Two leather ring binders 0.20 m tall, one open with lined pages and a pen, one closed | The memo binder in the files scene |
| `book_encyclopedia_set_01` | 0.551 x 0.237 x 0.163 | 67,306 | 2 / 6 | 2k | Row of brown and gilt encyclopedia volumes A to Z, 0.55 m wide | Fills the archive shelves |
| `vintage_stapler` | 0.208 x 0.095 x 0.047 | 4,370 | 1 / 3 | 1k | Teal 1950s stapler with loose staple strips | Desk dressing in the close-ups |
| `magnifying_glass_01` | 0.132 x 0.272 x 0.027 | 7,240 | 2 / 4 | 1k | Black-handled reading glass, 0.27 m | Lying on the memo in the reading beat |
| `modified_thermos` | 0.143 x 0.306 x 0.101 | 11,576 | 1 / 3 | 1k | Green hammered-enamel vacuum flask with a steel cup, 0.31 m | The only drinking vessel in the library: desk dressing |
| `cigarette_pack` | 0.056 x 0.103 x 0.029 | 11,956 | 1 / 3 | 1k | Open red and white pack of filter cigarettes | Trace of the human supervisors in the file room |
| `vintage_lighter` | 0.080 x 0.065 x 0.014 | 3,366 | 2 / 3 | 1k | Brass petrol lighter with the lid open; lid, wheel and hinge are separate nodes | Beside the cigarette pack |
| `cardboard_box_01` | 0.387 x 0.342 x 0.516 | 16,952 | 1 / 3 | 1k | Scanned crushed carton with tape and strapping, 0.39 x 0.34 x 0.52 m | Archive boxes, stacked |
| `wooden_military_crate` | 1.24 x 0.465 x 0.520 | 22,986 | 1 / 3 | 1k | Dark red-brown wooden crate with steel bands and stencilling, 1.24 m long | Storage along the hall walls |

## Pipes, ducts, electrics, hall dressing (12)

| id | size x, y, z (m) | triangles | mat / tex | tex | look | use in the film |
|---|---|---:|---|---|---|---|
| `modular_airduct_rectangular_01` | 7.66 x 1.26 x 2.59 | 45,090 | 2 / 6 | 2k | Kit of galvanised rectangular duct: straights, bends, tees, reducers, grilles | Ceiling ducts running the length of the hall |
| `modular_airduct_circular_01` | 4.17 x 1.32 x 1.46 | 14,280 | 2 / 3 | 2k | Kit of spiral round duct, bends, flexible hose, fan and vent ends | Secondary ducts and wall vents |
| `modular_industrial_pipes_01` | 1.40 x 1.95 x 0.308 | 12,340 | 2 / 6 | 2k | Kit of blue-grey flanged pipe: straights, U and S bends, tees, red valve | Pipe runs on walls and columns |
| `modular_pipes` | 4.19 x 2.43 x 0.458 | 94,856 | 2 / 6 | 2k | Large kit of white painted pipe, elbows, tees, valves and gauges (many small nodes) | Dense plumbing in corridors |
| `modular_electric_cables` | 2.08 x 0.757 x 0.214 | 42,078 | 2 / 6 | 1k | Kit of conduit runs, junction boxes, switches and sockets | Conduit feeding lamps and desks; the switches for inserts |
| `power_box_01` | 0.461 x 0.503 x 0.399 | 21,272 | 1 / 3 | 1k | Grey breaker cabinet with its door open, rows of breakers and labels | Wall panel in the hall or the file room |
| `utility_box_01` | 0.520 x 1.12 x 0.432 | 4,404 | 1 / 3 | 1k | Blue-grey street power cabinet with warning stickers, 1.12 m | On the pavement outside |
| `korean_fire_extinguisher_01` | 0.280 x 0.659 x 0.367 | 9,913 | 3 / 9 | 1k | Red extinguisher on a red floor stand with a paper tag; Korean text | Hall corner detail |
| `exterior_aircon_unit` | 1.80 x 0.928 x 0.374 | 18,986 | 4 / 12 | 1k | Two wall-mounted condenser units on brackets, one clean and one rusted | Facade clutter in the rain |
| `rollershutter_door` | 3.08 x 2.40 x 0.300 | 1,104 | 2 / 4 | 2k | Two steel roller shutters 1.08 x 2.40 m: plain white, and one with graffiti | Use the plain node as a service door; leave out the graffiti node |
| `modular_metal_gutter` | 2.27 x 1.84 x 1.51 | 16,490 | 2 / 3 | 1k | Kit of zinc gutter, hopper, downpipes and brackets | Rainwater running down the facade |
| `barrel_03` | 0.634 x 0.930 x 0.639 | 1,473 | 1 / 3 | 1k | Blue steel 200-litre drum, scuffed | Loading bay and corridor ends |

## Rainy night exterior (10)

| id | size x, y, z (m) | triangles | mat / tex | tex | look | use in the film |
|---|---|---:|---|---|---|---|
| `concrete_road_barrier` | 1.55 x 0.831 x 0.639 | 60,928 | 1 / 3 | 2k | Scanned jersey barrier with flaking white and black paint, 1.55 m | Blocks the street in front of the ministry |
| `concrete_road_barrier_02` | 1.57 x 1.11 x 0.442 | 23,822 | 1 / 3 | 1k | Scanned concrete block with rusty lifting loops, 1.57 x 1.11 m | Checkpoint blocks |
| `modular_chainlink_fence` | 8.12 x 2.52 x 2.15 | 89,232 | 2 / 6 | 2k | Kit: 2.4 m chain-link panels, corner, double panel, gate with frame and latch, posts | Perimeter fence under the street lights |
| `modular_electricity_poles` | 13.1 x 7.00 x 1.96 | 200,610 | 2 / 6 | 2k | Kit of wooden utility poles 7 m tall, crossarms, insulators, transformers and brackets | Wires and poles against the night sky |
| `large_iron_gate` | 2.95 x 2.93 x 0.097 | 38,140 | 1 / 3 | 2k | Black wrought-iron double gate with scrollwork, 2.95 x 2.93 m | Ministry forecourt gate |
| `water_manhole_cover` | 0.691 x 0.068 x 0.691 | 6,301 | 1 / 3 | 1k | Rusty cast-iron WATER cover, 0.69 m | Wet street detail for reflections |
| `fire_hydrant` | 0.875 x 0.799 x 0.318 | 86,316 | 2 / 6 | 1k | Two red pillar hydrants, one more weathered | Kerb detail |
| `metal_trash_can` | 1.78 x 0.906 x 0.556 | 13,960 | 3 / 6 | 1k | Two galvanised dustbins with loose lids, clean and rusted; lids and handles are nodes | Alley by the service door; the closest thing to a bucket |
| `trashbag` | 0.528 x 0.575 x 0.463 | 4,482 | 1 / 3 | 1k | Scanned black refuse sack | Piled by the bins |
| `barrel_stove` | 0.593 x 0.856 x 0.593 | 9,216 | 1 / 3 | 1k | Rusty burn barrel with air holes, 0.86 m | A fire for warm light outside |

## A desk layout that works

- `_demo_desk.html` assembles one terminal desk in front of 269 instanced desks through `props.js`; these placements come from it (metres, yaw in radians about Y).
- `metal_office_desk` at the origin: top at y 0.7875, 2.00 x 0.92 m, sitter on the +Z side.
- `television_02` at (0, 0.7875, -0.17): the glass ends up at z -0.05, facing the sitter. Its top is 0.41 m above the desk.
- Keyboard: `classic_laptop` base at (0, 0.7875, 0.24), scale 0.68, which makes it 0.44 x 0.33 m.
- `clipboard` at (0.56, 0.7875, 0.17), yaw 0.22; the sheet `office_notepads` `a4_a` 6.2 mm above the desk top; `pen_fancy` 6.8 mm above it, yaw 0.85.
- `industrial_pipe_lamp` at (0.84, 0.7875, -0.20), yaw -0.62, with a SpotLight at its bulb (local 0, 0.30, 0.062): colour 0xffa24f, 2.6 cd, angle 1.0, penumbra 0.75, aimed at the paper. Emissive intensity turned down from 82 to 14.
- `SchoolChair_01` at (0, 0, 0.98), yaw pi.
- Rows: `SchoolDesk_01` at scale 0.85 and yaw pi on a 1.6 x 2.0 m grid, `SchoolChair_01` 0.50 m further toward +Z (same scale and yaw), `television_02` at scale 0.85 on top (y 0.75, 0.03 m toward -Z).
- Ceiling: `hanging_industrial_lamp` hooks at y 5.2 on a 6.4 x 7.0 m grid, a cold SpotLight (0xa9c6ff, 46 cd) 1.12 m below each hook, emissive intensity 60.
- Cost: 3.57 million triangles per sub-frame (269 desks, chairs and terminals as InstancedMesh, 25 lamps, 26 spot lights); a 1920x1080 frame of 64 sub-frames takes 2.5 s through `tools/render.mjs` on the M4 Pro. The page's own timer reads 20 ms because `gl.finish()` returns before the GPU is done: trust the harness time.

## Things to know before using them

- Kits are laid out side by side in one file (`modular_*`, `stationery_supplies`, `office_notepads`, `industrial_caged_sconce`, `mounted_fluorescent_lights`, `metal_trash_can`, `rollershutter_door`, `exterior_aircon_unit`, `fire_hydrant`, `binder_notebook`). Take single nodes: the names, sizes and centres are under `parts` in `models.json`; `loadProp(id, { parts: 'name', base: true })` returns one piece with its origin under its base.
- Orientation: screens, drawer fronts and cabinet openings look toward +Z. A sitter at `metal_office_desk` is on its +Z side looking toward -Z. `SchoolDesk_01` is the other way round: its book box opens toward -Z, so the pupil sits on the -Z side facing +Z, and `SchoolChair_01` (which faces +Z) goes there unrotated. `desk_lamp_arm_01` shines toward -Z. `clipboard` has its clip at the -Z end.
- Origins: floor props sit on y = 0. `hanging_industrial_lamp`, `caged_hanging_light`, `ceiling_fan`, `mounted_fluorescent_lights` and `pull_chain_light_socket` hang below y = 0 (origin at the ceiling). `industrial_wall_lamp`, `street_lamp_02`, `wall_clock`, `fire_alarm` and `cassette_player` have their back at z = 0. Wall and hand props (`security_camera_01`, `power_box_01`, `exterior_aircon_unit`, `security_light`, `Megaphone_01`, `vintage_lighter`) are centred on a mounting point: use `origin`, `bbox_min` and `bbox_max` from the manifest, or `base: true`.
- Lamps: `emitters` in the manifest gives the centre, extent and facing of each light-emitting surface, for placing real lights. Exported emissive strengths are uneven: `industrial_wall_lamp` 100, `industrial_pipe_lamp` 82, `hanging_industrial_lamp` 25, `lightbulb_01` 10, and 1 for `caged_hanging_light`, `mounted_fluorescent_lights`, `industrial_caged_sconce`, `ceiling_fan` and `desk_lamp_arm_01`. Set `material.emissiveIntensity` per shot. The street lamps and `security_light` have a bulb material (`<id>_bulb`) with no emission: give it an emissive colour.
- Cut-outs (`modular_chainlink_fence` wire, `exterior_aircon_unit` grilles, the extinguisher tag) use alpha test, which thins out with distance. For the film's accumulated frames call `useAlphaHash(object)`: hashed alpha keeps the true coverage at any distance and still writes depth (needs 16 or more sub-frames).
- Glass is plain alpha blending (no transmission pass, no depth write). `useAlphaHash(object, { glass: true })` makes glass write depth as well, for depth of field, but leaves a fine stipple that is still visible in close-up at 48 sub-frames: use it for distant lamps only.
- Scale is metres as authored. `classic_laptop` is about twice life size; `SchoolDesk_01` and `SchoolChair_01` are about 15 per cent large (desk top 0.88 m, seat 0.50 m); the others match real dimensions.
- Readable text to keep out of close-ups unless wanted: Korean on `korean_public_payphone_01` and `korean_fire_extinguisher_01`, a brand on `cigarette_pack` and `Television_01`, German key legends on `classic_laptop`, cyrillic on `vintage_spacecraft_instrument`, FIRE ALARM on `fire_alarm`, graffiti on the second `rollershutter_door` node.
- Heaviest files: `modular_electricity_poles` 200,610, `modular_pipes` 94,856, `modular_chainlink_fence` 89,232, `fire_hydrant` 86,316, `book_encyclopedia_set_01` 67,306, `concrete_road_barrier` 60,928 triangles. Use single nodes of the kits and instance them.
- Small props are at 1k textures. For an extreme close-up of one of them, change its resolution in `_tools/selection.json` to 2k or 4k and re-run the fetch; the folder layout stays the same.

## Not on Poly Haven (build these or find another source)

- Typewriter, desk telephone, standalone keyboard (use the `classic_laptop` base), computer-style CRT monitor (use `television_02`).
- Mug or cup, ashtray, metal bucket (nearest: `modified_thermos`, `cigarette_pack`, `metal_trash_can`).
- Lockers, tall steel filing cabinet, manila folders, tall paper stacks, office swivel chair.
- Horn loudspeaker for the public address (nearest: `Megaphone_01`), plain steel or interior door, pneumatic tubes.
- Traffic cone, bollard.
- The androids, the telescreen and the hall architecture are not props and are not here.

## Downloaded, reviewed and dropped

- `steel_frame_shelves_01`: file is 10 times too large (11 x 21 x 5 m as loaded) and looks like new flat-pack furniture
- `drawer_cabinet`: contemporary pine and black-steel unit, wrong period
- `wooden_table_02`: 196 triangles, a textured box: the kind of prop the brief rules out
- `painted_wooden_chair_01`: 724 triangles, white farmhouse chair, off palette
- `metal_stool_01`: pub bar stool with brass rings, wrong setting
- `flood_lights`: modern yellow LED site lights on tripods
- `modular_fire_escape`: tenement fire escape, does not belong on a brutalist block
- `filmstrip_projector_8mm`: good model, no use in the story
- `retro_multimeter`: good model, no use in the story
- `Barrel_01`: red drum with an explosive hazard sign reads as a video-game prop; barrel_03 kept
- `vintage_electric_kettle`: no use in the story
- `medical_box`: no use in the story
- `vintage_telephone_wall_clock`: novelty wall telephone, reads confusingly and is not a usable desk phone
- `CashRegister_01`: tried as a stand-in for a typewriter or keypad; reads as a shop till
- `plastic_thermos`: duplicate of modified_thermos, weaker
- `security_camera_02`: duplicate of security_camera_01 with a logo sticker

## Rebuilding

```
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python   # run from the project root, in this order
$PY -I assets/models/_tools/fetch_polyhaven.py assets/models/_tools/selection.json assets/models      # download glTF + bin + textures (curl, md5-checked)
$PY -I assets/models/_tools/fetch_maps.py assets/models/_tools/selection.json assets/models           # opacity maps the glTF export leaves out
$PY -I assets/models/_tools/make_three_gltf.py assets/models/_tools/patches.json assets/models        # <id>_<res>_three.gltf
$PY -I assets/models/_tools/emitters.py assets/models <lamp ids, comma separated>                     # where the lamps emit
$PY -I assets/models/_tools/build_manifest.py .                                                       # first pass: lets the viewer find the files
$PY -I assets/models/_tools/render_sheets.py . assets/models/_tools/notes.json --spp 24               # contact_01..06 + three.js measurements
$PY -I assets/models/_tools/render_sheets.py . assets/models/_tools/sheets_extra.json --start 7 --stats-tag extra --spp 32   # contact_07, contact_08
$PY -I assets/models/_tools/build_manifest.py .                                                       # assets/models.json + assets/MODELS.md
$PY -I assets/models/_tools/verify.py .                                                               # files, URIs, bounding boxes, triangle counts, no browser
node tools/render.mjs still --page assets/models/_viewer.html --q "ids=television_02,stationery_supplies:pen_fancy&mood=hall&screen=1" --t 0 --spp 16 --w 1280 --h 720 --out out/stills/props.png
node tools/render.mjs still --page assets/models/_demo_desk.html --q "view=desk" --t 0 --spp 64 --w 1920 --h 1080 --out assets/models/demo_desk.png
```

`_tools/write_notes.py` holds the hand-written notes (groups, look, use, hero list, cautions): edit it, run it, then run build_manifest.py.

`assets/models/_review/` keeps the first-pass sheets of all 86 downloads (the 16 dropped ones included), the catalogue thumbnails of the models that were considered and not downloaded, and the comparison renders behind the notes above. `assets/models/_api/` keeps the Poly Haven listings, the download and repair reports and the three.js measurements.

Viewer query: `ids=a,b@90,kit:part,...` (up to 12; `@deg` turns one model, `:part` shows one node of a kit; no ids shows the hero props), `az`, `el`, `fov`, `fit`, `mood=studio|hall`, `screen=1`, `hash=1`; `--t` turns all models 45 degrees per second.

## Added for the opening (open2), 30 Nov 2026: 18 models, 211.7 MB

Fetched with `assets/models/_tools/fetch_polyhaven.py` (selection `lab/v11/open2/assets_state/sel_models.json`), each file checked against the size and md5 of the Poly Haven API; licence CC0 1.0; source page `https://polyhaven.com/a/<id>`. Not yet repaired for three.js (opacity maps of the plant cards), measured or put into `assets/models.json`: see `lab/v11/open2/ASSETS_ADDED.md`.

| id | name | what | res | files | MB | source (CC0 1.0) |
|---|---|---|---|---:|---:|---|
| `Lantern_01` | Lantern 01 | `wire`: the hero prop of frame 0 (a hurricane lantern of bronze and glass) or the pattern for a built one | 4k | 5 | 9.8 | https://polyhaven.com/a/Lantern_01 |
| `wooden_lantern_01` | Wooden Lantern 01 | `wire`: the other lantern (worn wood), for a choice | 2k | 8 | 14.0 | https://polyhaven.com/a/wooden_lantern_01 |
| `boulder_01` | Boulder 01 | `land`: the four boulders by the lantern (lichen, weathered); 4K because the lens stands 0.6 m from them | 4k | 5 | 43.2 | https://polyhaven.com/a/boulder_01 |
| `rock_07` | Rock 07 | `land`: boulders and large stones | 4k | 5 | 20.4 | https://polyhaven.com/a/rock_07 |
| `rock_09` | Rock 09 | `land`: stones | 2k | 5 | 5.8 | https://polyhaven.com/a/rock_09 |
| `rock_moss_set_01` | Rock Moss Set 01 | `land`: mossed stones and pebbles the lens passes over | 4k | 5 | 8.2 | https://polyhaven.com/a/rock_moss_set_01 |
| `rock_moss_set_02` | Rock Moss Set 02 | `land`: the same, a second set | 4k | 5 | 9.5 | https://polyhaven.com/a/rock_moss_set_02 |
| `namaqualand_stones_01` | Namaqualand Stones 01 | `land`: loose stones, the strip between the fences | 2k | 5 | 10.7 | https://polyhaven.com/a/namaqualand_stones_01 |
| `stone_01` | Stone 01 | `land`: a single stone | 2k | 5 | 10.1 | https://polyhaven.com/a/stone_01 |
| `grass_medium_01` | Grass Medium 01 | `land`: scanned grass tufts (cards with alpha: they need the library's opacity repair, MODELS.md) for the middle distance and as a pattern for the blades | 4k | 5 | 25.1 | https://polyhaven.com/a/grass_medium_01 |
| `grass_medium_02` | Grass Medium 02 | `land`: a second tuft set | 4k | 5 | 4.7 | https://polyhaven.com/a/grass_medium_02 |
| `grass_bermuda_01` | Grass Bermuda 01 | `land`: low grass, ground cover | 2k | 5 | 4.8 | https://polyhaven.com/a/grass_bermuda_01 |
| `dandelion_01` | Dandelion 01 | `land`: weeds among the grass | 2k | 5 | 6.3 | https://polyhaven.com/a/dandelion_01 |
| `nettle_plant` | Nettle Plant | `land`: nettles at the fence's foot | 2k | 5 | 6.1 | https://polyhaven.com/a/nettle_plant |
| `weed_plant_02` | Weed Plant 02 | `land`: weeds | 2k | 5 | 6.5 | https://polyhaven.com/a/weed_plant_02 |
| `moss_01` | Moss 01 | `land`: moss on stones and at the sign's foot | 4k | 5 | 11.6 | https://polyhaven.com/a/moss_01 |
| `dry_branches_medium_01` | Dry Branches Medium 01 | `land`: dead stalks and sticks | 2k | 5 | 10.8 | https://polyhaven.com/a/dry_branches_medium_01 |
| `celandine_01` | Celandine 01 | `land`: small ground flowers | 2k | 5 | 4.1 | https://polyhaven.com/a/celandine_01 |

## Added for the incident file's rooms (files3), 30 Nov 2026: 28 models, 43.5 MB

Fetched with `assets/models/_tools/fetch_polyhaven.py` (selection `lab/v11/fix/files3/tools/selection_files3.json`), 1k textures, licence CC0 1.0; source page `https://polyhaven.com/a/<id>`. Not in `assets/models.json`: `src/world/casekit.js` loads them by path (`loadProp(id, { url: '/assets/models/<id>/<id>_1k.gltf' })`, its list `FETCHED`). Triangles are counted from the glTF files. The rooms are `src/world/caserooms.js` (piece `files3`); "not used" = fetched, tried, and left out of the sets (10.6 MB in all; they may be deleted).

| id | what it is in the rooms | files | MB | triangles | source (CC0 1.0) |
|---|---|---:|---:|---:|---|
| `electric_stove` | the cooker of both kitchens | 5 | 2.0 | 13,914 | https://polyhaven.com/a/electric_stove |
| `vintage_electric_kettle` | the kettle on the first kitchen's cooker | 5 | 2.4 | 14,838 | https://polyhaven.com/a/vintage_electric_kettle |
| `painted_wooden_chair_02` | kitchen chairs (the bear's, the child's), the nursery chair | 5 | 2.4 | 1,246 | https://polyhaven.com/a/painted_wooden_chair_02 |
| `painted_wooden_cabinet` | the front room's cabinet (the clock and the frame stand on it) | 5 | 1.9 | 2,227 | https://polyhaven.com/a/painted_wooden_cabinet |
| `painted_wooden_nightstand` | the table by the armchair, the hall table, the nursery's night table | 5 | 2.2 | 470 | https://polyhaven.com/a/painted_wooden_nightstand |
| `modern_ceiling_lamp_01` | the pendant over both kitchen tables (the one left on) | 5 | 0.4 | 5,602 | https://polyhaven.com/a/modern_ceiling_lamp_01 |
| `pot_enamel_01` | the pot on the second kitchen's cooker | 5 | 1.7 | 11,416 | https://polyhaven.com/a/pot_enamel_01 |
| `rubber_duck_toy` | the duck on the nursery floor | 5 | 0.7 | 4,288 | https://polyhaven.com/a/rubber_duck_toy |
| `rubber_boots` | the small boots on the mat by the kitchen door | 8 | 2.0 | 56,128 | https://polyhaven.com/a/rubber_boots |
| `bleach_bottle` | the store cupboard: one of the two bottles | 5 | 1.3 | 4,052 | https://polyhaven.com/a/bleach_bottle |
| `all_purpose_cleaner` | the store cupboard: the other; one by the first kitchen's sink | 5 | 1.1 | 4,624 | https://polyhaven.com/a/all_purpose_cleaner |
| `drain_cleaner` | the store cupboard's rack | 5 | 1.6 | 4,338 | https://polyhaven.com/a/drain_cleaner |
| `plastic_broom` | the store cupboard's broom | 5 | 1.5 | 18,736 | https://polyhaven.com/a/plastic_broom |
| `wooden_bucket_01` | not used | 5 | 2.3 | 5,116 | https://polyhaven.com/a/wooden_bucket_01 |
| `alarm_clock_01` | not used | 5 | 1.7 | 8,985 | https://polyhaven.com/a/alarm_clock_01 |
| `round_spectacles` | the spectacles on the ward locker and on the front room's newspaper | 5 | 2.1 | 11,810 | https://polyhaven.com/a/round_spectacles |
| `vintage_crutches_01` | not used | 5 | 0.8 | 10,628 | https://polyhaven.com/a/vintage_crutches_01 |
| `GreenChair_01` | the front room's armchair | 5 | 0.6 | 4,213 | https://polyhaven.com/a/GreenChair_01 |
| `mantel_clock_01` | the clock on the front room's cabinet | 5 | 2.4 | 25,721 | https://polyhaven.com/a/mantel_clock_01 |
| `throw_pillows_01` | the cushion on the teenager's bed | 5 | 1.2 | 6,362 | https://polyhaven.com/a/throw_pillows_01 |
| `boombox` | the teenager's room | 7 | 3.1 | 10,168 | https://polyhaven.com/a/boombox |
| `gamepad` | the teenager's room | 5 | 1.3 | 9,546 | https://polyhaven.com/a/gamepad |
| `Ukulele_01` | the teenager's room | 5 | 0.8 | 8,912 | https://polyhaven.com/a/Ukulele_01 |
| `potted_plant_02` | not used | 8 | 2.6 | 69,806 | https://polyhaven.com/a/potted_plant_02 |
| `postcard_set_01` | the postcards on the teenager's wall (the model's own photographs of places) | 5 | 0.5 | 2,720 | https://polyhaven.com/a/postcard_set_01 |
| `standing_picture_frame_02` | the frame on the front room's cabinet and on the hall table. Its glass renders opaque as exported (no opacity map) and its own picture is a beach with far figures: `caserooms.js framed()` gives it clear glass and a seaside drawn in code, nobody in it | 7 | 0.6 | 2,986 | https://polyhaven.com/a/standing_picture_frame_02 |
| `side_table_01` | not used | 5 | 0.5 | 2,756 | https://polyhaven.com/a/side_table_01 |
| `wheelchair_01` | not used | 5 | 1.7 | 40,252 | https://polyhaven.com/a/wheelchair_01 |

(`assets/models/_tools/fetch_polyhaven.py` writes `assets/models/_api/fetch_report.json` anew on every run: it holds the last fetch, whoever made it.)
