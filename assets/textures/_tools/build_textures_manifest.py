"""Build assets/textures.json and assets/TEXTURES.md from the download log, the Poly Haven listing and measured stats.
usage: build_textures_manifest.py <scratch> <project_root> <iso_timestamp>
"""
import json, os, sys
S, ROOT, STAMP = sys.argv[1], sys.argv[2], sys.argv[3]
api = json.load(open(os.path.join(S, 'api', 'textures.json')))
log = json.load(open(os.path.join(S, 'dl_textures_log.json')))
stats = json.load(open(os.path.join(S, 'tex_stats.json')))
extra_path = os.path.join(S, 'extra_textures.json')   # locally generated sets (e.g. procedural paper), optional
extra = json.load(open(extra_path)) if os.path.exists(extra_path) else []

# id -> (slot, requested?, group, one-line use, hints)
C = {
 'concrete_wall_008': ('concrete_wall_clean', True, 'Concrete walls',
   'Main hall walls and columns: clean cast-in-place concrete with a panel-joint grid and tie-bolt holes; the calmest wall set, with no visible repeat on a 16 x 9 m wall.',
   {'metalness': 0}),
 'concrete_layers': ('concrete_wall_stained', True, 'Concrete walls',
   'Damp, stained concrete: dark pour layers with pale drip runs and water marks. Upper walls, beams, stair cores, anything under a leak.',
   {'metalness': 0, 'note': 'Strong horizontal banding every 1.55 m: on big walls scale the tile x2 or break it up with concrete_wall_008.'}),
 'concrete_layers_02': ('concrete_wall_formwork', True, 'Concrete walls',
   'Board-formed concrete with horizontal plank lines and knot ghosts: the brutalist signature surface for columns, balcony fronts and the telescreen surround.',
   {'metalness': 0}),
 'concrete': ('concrete_wall_fluted', False, 'Concrete walls',
   'Vertical precast panels with batten ribs and bug-holes on a 4 m tile: pilasters, facade, very large walls where a long repeat matters.',
   {'metalness': 0, 'roughness_scale': 1.5, 'note': 'Old asset: roughness map is low (mean 0.51) and the normal map is soft; raise roughness x1.5 and normalScale to 1.5-2.'}),
 'concrete_wall_006': ('concrete_wall_dark_damp', False, 'Concrete walls',
   'Darkest wall (albedo 0.09): mottled brown-grey with rust blotches and deep pitting. Plinths, basement corridor, the wall behind the last desk rows.',
   {'metalness': 0}),
 'concrete_floor_worn_001': ('concrete_floor_smooth', True, 'Floors and ground',
   'Hall floor: worn-smooth blue-grey slab with fine scratches. Roughness mean 0.54 gives a soft sheen that carries CRT and lamp reflections; 3 m tile.',
   {'metalness': 0, 'note': 'For a polished/waxed look multiply roughness by 0.5-0.7.'}),
 'hangar_concrete_floor': ('concrete_floor_rough', True, 'Floors and ground',
   'Rough, near-black floor (albedo 0.03): pitted and scuffed. Aisles, service areas, under the desks, loading dock.',
   {'metalness': 0}),
 'asphalt_02': ('exterior_asphalt', True, 'Floors and ground',
   'Exterior ground: cracked asphalt with coarse aggregate on a 3 m tile. Darken and gloss it for the wet night look.',
   {'metalness': 0, 'color_scale': 0.45, 'roughness_scale': 0.45, 'note': 'Dry albedo is mid-grey (0.10). Wet look: material.color 0.45, roughness x0.45 (or lerp to 0.08 inside a puddle mask); keep normalScale 1.'}),
 'green_metal_rust': ('painted_metal_green', True, 'Metal',
   'Institutional green paint on steel with chips, blisters and rust runs: desk frames, lockers, filing cabinets, dado panels, doors. 1 m tile.',
   {'metalness': 0, 'note': 'Painted metal is a dielectric: metalness 0. Old asset with a soft normal map; normalScale 1.5 helps.'}),
 'rusty_metal_sheet': ('painted_metal_grey', True, 'Metal',
   'Grey-blue paint worn through to orange rust: cable trays, duct panels, shutters, the backs of signs. 2 m tile.',
   {'metalness': 0}),
 'blue_metal_plate': ('painted_metal_blue', False, 'Metal',
   'Steel-blue painted plate with scuffs, chips and seam lines, semi-gloss (roughness 0.28): terminal housings, desk pedestals, telescreen frame. The palette key colour.',
   {'metalness': 0}),
 'corrugated_iron': ('steel_galvanized', True, 'Metal',
   'Galvanised steel with zinc spangle and fine corrugation: ducts, vent covers, lamp reflectors, roofing. Real metalness map (mean 0.99).',
   {'metalness': 1, 'use_metalness_map': True, 'note': 'Corrugation lives in the normal map (mean tilt 21.8 deg). Leave normalMap off for a flat galvanised sheet. Needs an environment map to read as metal.'}),
 'metal_plate_02': ('steel_bare_plate', False, 'Metal',
   'Bare worn steel plates with scraped paint and a real metalness map (mean 0.91): floor plates, kick-plates, machine panels, lift doors.',
   {'metalness': 1, 'use_metalness_map': True}),
 'rusty_metal_04': ('metal_rusty', True, 'Metal',
   'Heavy rust breaking through flaking grey paint; metalness map is mixed (mean 0.21): pipes, exterior doors, neglected fixtures.',
   {'metalness': 1, 'use_metalness_map': True}),
 'wood_table_worn': ('wood_desk_worn', True, 'Wood',
   'Hero desk top: worn, stained, scratched brown wood. A 0.55 m tile gives 0.27 mm per texel, enough for the pen-on-paper close-ups.',
   {'metalness': 0}),
 'lacquered_cherry_wood': ('wood_desk_dark', True, 'Wood',
   'Dark lacquered desk top (albedo 0.015, roughness 0.25): glossy, with plank seams, knots and fine scratches; reflects the desk lamp and the CRT.',
   {'metalness': 0, 'note': 'Consider MeshPhysicalMaterial clearcoat 0.6, clearcoatRoughness 0.15 over roughness 0.5 for a deeper lacquer.'}),
 'flamed_black_veneer': ('laminate_dark', False, 'Wood',
   'Charcoal veneer that reads as dark laminate: a cool-toned alternative desk top, wall panelling, cabinet sides.',
   {'metalness': 0}),
 'plastered_wall_03': ('plaster_wall', True, 'Plaster',
   'Dingy brown-grey plaster with scuffs and hairline crazing on a 4 m tile: corridors, office partitions, ceiling soffits.',
   {'metalness': 0}),
 'painted_plaster_wall': ('plaster_painted_pale', False, 'Plaster',
   'Pale painted plaster (albedo 0.37) with faint streaks: tint with material.color for two-tone institutional walls (green dado, cream above).',
   {'metalness': 0}),
 'rubber_tiles': ('floor_tile_rubber', True, 'Floors and ground',
   'Near-black rubber floor tiles (albedo 0.015) with shallow seams, about 0.5 m per tile: the dark floor between desk rows, lift lobby, control room.',
   {'metalness': 0}),
 'hessian_230': ('fabric_coarse', True, 'Fabric, leather, paper',
   'Coarse jute hessian with an open weave: banners, sacking, pin-board backing. 0.27 m tile; an alpha mask of the weave holes is included.',
   {'metalness': 0, 'note': 'Do NOT feed the arm blue channel to metalnessMap here (it is not zero: mean 0.25); set metalness 0. For a coloured banner use nor_gl + arm with a flat material.color, or tint diff; add sheen 0.3-0.6 on MeshPhysicalMaterial. mask = alphaMap (alphaTest 0.5).'}),
 'brown_leather': ('leather_seat', True, 'Fabric, leather, paper',
   'Matte dark-brown upholstery leather with fine grain and soft wrinkles: chair seats and backs, desk blotters, door padding. 0.4 m tile.',
   {'metalness': 0}),
 'linoleum_brown': ('paper_cardboard', True, 'Fabric, leather, paper',
   'Stand-in for cardboard: a tan fibrous surface that reads as kraft board or a manila folder when one tile is mapped to 0.25 m. At its real 2 m scale it is a period brown linoleum floor.',
   {'metalness': 0, 'tile_m_as_cardboard': 0.25, 'note': 'Poly Haven has no plain paper or cardboard texture; this and plastered_wall are the nearest matches. Both are shown at desk scale in _preview/desk_macro.png (folder = linoleum_brown, sheets = plastered_wall, one tile mapped to 0.25 m).'}),
 'plastered_wall': ('paper_plain_substitute', False, 'Fabric, leather, paper',
   'Stand-in for writing paper: pale (albedo 0.40), matte, with a fine fibre-like crackle. Map one tile to 0.25 m and tint slightly warm for forms and memo sheets. At real scale it is a pale plaster wall.',
   {'metalness': 0, 'tile_m_as_paper': 0.25, 'normal_scale': 0.3, 'note': 'As paper: one tile = 0.25 m, normalScale 0.3, material.color about #fff3dc; draw print and ink into a canvas over the diff map (see _preview/desk_macro.png).'}),
 'book_pattern': ('book_cloth', False, 'Fabric, leather, paper',
   'Cloth book binding in olive (diff) and oxblood (diff_col2), plus a strip of stacked page edges (page, 2048x1484): ledgers, policy and history binders, file spines.',
   {'metalness': 0, 'note': 'diff_col2 is red, which the film palette excludes: use diff (olive) or desaturate. page is a photo of stacked book edges, not a tileable sheet.'}),
}
TILING = {
 'concrete_wall_008': 'No visible repeat on a 16 x 9 m wall.',
 'concrete_layers': 'Bands repeat every 1.55 m: obvious on a 16 x 9 m wall when simply repeated; fine once the wall is panelled.',
 'concrete_layers_02': 'Light and dark band pairs and the knot blotches repeat every 2 m: obvious on a 16 x 9 m wall when simply repeated; fine once panelled.',
 'concrete': 'The stain pattern repeats every 4 m but reads as panel modules.',
 'concrete_wall_006': 'Dark vertical bands repeat every 2 m: a visible grid on a 16 x 9 m wall when simply repeated; fine once panelled.',
 'plastered_wall_03': 'Cloudy blotches repeat every 4 m: a faint quilt on a 16 x 9 m wall when simply repeated; fine once panelled.',
 'concrete_floor_worn_001': 'No visible repeat down a 4 x 60 m lane seen from 2.6 m.',
 'hangar_concrete_floor': 'No visible repeat down a 4 x 60 m lane seen from 2.6 m.',
 'rubber_tiles': 'The tile joints hide the 2 m repeat.',
 'asphalt_02': 'The long crack runs along V and lines up with itself every 3 m, so down a lane it reads as one continuous seam: rotate the UVs 90 degrees or shift alternate strips.',
}
ORDER = list(C.keys())
GROUPS = ['Concrete walls', 'Floors and ground', 'Metal', 'Wood', 'Plaster', 'Fabric, leather, paper']
MAPDOC = {
 'diff': 'base colour, sRGB', 'diff_col2': 'second colourway of the base colour, sRGB', 'page': 'page-edge photo, sRGB',
 'nor_gl': 'tangent-space normal, OpenGL (Y+), linear', 'rough': 'roughness, linear', 'ao': 'ambient occlusion, linear',
 'disp': 'height / displacement, 8-bit, mid-grey = 0, linear', 'arm': 'packed AO (R), roughness (G), metalness (B), linear',
 'metal': 'metalness, linear', 'mask': 'opacity mask (white = solid), linear',
}
bylog = {}
for j in log:
    bylog.setdefault(j['id'], []).append(j)

