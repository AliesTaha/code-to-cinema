"""Build assets/hdri/hdri.json and assets/hdri/HDRI.md from the measured stats.  usage: build_hdri_manifest.py <scratch> <project_root> <iso_timestamp>"""
import json, os, sys
S, ROOT, STAMP = sys.argv[1], sys.argv[2], sys.argv[3]
st = json.load(open(os.path.join(S, 'hdri_stats.json')))
api = json.load(open(os.path.join(S, 'api', 'hdris.json')))
NOTE = {
 'kloppenheim_02': 'Clear moonlit night over a flat field. One hard, cool key (the moon, 17 deg above the horizon) and a steel-blue sky with stars; faint town lights on the horizon. Exterior establishing shots of the ministry; cold skylight or window fill for the hall.',
 'zwinger_night': 'Overcast night sky lit amber by a ring of sodium lamps round a wet square. Amber ambient with many small, very hot lamp sources that give tight speculars. The forecourt at night, anything under street lighting; pairs with asphalt_02 set wet. The panorama shows baroque palace facades all round the square: keep it for light and reflections, or blur it heavily if it is ever the visible background.',
 'empty_warehouse_01': 'Large dim hall: rows of cool fluorescent battens on a dark vaulted ceiling over a pale concrete floor. The closest match to the hall itself: as scene.environment it puts rows of strip lights into CRT glass, android shells and lacquered desks.',
 'aarfontein_dusk': 'Flat overcast dusk over open scrubland. Almost no directionality (peak luminance 7; the brightest 5 deg cone holds 2 % of the energy): a soft, slightly cool fill. Exteriors under cloud, or a neutral ambient base under the practical lights.',
 'cobblestone_street_night': 'Narrow street under warm lamps with a black sky. Strong warm-against-dark contrast; the close facades show up in reflections, so keep it for alley or loading-bay shots or blur the background.',
 'beach_parking': 'Blue-hour fog over an asphalt car park. Soft steel-blue ambient with a faint warm break on the horizon: the cold base of the palette for exteriors before the lamps come on.',
}
out = []
for s in st:
    a = api[s['id']]
    e = dict(s)
    e['name'] = a['name']
    e['note'] = NOTE[s['id']]
    e['authors'] = list(a.get('authors', {}).keys())
    e['tags'] = a.get('tags', [])
    e['categories'] = a.get('categories', [])
    e['whitebalance_K_catalogue'] = a.get('whitebalance')
    e['evs_cap'] = a.get('evs_cap')
    e['intensity_for_0p01_fill_on_20pct_grey'] = round(0.01 / (0.2 * s['mean_luminance']), 3)
    out.append(e)
man = {
    'about': 'HDRI candidates for the Halden film, 2k Radiance .hdr equirectangular, CC0 from Poly Haven. Numbers are measured from the downloaded files.',
    'generated': STAMP,
    'source': 'https://polyhaven.com (api.polyhaven.com, files from dl.polyhaven.org)',
    'licence': 'CC0 1.0 Universal',
    'conventions': {
        'mapping': 'three.js equirect: u = atan2(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5. key_dir_three is the unit vector towards the brightest source with no environment rotation applied.',
        'luminance': 'linear scene-referred values as stored in the file (Poly Haven files are not absolute photometric units); luminance = 0.2126 R + 0.7152 G + 0.0722 B, means weighted by solid angle',
        'key': 'peak of the luminance map blurred over about 2 deg; key_energy_share = share of the total energy inside a 5 deg cone around it',
        'intensity_for_0p01_fill_on_20pct_grey': 'environmentIntensity at which a 20 % grey diffuse surface lit only by the whole environment has radiance 0.01 (= 0.01 / (0.2 * mean_luminance)); a starting point for a night fill',
    },
    'roles': {e['role']: e['id'] for e in out},
    'hdris': out,
}
json.dump(man, open(os.path.join(ROOT, 'assets', 'hdri', 'hdri.json'), 'w'), indent=1)
L = ['# HDRI candidates (CC0, Poly Haven)', '',
     '%d equirectangular panoramas at 2k (2048 x 1024, Radiance `.hdr`, %.0f MB): the four requested moods and two alternates. Each file matched the md5 that the Poly Haven API publishes and was decoded and measured.' % (len(out), sum(e['bytes'] for e in out) / 1e6),
     '',
     '- Manifest: `assets/hdri/hdri.json` (file, url, role, measured luminance and colour, direction of the brightest source, source URL, licence).',
     '- Contact sheet: `assets/contact_hdri.png`. Large image: auto-exposed to mid-grey, ACES. Small images: as loaded at exposure 1, blurred to show the ambient colours, and the lower hemisphere. The pink ring marks the brightest source.',
     '- Licence: CC0 1.0. Source page: `https://polyhaven.com/a/<id>`.',
     '- Rebuild or extend: `assets/textures/_tools/README.md`.',
     '',
     '| file | mood | mean / peak luminance | sky colour (linear rgb), CCT | brightest source: azimuth, elevation, share | night-fill intensity |',
     '|---|---|---|---|---|---:|']
