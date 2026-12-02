// cellfly.js (v11 r3 open2, system `fly`). THE SAME ANIMAL IN THE CELL: the fly that comes out from under the lens, lands on the candidate's helmet, walks in
// darts, cleans its forelegs and is gone when the hand comes down. It answers to the call the cell scene has always made (src/char/fly.js createFly: `set`), so
// that src/film/cellscene.js is not touched for it: src/char/fly.js hands the call on to this file (one marked insertion there).
//   createCellFly({ length }) -> { group, body, length, animal, sampling: { spp, fps, shutter }, set({ pos, quat, t, flying, walk, groom, crouch, shadow, visible }) }
//     pos: world metres: the point under its thorax on what it stands on, or its body's middle in flight.  quat: its frame (+Z its head, +Y its back, +X its left).
//     t: seconds (its wings' and its legs' clock).  shadow: { n, k, at, light, h, sun } as src/char/fly.js had it (two dark discs laid on the surface: a room's shadow
//     maps and the engine's contact shadows are far too coarse for a thing of 14 mm).
// ITS LIGHT: the shader takes no light from three's loop, so the lights are READ from the scene it hangs in, each time it is drawn (the strongest five that are
// lit and near, the parallel one, the hemispheres): the cell's shaft, its fill, its lamps. Whatever the cell scene does to them, the fly follows.
import * as THREE from 'three';
import { makeAnimal } from './animal.js';
import { standLeg, groomLeg, flightLeg, blendLeg, wingFrame, LEG } from './model.js';
import { NPL } from './shade.js';

const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const HYC = 0.235, WING_HZ = 190;      // how high it carries its body on a helmet (lower than on the wall of the Register: its legs are spread)

/** The lights of a scene as the fly's shader wants them, at a place (world metres), in the frame of `parent` (the fly's group). Found once, read every time. */
export function sceneLights(scene, cache) {
  if (!cache.list || cache.scene !== scene) { cache.scene = scene; cache.list = []; scene.traverse(o => { if (o.isLight) cache.list.push(o); }); }
  return cache.list;
}
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Color(), _inv = new THREE.Matrix4(), _n3 = new THREE.Matrix3();
const shown = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
export function lightsAtPlace(list, world, parent, up = [0, 1, 0], surf = null) {
  const pts = []; let dir = null; const sky = [0, 0, 0], gnd = [0, 0, 0]; let E = [0, 0, 0];
  parent.updateWorldMatrix(true, false); _inv.copy(parent.matrixWorld).invert(); _n3.setFromMatrix4(_inv);
  for (const l of list) { if (!(l.intensity > 0) || !shown(l)) continue; _c.copy(l.color).multiplyScalar(l.intensity);
    if (l.isAmbientLight) { for (const a of [sky, gnd]) { a[0] += _c.r; a[1] += _c.g; a[2] += _c.b; } continue; }
    if (l.isHemisphereLight) { sky[0] += _c.r; sky[1] += _c.g; sky[2] += _c.b; _c.copy(l.groundColor).multiplyScalar(l.intensity); gnd[0] += _c.r; gnd[1] += _c.g; gnd[2] += _c.b; continue; }
    l.getWorldPosition(_p);
    if (l.isDirectionalLight) { l.target.getWorldPosition(_t); _d.subVectors(_p, _t).normalize(); const lum = _c.r + _c.g + _c.b; if (!dir || lum > dir.lum) dir = { to: _d.clone().applyMatrix3(_n3).normalize().toArray(), color: [_c.r, _c.g, _c.b], lum }; continue; }
    if (!(l.isPointLight || l.isSpotLight)) continue;
    const dist = _d.set(world[0], world[1], world[2]).sub(_p).length(); if (l.distance > 0 && dist >= l.distance) continue; let k = 1;
    if (l.isSpotLight) { l.target.getWorldPosition(_t); _t.sub(_p).normalize(); const cs = _d.normalize().dot(_t), c0 = Math.cos(l.angle), c1 = Math.cos(l.angle * (1 - l.penumbra)); k = c1 > c0 ? sm((cs - c0) / (c1 - c0)) : cs > c0 ? 1 : 0; if (k <= 0) continue; }
    // (three's own falloff: intensity / distance ^ decay: the cell's shaft has decay 0, a parallel beam of 15 at any distance. The shader divides by the distance squared:
    //  the colour is scaled here so that it comes out right at the fly, which is small beside any distance in the room)
    const win = l.distance > 0 ? Math.pow(clamp(1 - Math.pow(dist / l.distance, 4)), 2) : 1, fall = 1 / Math.max(Math.pow(dist, l.decay ?? 2), 0.01), e = k * win * fall, g = k * fall * dist * dist, col = [_c.r * g, _c.g * g, _c.b * g];
    pts.push({ pos: _p.clone().applyMatrix4(_inv).toArray(), color: col, range: l.distance || 0, e: e * (_c.r + _c.g + _c.b) }); E = [E[0] + _c.r * e, E[1] + _c.g * e, E[2] + _c.b * e]; }
  pts.sort((a, b) => b.e - a.e); pts.length = Math.min(pts.length, NPL);
  if (dir) E = [E[0] + dir.color[0], E[1] + dir.color[1], E[2] + dir.color[2]];
  // what its shine holds: the lit thing it stands on (a white shell under these lights), the room at eye height, the dark above
  const A = [0, 1, 2].map(i => 0.55 * E[i] / PI + 0.2 * gnd[i] / PI), B = [0, 1, 2].map(i => (0.5 * sky[i] + 0.5 * gnd[i]) / PI + 0.03 * E[i] / PI), C = [0, 1, 2].map(i => 0.6 * sky[i] / PI);
  return { points: pts, dir, sky, gnd: [0, 1, 2].map(i => gnd[i] + 0.25 * E[i]), up: _d.set(up[0], up[1], up[2]).applyMatrix3(_n3).normalize().toArray(), plane: surf, env: [A, B, C], level: 1 };
}