textures = []
for i in ORDER:
    a = api[i]
    slot, req, group, use, hints = C[i]
    st = stats[i]
    maps, urls, src_files, md5s, nbytes, px = {}, {}, {}, {}, {}, {}
    order = ['diff', 'diff_col2', 'page', 'nor_gl', 'rough', 'ao', 'disp', 'arm', 'metal', 'mask']
    for j in sorted(bylog[i], key=lambda j: order.index(j['map'])):
        m = j['map']
        assert j['ok'] and os.path.exists(os.path.join(ROOT, j['path'])), j
        maps[m] = j['path']
        urls[m] = '/' + j['path']
        src_files[m] = j['url']
        md5s[m] = j['md5']
        nbytes[m] = j['size']
        px[m] = [st[m]['width'], st[m]['height']]
    size_m = [round(a['dimensions'][0] / 1000, 3), round(a['dimensions'][1] / 1000, 3)]
    d, arm, nor = st.get('diff', {}), st.get('arm', {}), st.get('nor_gl', {})
    t = {
        'id': i,
        'name': a['name'],
        'slot': slot,
        'requested': req,
        'group': group,
        'use': use,
        'size_m': size_m,
        'pixels': px['diff'],
        'texel_mm': round(size_m[0] * 1000 / px['diff'][0], 3),
        'maps': maps,
        'urls': urls,
        'source': 'https://polyhaven.com/a/' + i,
        'source_files': src_files,
        'licence': 'CC0 1.0',
        'authors': list(a.get('authors', {}).keys()),
        'category': a.get('category'),
        'tags': a.get('tags', []),
        'measured': {
            'albedo_srgb': d.get('mean_srgb_hex'),
            'albedo_linear': d.get('mean_linear'),
            'albedo_luminance': d.get('luminance'),
            'neutral_tint': [round(min(d['mean_linear']) / c, 3) for c in d['mean_linear']] if d.get('mean_linear') else None,
            'roughness_mean': arm.get('rough_mean'),
            'roughness_p05_p95': arm.get('rough_p05_p95'),
            'ao_mean': arm.get('ao_mean'),
            'metalness_mean': arm.get('metal_mean'),
            'normal_mean_tilt_deg': nor.get('mean_tilt_deg'),
        },
        'three': hints,
        'tiling': TILING.get(i),
        'pixels_by_map': {m: v for m, v in px.items() if v != px['diff']},
        'bytes': sum(nbytes.values()),
        'md5': md5s,
    }
    if not t['pixels_by_map']:
        del t['pixels_by_map']
    if not t['tiling']:
        del t['tiling']
    textures.append(t)