for e in out:
    L.append('| `%s` | %s%s | %.3f / %.0f | (%.2f, %.2f, %.2f), %s K | %.0f deg, %.0f deg, %.0f %% | %.3f |' % (
        os.path.basename(e['file']), e['label'], '' if e['requested'] else '', e['mean_luminance'], e['max_luminance'], e['sky_rgb'][0], e['sky_rgb'][1], e['sky_rgb'][2], ('> 12000' if e['sky_cct_K'] > 12000 else e['sky_cct_K']),
        e['key_azimuth_deg'], e['key_elevation_deg'], e['key_energy_share'] * 100, e['intensity_for_0p01_fill_on_20pct_grey']))
L += ['',
      'Columns: luminance is in the linear units stored in the file (not absolute photometric units), means weighted by solid angle. CCT is the McCamy estimate from the mean colour of the upper hemisphere (not meaningful above about 12000 K). Azimuth is measured from +X towards +Z, elevation above the horizon, share is the fraction of all energy inside a 5 degree cone. Night-fill intensity is the `environmentIntensity` at which a 20 % grey surface lit only by the environment has radiance 0.01 (0.01 / (0.2 x mean)); treat it as a starting point for the low-key hall, where the practical lights should do the work.',
      '',
      '## What each is for', '']
for e in out:
    L.append('- **`%s`** (%s%s). %s Brightest source direction in three.js with no rotation: (%.2f, %.2f, %.2f).' % (e['id'], e['role'], '' if e['requested'] else ', alternate', e['note'], e['key_dir_three'][0], e['key_dir_three'][1], e['key_dir_three'][2]))
L += ['',
      '## Use in three.js r170', '',
      '```js',
      "import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';",
      "const hdr = await new RGBELoader().loadAsync('/assets/hdri/empty_warehouse_01_2k.hdr');   // half-float, linear",
      'hdr.mapping = THREE.EquirectangularReflectionMapping;',
      'scene.environment = hdr;                 // image-based light and reflections; three prefilters it (PMREM) itself',
      'scene.environmentIntensity = 0.065;      // see the table: these files are far too bright for the hall at 1',
      'scene.environmentRotation.y = 1.2;       // radians; turns the light round the vertical axis',
      '// as a visible sky for an exterior shot:',
      'scene.background = hdr; scene.backgroundIntensity = 0.15; scene.backgroundBlurriness = 0.05;',
      'scene.backgroundRotation.y = scene.environmentRotation.y;',
      '```',
      '',
      '- Verified in three r170 (`assets/textures/_preview/hdri_1_kloppenheim_02.png`, `hdri_rotation_test.png`): with no rotation the moon of `kloppenheim_02` sits at `key_dir_three` (within about 2 degrees), and `scene.environmentRotation.y = scene.backgroundRotation.y = a` moves every source by +a radians about +Y, the same sense as `Object3D.rotation.y`. So a `DirectionalLight` that doubles the moon goes at `target + key_dir_three.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a) * distance`.',
      '- Lit previews of each file (chrome, matt and gloss spheres, concrete and painted-steel blocks, wet asphalt or concrete ground): `assets/textures/_preview/hdri_<n>_<id>.png`.',
      '- 2k is enough for lighting and for blurred or out-of-focus backgrounds. A sharp sky behind a wide lens needs the 4k or 8k file from the same Poly Haven id.',
      '- As visible backgrounds only the skies are neutral: `kloppenheim_02`, `aarfontein_dusk` and `beach_parking` have an open horizon (field, scrub, car park) that the set will hide; `zwinger_night`, `cobblestone_street_night` and `empty_warehouse_01` show recognisable buildings close by that will not parallax with the set, so use those three for light and reflections.',
      '',
      '## Requested moods and what fills them', '',
      '| requested | file |', '|---|---|',
      '| moonlit or night exterior | `kloppenheim_02_2k.hdr` |',
      '| night urban street with sodium lamps | `zwinger_night_2k.hdr` (a lamp-lit square under an amber overcast sky); `cobblestone_street_night_2k.hdr` is the literal street |',
      '| dim industrial interior or warehouse | `empty_warehouse_01_2k.hdr` |',
      '| overcast dusk | `aarfontein_dusk_2k.hdr`; `beach_parking_2k.hdr` is the bluer, foggier alternate |',
      '']
open(os.path.join(ROOT, 'assets', 'hdri', 'HDRI.md'), 'w').write('\n'.join(L))
print('hdri.json (%d) and HDRI.md written' % len(out))