export function createCellFly({ length = 0.014, detail = 0.6 } = {}) {
  const A = makeAnimal({ length, detail, copies: 6, wingSize: 1024, wet: false }),      // (dry: it has been flying)
     group = new THREE.Group(); group.name = 'fly'; group.add(A.root);
  // what it throws on the surface it stands on: two dark discs, their darkness in the vertices (as src/char/fly.js had them)
  const disc = (core, dark) => { const n = 28, pos = [0, 0, 0], col = [0, 0, 0, dark], idx = []; for (const [r, a] of [[core, dark], [1, 0]]) for (let i = 0; i < n; i++) { const t = i / n * PI * 2; pos.push(r * Math.cos(t), r * Math.sin(t), 0); col.push(0, 0, 0, a); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 2; m.frustumCulled = false; group.add(m); return m; };
  const blot = disc(0.3, 0.8), cast = disc(0.74, 0.94); blot.name = 'fly-blot'; cast.name = 'fly-shadow';
  const _q = new THREE.Quaternion(), _nn = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _bq = new THREE.Quaternion(), cache = {}, world = [0, 0, 0], surf = { n: [0, 1, 0], p: [0, 0, 0] };
  let onSurface = false;
  // its light, read from the scene it is drawn in (once for each render of the scene: the body is drawn before its wings)
  A.mesh.onBeforeRender = (renderer, scene) => { A.setLights(lightsAtPlace(sceneLights(scene, cache), world, group, [0, 1, 0], onSurface ? surf : null)); };
  const api = { group, body: A.root, length, animal: A, sampling: { spp: 64, fps: 24, shutter: 0.5 },
    // v11 r3 open2 (the integrator): `shine` (1 = as the `fly` builder made it): how much of their light its beating wings send back and let through. Before the
    // candidate's dark visor (cell_face: it hangs a third of a metre from the lens, far out of focus) the fans' raised shine made the fly a pale glittering cloud
    // over his eyes; the cell scene asks for less there (src/film/cellscene.js, the fly's loop).
    set({ pos, quat, t = 0, flying = 0, walk = 0, groom = 0, crouch = 0, shadow = null, visible = true, shine = 1 }) {
      group.visible = visible; if (!visible) return api;
      const fl = clamp(flying), st = 1 - fl, hy = HYC * (1 - 0.24 * clamp(crouch)); _q.copy(quat); _nn.set(0, 1, 0).applyQuaternion(_q);
      A.root.position.set(pos[0] + _nn.x * hy * length * st, pos[1] + _nn.y * hy * length * st, pos[2] + _nn.z * hy * length * st); A.root.quaternion.copy(_q);
      world[0] = A.root.position.x; world[1] = A.root.position.y; world[2] = A.root.position.z; group.updateWorldMatrix(true, false); _a.set(world[0], world[1], world[2]).applyMatrix4(group.matrixWorld); world[0] = _a.x; world[1] = _a.y; world[2] = _a.z;
      onSurface = st > 0.02; surf.n = [_nn.x, _nn.y, _nn.z]; surf.p = [pos[0], pos[1], pos[2]];
      // legs: standing, the feet stay where they are while the body goes on (three at a time), then swing forward; forelegs up and rubbed when it cleans; trailing in flight
      const S = { legs: [], wings: [] }, stride = 0.34, ph = (walk / length) / stride, rubPh = 2 * PI * 9 * t;
      for (let k = 0; k < 6; k++) { const i = k >> 1, sx = k & 1 ? -1 : 1, T = LEG[i].toe, tri = (i + (sx > 0 ? 0 : 1)) % 2, u = ((ph + tri * 0.5) % 1 + 1) % 1, stn = u < 0.62;
        const back = stn ? lerp(0.31, -0.31, u / 0.62) : lerp(-0.31, 0.31, sm((u - 0.62) / 0.38)), up = stn ? 0 : 0.07 * Math.sin(PI * (u - 0.62) / 0.38), mv = walk !== 0 ? 1 : 0;
        let g = standLeg(k, [sx * T[0] * 0.94, -hy + up * mv, T[2] * 0.94 + back * stride * mv], { kneeUp: 1 - 0.2 * clamp(crouch) });
        if (i === 0 && groom > 0) g = blendLeg(g, groomLeg(k, rubPh, 1), sm(groom));
        if (fl > 0) g = blendLeg(g, flightLeg(k, 0), fl); S.legs.push(g); }
      S.head = [0.06 * Math.sin(t * 7.3) * st, 0.05 * Math.sin(rubPh) * sm(groom), 0]; S.abd = 0.02 * Math.sin(t * 5) + 0.10 * fl - 0.08 * clamp(crouch); S.prob = 0.2; S.ant = [0.08 * Math.max(0, Math.sin(t * 11)), 0.08 * Math.max(0, Math.sin(t * 9 + 1))];
      if (fl <= 0.002) { for (const sx of [1, -1]) S.wings.push({ sx, q: wingFrame(new THREE.Quaternion(), { fold: 1 }), twist: 0, w: 1 }); S.halt = [0, 0]; }
      else { const sp = api.sampling, n = Math.max(2, Math.min(A.copies, Math.round(384 / Math.max(sp.spp, 1)))), slot = sp.shutter / (sp.fps * Math.max(sp.spp, 1)), open = sm(fl);
        for (let j = 0; j < n; j++) { const tt = t + ((j + 0.5) / n - 0.5) * slot, th = 2 * PI * WING_HZ * tt;
          for (const sx of [1, -1]) { const amp = 1.22 + 0.06 * sx * Math.sin(tt * 60), pitch = PI / 2 - (PI / 2 - 0.74) * Math.tanh(3.2 * Math.sin(th + 0.30)) / Math.tanh(3.2);
            S.wings.push({ sx, q: wingFrame(new THREE.Quaternion(), { fold: 1 - open, stroke: 0.16 - amp * Math.cos(th), dev: 0.14 * Math.sin(2 * th), pitch }), twist: -0.45 * Math.cos(th + 0.3) * open, w: 1 / n, ph: th }); } }
        const hb = 0.6 * Math.sin(2 * PI * WING_HZ * t + PI); S.halt = [hb, -hb]; }
      A.pose(S); A.mats.wing.uniforms.uFly.value = fl; A.mats.wing.uniforms.uSheen.value = 0.35 * shine; A.mats.wing.uniforms.uThru.value = shine;
      // v11 r3 open2 (the integrator, round 4): the bristles too: far out of focus a lit bristle is a point of light, and the lens (64 instants) draws a point as a
      //   sprinkle of dots: the cloud before his visor glittered. Their light goes down with `shine` (shade.js uHair: 1 = as built).
      if (A.mats.body && A.mats.body.uniforms.uHair) A.mats.body.uniforms.uHair.value = shine;
      if (shadow && shadow.k > 0.01) { blot.visible = cast.visible = true; _nn.set(shadow.n[0], shadow.n[1], shadow.n[2]).normalize(); const p = shadow.at || pos, up = 0.00012;
        _k.set(0, 0, 1).applyQuaternion(_q); _k.addScaledVector(_nn, -_k.dot(_nn)).normalize(); _a.crossVectors(_k, _nn); _bq.setFromRotationMatrix(_m4.makeBasis(_a, _k, _nn));
        blot.position.set(p[0] + _nn.x * up, p[1] + _nn.y * up, p[2] + _nn.z * up); blot.quaternion.copy(_bq); const sz = length * (0.62 + 1.6 * (1 - shadow.k)); blot.scale.set(sz * 0.8, sz * 1.15, 1); blot.material.opacity = shadow.k;
        const Lg = shadow.light || [0.2, -0.7, 0.7], ll = Math.hypot(Lg[0], Lg[1], Lg[2]) || 1, h = (HYC + (shadow.h || 0)) * length, dn = -(Lg[0] * _nn.x + Lg[1] * _nn.y + Lg[2] * _nn.z) / ll, tt = h / Math.max(dn, 0.25);
        _b.set(Lg[0] / ll, Lg[1] / ll, Lg[2] / ll).multiplyScalar(tt).addScaledVector(_nn, h); cast.position.set(p[0] + _b.x + _nn.x * up * 1.5 - _k.x * 0.1 * length, p[1] + _b.y + _nn.y * up * 1.5 - _k.y * 0.1 * length, p[2] + _b.z + _nn.z * up * 1.5 - _k.z * 0.1 * length);
        cast.quaternion.copy(_bq); cast.scale.set(length * 0.2, length * 0.47, 1); cast.material.opacity = shadow.k * (shadow.sun ?? 1); } else blot.visible = cast.visible = false;
      return api; } };
  return api;
}