for e in extra:
    textures.append(e)

manifest = {
    'about': 'PBR texture library for the Halden film: brutalist ministry hall, steel blue and amber on black. All Poly Haven sets are CC0.',
    'generated': STAMP,
    'source': 'https://polyhaven.com (api.polyhaven.com, files from dl.polyhaven.org)',
    'licence': 'CC0 1.0 Universal, https://creativecommons.org/publicdomain/zero/1.0/ (no attribution required)',
    'resolution': '2k', 'format': 'jpg, 8-bit',
    'count': len(textures),
    'total_bytes': sum(t['bytes'] for t in textures),
    'paths': 'maps = file paths relative to the project root; urls = the same files as absolute URLs for pages served from the project root',
    'units': 'size_m = real-world size of one tile in metres [u, v]; texel_mm = size of one texel at 2k',
    'map_keys': MAPDOC,
    'three_usage': {
        'colorSpace': 'diff, diff_col2, page: THREE.SRGBColorSpace. Every other map: THREE.NoColorSpace (leave the default).',
        'wiring': 'map = diff; normalMap = nor_gl (default TangentSpaceNormalMap, no Y flip needed); aoMap = roughnessMap = arm; metalnessMap = arm only where three.use_metalness_map is true; material.roughness = 1; material.metalness = three.metalness.',
        'tiling': 'wrapS = wrapT = THREE.RepeatWrapping; with UVs in metres set texture.repeat to (1 / size_m[0], 1 / size_m[1]); set anisotropy to renderer.capabilities.getMaxAnisotropy().',
        'hints': 'three.color_scale / roughness_scale / normal_scale are starting points for the look named in three.note, not measured facts.',
        'neutral_tint': 'measured.neutral_tint is the material.color (linear rgb) that brings the mean base colour to neutral grey, e.g. to cool the warm cast of concrete_wall_008: material.color.setRGB(...neutral_tint).',
    },
    'slots': {t['slot']: t['id'] for t in textures},
    'requested_slots': [t['slot'] for t in textures if t.get('requested')],
    'textures': textures,
}
json.dump(manifest, open(os.path.join(ROOT, 'assets', 'textures.json'), 'w'), indent=1)

