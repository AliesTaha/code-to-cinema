#!/usr/bin/env python3
"""p1930_end_out.py: lab/v11/end, final: the shaft and the fall copied again (README "State of live src"), scene 16 "out" wired in (its seven hunks, README "Wiring"),
and the fall's memories of the corridor taken from the corridor scene now that it is in the film. Before-copies: versions/v11_before/*_1930_before_out.js."""
import shutil
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
def after(path, startswith, new_lines):
    L = open(path).read().split('\n'); idx = [i for i, l in enumerate(L) if l.startswith(startswith)]; assert len(idx) == 1, f'{path}: {len(idx)} lines start with {startswith[:70]!r}'
    L[idx[0] + 1:idx[0] + 1] = new_lines; open(path, 'w').write('\n'.join(L)); print('ok', path, 'after line', idx[0] + 1)
for a, b in (('world/shaft.js', 'world/shaft.js'), ('film/endscene.js', 'film/endscene.js'), ('world/out.js', 'world/out.js'), ('film/outscene.js', 'film/outscene.js')): shutil.copy2('lab/v11/end/src/' + a, 'src/' + b)
S, Sh, Fj = 'src/film/story.js', 'src/film/shots.js', 'src/film/film.js'
after(S, "  fall:    { a: 1400, b: 1400 + 372 / 24, at: F24(T.exit), place: 'shaft' },", [
    "  // v11 end: OUT (scene 16): the three that are deployed walk out into the day (src/world/out.js, src/film/outscene.js: 6 s, two shots; shots.js OUT_CUT)",
    "  out:     { a: 1420, b: 1420 + 144 / 24, at: F24(T.exit), place: 'out' },"])
after(S, "  ...fallCut(),", ["  // v11 end: 16 out", "  [X.out.a, X.out.b],"])
sub(S, "  { name: 'corridor', at: 267, frames: 6, src: X.cell.a + 12.55 },      // STAND-IN until the corridor is in: it walks out of its cell", "  { name: 'corridor', at: 267, frames: 6, src: X.block.a + 15.2 },      // the four in single file (blockscene.js: they set off at 13.3 to 13.7 s)")
sub(S, "  { name: 'punch',    at: 310, frames: 4, src: X.easy.a + 1.6 },        // STAND-IN until the corridor is in: \"this is easy\"", "  { name: 'punch',    at: 310, frames: 4, src: X.block.a + 6.98 },      // Kimi's fist on DeepSeek's arm (BLOCK_ACT.punch 7.02 s: it lands on the memory's second frame)")
sub(S, "  { name: 'arm',      at: 324, frames: 6, src: X.glad.a + 1.6 },        // STAND-IN until the corridor is in: pleased with itself", "  { name: 'arm',      at: 324, frames: 6, src: X.block.a + 10.9 },      // its arm round GLM 5.3's shoulders; the small one looks up (BLOCK_ACT armOn 10.5, lookUp 11.25)")
after(Sh, "const endShot = (name, k0, k1, spp, extra = {}) =>", [
    "// v11 end: out: where its two set-ups start, in frames (src/film/outscene.js OUT_CUT: film.js checks that the two agree)",
    "export const OUT_CUT = { door: 0, back: 54, end: 144 };",
    "const outShot = (name, k0, k1, spp, extra = {}) => ({ name, a: X.out.a + OUT_CUT[k0] / 24, b: X.out.a + OUT_CUT[k1] / 24, spp, place: 'out', ...extra, cam: (t, A) => A.place.out(name, t) });"])
after(Sh, "  endShot('end_wide', 'wide', 'down', 64, { fadeIn: 0.8 }),", [
    "  // v11 end: OUT (src/film/outscene.js has the cameras): the door and the word over it; the smallest as it looks back",
    "  outShot('out_door', 'door', 'back', 64, { fadeIn: 0.5 }), outShot('out_back', 'back', 'end', 64, { fadeOut: 0.6 }),"])
after(Fj, "import { INNER_CUTS, SHOTS, shotAt, fadeAt, WALK, headOf, CELL_CUT, END_CUT, BLOCK_CUT", ["// v11 end:", "import { OUT_CUT } from './shots.js';"])
after(Fj, "      cam: (name, t) => { const sh = es.shots.find(x => x.name === name); return sh ? sh.cam(t) : { pos: [-294, 2.2, 7], look: [-300, 0.4, 1], focal: 20, fstop: 4 }; } }); }", [
    "  // v11 end: out, the door to daylight, and the three that are deployed (src/world/out.js, src/film/outscene.js)",
    "  const outP = await part('out', async () => { const three = { kimi: F.actors.kimi, deepseek: F.actors.deepseek, glm53: F.actors.glm53 }; if (!three.kimi || !three.deepseek || !three.glm53 || !X.out) return null;",
    "    const { createOut } = await import('../world/out.js'), E = await import('./outscene.js'), keep = engine.volumetric;",
    "    const out = await createOut(engine, { origin: K.outOrigin || [-300, 0, 300], draft: !!opts.draft }); engine.volumetric = keep; scene.add(out.group);",
    "    const os = E.bindOutScene(three, out, X.out.a); out.setActive(false);",
    "    for (const k in E.OUT_CUT) if (E.OUT_CUT[k] !== OUT_CUT[k]) console.warn('[film] out changes set-up at', JSON.stringify(E.OUT_CUT), 'but shots.js OUT_CUT says', JSON.stringify(OUT_CUT));",
    "    if (Math.abs(os.duration - (X.out.b - X.out.a)) > 1e-6) console.warn('[film] out lasts', os.duration, 's but story.js X.out gives it', X.out.b - X.out.a);",
    "    return { out, os, fine: new Set(['out_back']) }; });",
    "  if (outP) { const { out, os } = outP, roots = ['kimi', 'deepseek', 'glm53'].map(id => F.actors[id].rig.root), show = () => { for (const r of roots) r.visible = true; };",
    "    place('out', { show: on => out.setActive(on), fog: out.fog,",
    "      pose: ts => { show(); os.pose(ts); }, update: (ts, ctx) => out.update(ts, ctx),",
    "      grade: (lookP, base, t, shot) => { const L = os.look(t, shot.name); Object.assign(lookP, base, { exposure: base.exposure + (L.exposure || 0) + (K.outEv || 0) }, L.grade || {}); },",
    "      frame: t => { show(); os.pose(t); out.frame(t, { hide: roots }); },",
    "      cam: (name, t) => { const sh = os.shots.find(x => x.name === name); return sh ? sh.cam(t) : { pos: [-300, 2, 316], look: [-300, 2, 300], focal: 32, fstop: 4 }; } }); }"])
sub(Fj, "|| !!(corP && corP.fine.has(shot.name)); if (F._fineHead !== fine)", "|| !!(corP && corP.fine.has(shot.name)) || !!(outP && outP.fine.has(shot.name)); if (F._fineHead !== fine)")
print('done')
