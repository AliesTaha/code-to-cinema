#!/usr/bin/env python3
"""p2130_white_screens.py: the owner, sixth block: "I don't fuck with this computer monitor being orange. It should be a normal fucking terminal, dude: just black and white ...
The only thing that's allowed to be red is the permission denied or error messages." Every tube in the film becomes white phosphor (crt.js PHOSPHOR.white, a P4 white);
what a screen throws on its sitter, what a candidate reads in its visor and the crowd's screens follow. ?k={"phosphor":"amber"} gives the amber film back.
Before-copies: versions/v11_before/*_2130_before_white_screens.js."""
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
Fj, Lj, Cj = 'src/film/film.js', 'src/film/lighting.js', 'src/world/cell.js'
sub(Fj, "const VISOR_AMBER = new THREE.Color(1.0, 0.52, 0.15);",
        "// (v11, the owner's sixth block: the screens are black and white, only errors red. The name VISOR_AMBER is kept: it is \"the screen's own colour in a visor\", set in buildFilm.)\nconst VISOR_AMBER = new THREE.Color(1.0, 0.52, 0.15), SCREEN_WHITE = [0.86, 0.92, 1.0], SCREEN_TINT = { amber: '#ffb060', white: '#dfe9ff' };")
sub(Fj, "    const cc = crtMod.createCRTCrowd(crowdDesks.length, { phosphor: 'amber' }); scene.add(cc.group);", "    const cc = crtMod.createCRTCrowd(crowdDesks.length, { phosphor: K.phosphor ?? 'white' }); scene.add(cc.group);")
sub(Fj, "      const crt = crtMod.createCRT({ phosphor: 'amber', alarmColor: 0xff1000,", "      const crt = crtMod.createCRT({ phosphor: K.phosphor ?? 'white', alarmColor: 0xff1000,")
sub(Fj, "{ tint: '#ffb060', diffuse: 1 }); }", "{ tint: SCREEN_TINT[K.phosphor ?? 'white'] || '#dfe9ff', diffuse: 1 }); }")
sub(Fj, "{ tint: '#ffb060', diffuse: inCell ? 2 : 1 }); };", "{ tint: SCREEN_TINT[K.phosphor ?? 'white'] || '#dfe9ff', diffuse: inCell ? 2 : 1 }); };")
sub(Lj, "PHOSPHOR = [1.0, 0.45, 0.11],", "PHOSPHOR_AMBER = [1.0, 0.45, 0.11], PHOSPHOR_WHITE = [0.80, 0.90, 1.0],")
sub(Cj, "  const crt = createCRT({ phosphor: 'amber', unit: o.unit,", "  const crt = createCRT({ phosphor: o.phosphor || 'white', unit: o.unit,")
print('done')