# ---------------- TEXTURES.md ----------------
L = []
L.append('# Texture library (CC0, Poly Haven)')
L.append('')
n_req = sum(1 for t in textures if t.get('requested'))
L.append('%d PBR sets at 2k JPG, %.0f MB on disk: %d fill the requested slots, %d are extras that the hall will want. Every file was checked against the md5 that the Poly Haven API publishes.' % (
    len(textures), manifest['total_bytes'] / 1e6, n_req, len(textures) - n_req))
L.append('')
L.append('- Manifest: `assets/textures.json` (id, name, slot, `maps` file paths, `urls` for pages, `size_m` in metres, measured albedo / roughness / metalness, three.js hints, source URL, licence, md5).')
L.append('- Files: `assets/textures/<id>/<id>_<map>_2k.jpg` with `<map>` one of `diff` (base colour, sRGB), `nor_gl` (normal, OpenGL), `rough`, `ao`, `disp` (height, 8-bit), `arm` (AO in R, roughness in G, metalness in B); `metal` and `mask` where the asset has them.')
L.append('- Contact sheet: `assets/contact_textures.png` (diffuse maps as downloaded). Lit check in three.js r170 through `tools/render.mjs`: `assets/textures/_preview/materials_1.png` to `materials_3.png` (0.8 m blocks at real texel scale) and `desk.png`, `desk_macro.png`; the page is `assets/textures/_preview/index.html`.')
L.append('- Licence: CC0 1.0, no attribution needed. Source page of each set: `https://polyhaven.com/a/<id>`.')
L.append('- To add a set or rebuild this file, the manifest and the contact sheet: `assets/textures/_tools/README.md`.')
L.append('- The numbers in the tables are measured from the downloaded files: albedo = mean linear luminance of `diff` (0 black, 1 white), rough and metal = mean of the `arm` green and blue channels.')
L.append('')
L.append('## Use in three.js r170')
L.append('')
L.append('```js')
L.append("// tex = manifest.textures.find(t => t.id === 'concrete_wall_008')   (or manifest.slots.concrete_wall_clean -> id)")
L.append('const L = new THREE.TextureLoader();')
L.append('const load = (url, srgb) => { const t = L.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping;')
L.append('  t.repeat.set(1 / tex.size_m[0], 1 / tex.size_m[1]);            // UVs in metres')
L.append('  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };')
L.append('const arm = load(tex.urls.arm);')
L.append('const mat = new THREE.MeshStandardMaterial({ map: load(tex.urls.diff, true), normalMap: load(tex.urls.nor_gl),')
L.append('  aoMap: arm, roughnessMap: arm, roughness: 1, metalness: tex.three.metalness,')
L.append('  metalnessMap: tex.three.use_metalness_map ? arm : null });')
L.append('```')
L.append('')
L.append('- Only three sets are real metals (`corrugated_iron`, `metal_plate_02`, `rusty_metal_04`); the painted metals are dielectric (metalness 0). `hessian_230` has a non-zero blue channel in `arm` that is not metalness: keep metalness 0 there.')
L.append('- `disp` is 8-bit: fine for parallax or a bump-level displacement, too coarse for close-up geometry displacement (16-bit PNG/EXR exist on Poly Haven under the same ids).')
L.append('- Colour can only be multiplied down in a material, so the pale sets (`painted_plaster_wall`, `plastered_wall`, `corrugated_iron`) are the ones to tint.')
L.append('- Several concretes have a warm cast (`concrete_wall_008` averages `#8d8670`). `measured.neutral_tint` in the manifest is the linear `material.color` that makes the mean neutral grey; multiply further towards steel blue from there.')
L.append('')
for g in GROUPS + sorted(set(t['group'] for t in textures) - set(GROUPS)):
    rows = [t for t in textures if t['group'] == g]
    if not rows:
        continue
    L.append('## %s (%d)' % (g, len(rows)))
    L.append('')
    L.append('| id | slot | tile (m) | mm/texel | albedo | rough | metal | good for |')
    L.append('|---|---|---:|---:|---|---:|---:|---|')
    for t in rows:
        m = t['measured']
        slot = t['slot'] + ('' if t.get('requested') else ' (extra)')
        L.append('| `%s` | %s | %s | %.2f | %s %.3f | %s | %s | %s |' % (
            t['id'], slot, ('%g x %g' % tuple(t['size_m'])) if t['size_m'][0] != t['size_m'][1] else '%g' % t['size_m'][0], t['texel_mm'],
            m['albedo_srgb'], m['albedo_luminance'], ('%.2f' % m['roughness_mean']) if m.get('roughness_mean') is not None else '-',
            ('%.2f' % m['metalness_mean']) if m.get('metalness_mean') is not None else '-', t['use']))
    L.append('')
    notes = [(t['id'], t['three'].get('note')) for t in rows if t['three'].get('note')]
    if notes:
        for i, n in notes:
            L.append('- `%s`: %s' % (i, n))
        L.append('')
L.append('## Tiling at hall scale')
L.append('')
L.append('Checked in three.js on 16 x 9 m walls seen front-on and on 4 x 60 m floor lanes seen from 2.6 m (`assets/textures/_preview/tiling_walls.png`, `tiling_walls_panelled.png`, `tiling_floors.png`).')
L.append('')
L.append('| id | when the texture is simply repeated |')
L.append('|---|---|')
for t in textures:
    if t.get('tiling'):
        L.append('| `%s` | %s |' % (t['id'], t['tiling']))
L.append('')
L.append('The fix that worked without any shader work: build a wall from cast panels (2.0 x 1.5 m with a 15 mm joint in the test) and give every panel a random crop of the tile, a random UV offset plus a random mirror. Per panel corner at (x, y) metres from the panel origin: `u = ou + s * x / size_m[0]`, `v = ov + y / size_m[1]`, with `ou`, `ov` uniform in [0, 1) and `s` = +1 or -1 from a seeded PRNG. In the panelled render none of the six walls shows a long-range pattern (`concrete_layers` keeps its bands inside each panel, but they no longer line up across the wall); a panel grid is right for this architecture anyway.')
L.append('')
L.append('## Requested slots and what fills them')
L.append('')
L.append('| requested | id |')
L.append('|---|---|')
REQ = [('3 concrete walls: clean / stained-damp / formwork lines', ['concrete_wall_008', 'concrete_layers', 'concrete_layers_02']),
       ('2 concrete floors: worn smooth / rough', ['concrete_floor_worn_001', 'hangar_concrete_floor']),
       ('1 dark asphalt or wet-looking exterior ground', ['asphalt_02']),
       ('2 painted metal, institutional grey-green, chipped', ['green_metal_rust', 'rusty_metal_sheet']),
       ('1 galvanised or brushed steel', ['corrugated_iron']),
       ('1 rusty metal', ['rusty_metal_04']),
       ('2 dark wood or laminate for desk tops', ['wood_table_worn', 'lacquered_cherry_wood']),
       ('1 plaster wall', ['plastered_wall_03']),
       ('1 vinyl or rubber floor tile', ['rubber_tiles']),
       ('1 coarse fabric (banners)', ['hessian_230']),
       ('1 leather or vinyl (chair seats)', ['brown_leather']),
       ('1 plain paper or cardboard', ['linoleum_brown'])]
for label, ids in REQ:
    L.append('| %s | %s |' % (label, ', '.join('`%s`' % i for i in ids)))
L.append('')
L.append('Gaps and substitutions:')
L.append('')
L.append('- Paper / cardboard: Poly Haven has one asset in its Paper & Card category and it is peeling wallpaper. `linoleum_brown` (reads as kraft board at small scale) and `plastered_wall` (reads as pale fibrous paper at small scale) stand in.' + (' `paper_procedural` is a locally generated sheet made for the writing close-up.' if any(t['id'].startswith('paper_') for t in textures) else ''))
L.append('- Galvanised steel: Poly Haven has no flat galvanised or brushed sheet. `corrugated_iron` is galvanised with a fine corrugation in its normal map; without the normal map it is a flat galvanised sheet with the right spangle, roughness and metalness.')
L.append('- Asphalt: `asphalt_02` is mid-grey when dry; the wet night look is a material setting (see its note), not a different texture.')
L.append('')
open(os.path.join(ROOT, 'assets', 'TEXTURES.md'), 'w').write('\n'.join(L))
print('wrote textures.json (%d sets, %.1f MB) and TEXTURES.md' % (len(textures), manifest['total_bytes'] / 1e6))
