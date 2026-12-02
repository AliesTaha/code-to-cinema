// fly.js (v11 r2, piece "oner"): a bluebottle. The film's opening is its flight; here it is the thing itself, for the seconds in which it is seen: it comes out
// from under the lens, lands on a helmet, walks in darts, cleans its forelegs, and is gone when a hand comes down.
//   Built with its head towards +Z, its back towards +Y, its left towards +X, the soles of its feet on y = 0 when it stands. Length 12 mm (a large fly; a
//   housefly is 7): thorax and abdomen with a metallic blue-green sheen, a head that is nearly all eye (two brick-red compound eyes), a short proboscis,
//   two wings with their veins (folded back over the abdomen at rest; in flight they beat at 190 strokes a second, and since the engine draws many instants
//   of the open shutter the wings come out as the blur they are), six legs of three joints each, posed by where their feet are.
//   import { createFly } from '/src/char/fly.js';
//   const fly = createFly({ length: 0.012, envMap });      scene.add(fly.group);
//   fly.set({ pos: [x, y, z] (world, the point under its thorax on the surface, or its body's middle in flight), quat (THREE.Quaternion: its frame as above),
//             t (seconds: the wings' and the legs' clock), flying 0..1, walk (metres walked: the legs step by it), groom 0..1 (forelegs up and rubbing),
//             crouch 0..1 (it sinks on its legs), shadow: { n: [x, y, z] the surface's normal, k: 0..1 } | null, visible })
// Everything is a pure function of what set() is given.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
function wingTexture() {      // a membrane with its veins: alpha = how much of it is there (veins and the leading edge solid, the cells a thin film)
  const w = 256, h = 128, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
  g.beginPath(); g.moveTo(6, 64); g.bezierCurveTo(40, 8, 170, 2, 246, 44); g.bezierCurveTo(256, 62, 240, 96, 196, 112); g.bezierCurveTo(120, 132, 40, 110, 6, 64); g.closePath();
  g.fillStyle = 'rgba(150,160,172,0.40)'; g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(40,34,30,0.85)'; g.lineCap = 'round';
  const vein = (pts, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); };
  vein([[6, 64], [60, 30], [150, 14], [246, 44]], 3.2); vein([[6, 64], [90, 44], [180, 36], [244, 52]], 2.2); vein([[6, 64], [100, 62], [200, 66], [240, 78]], 2.0); vein([[6, 64], [80, 84], [170, 98], [205, 108]], 1.8);
  vein([[150, 14], [165, 36]], 1.4); vein([[180, 36], [196, 66]], 1.4); vein([[120, 58], [128, 90]], 1.4); vein([[60, 30], [70, 50]], 1.2); g.restore();
  g.strokeStyle = 'rgba(40,34,30,0.7)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(6, 64); g.bezierCurveTo(40, 8, 170, 2, 246, 44); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function bodyTexture() {      // the abdomen's bands and the thorax's stripes, in a strip: u along the body, v round it
  const w = 256, h = 64, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#5b7f95'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(8,10,14,0.75)'; g.fillRect(8 + i * 50, 0, 9, h); } let s = 77; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '10,12,16' : '150,200,220'},${0.05 + 0.12 * R()})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// v11 r3 open2 fly: (the cell's fly is the animal of the opening's first frame: one model for both. The call and what it returns are as they were; `old: true` gives the bluebottle of round two)
import { createCellFly } from '../open2/fly/cellfly.js';
export function createFly({ length = 0.012, envMap = null, envMapIntensity = 1, old = false } = {}) {
  // v11 r3 open2 fly:
  if (!old) return createCellFly({ length });
  const group = new THREE.Group(); group.name = 'fly'; const body = new THREE.Group(); group.add(body); body.scale.setScalar(length);      // (modelled one unit long)
  const env = m => { if (envMap) { m.envMap = envMap; m.envMapIntensity = envMapIntensity; } return m; };
  const shell = env(new THREE.MeshPhysicalMaterial({ map: bodyTexture(), color: 0x4f8fb8, roughness: 0.26, metalness: 0.92, clearcoat: 0.7, clearcoatRoughness: 0.2 }));
  const thoraxM = env(new THREE.MeshPhysicalMaterial({ color: 0x2c3a48, roughness: 0.42, metalness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.4 }));
  const dark = env(new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.5, metalness: 0.35 })), eyeM = env(new THREE.MeshPhysicalMaterial({ color: 0x2c0906, roughness: 0.3, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.25 }));
  const wingM = new THREE.MeshPhysicalMaterial({ map: wingTexture(), transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15, color: 0xe6edf4, iridescence: 0.8, iridescenceIOR: 1.3 }); env(wingM);
  const ell = (rx, ry, rz, x, y, z, seg = 24) => { const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
  const HY = 0.17;      // the body's axis over the ground when it stands
  // a fly, not an ant: a big round thorax, an egg of an abdomen set straight on to it (no waist), a head that is two eyes with a strip of face between them
  { const ab = new THREE.SphereGeometry(1, 28, 18); ab.rotateX(Math.PI / 2); ab.scale(0.158, 0.135, 0.255); ab.translate(0, HY + 0.0, -0.265);
    const m0 = new THREE.Mesh(ab, shell); m0.castShadow = true; body.add(m0);
    const th = ell(0.152, 0.142, 0.175, 0, HY + 0.03, 0.045), sc = ell(0.09, 0.05, 0.07, 0, HY + 0.125, -0.085, 14);      // thorax, and the little shield behind it
    const m1 = new THREE.Mesh(mergeGeometries([th, sc]), thoraxM); m1.castShadow = true; body.add(m1);
    const hd = ell(0.088, 0.092, 0.07, 0, HY + 0.02, 0.238, 16), pr = new THREE.CylinderGeometry(0.016, 0.026, 0.1, 6); pr.rotateX(0.75); pr.translate(0, HY - 0.07, 0.275);
    const an = [1, -1].map(sx => { const a = new THREE.CylinderGeometry(0.008, 0.012, 0.06, 5); a.rotateX(1.2); a.translate(sx * 0.022, HY + 0.02, 0.315); return a; });
    const m2 = new THREE.Mesh(mergeGeometries([hd, pr, ...an]), dark); m2.castShadow = true; body.add(m2);
    const m3 = new THREE.Mesh(mergeGeometries([ell(0.066, 0.094, 0.082, 0.056, HY + 0.035, 0.25, 18), ell(0.066, 0.094, 0.082, -0.056, HY + 0.035, 0.25, 18)]), eyeM); m3.castShadow = true; body.add(m3);
    // bristles: short stiff hairs on the thorax and along the abdomen, as one mesh of thin spikes
    const br = []; let s = 5; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 110; i++) { const z = lerp(-0.5, 0.2, R()), a = (R() - 0.5) * 2.6, onT = z > -0.1, ry = onT ? 0.142 : 0.135 * Math.sqrt(Math.max(0.05, 1 - ((z + 0.265) / 0.255) ** 2)), rx = onT ? 0.152 : 0.158 * Math.sqrt(Math.max(0.05, 1 - ((z + 0.265) / 0.255) ** 2)), c = new THREE.ConeGeometry(0.0045, 0.05 + 0.06 * R(), 3); c.translate(0, 0.03, 0); c.rotateX(-0.95 - 0.4 * R()); c.rotateZ(-a);
      c.translate(Math.sin(a) * rx * 0.97, HY + (onT ? 0.03 : 0) + Math.cos(a) * ry * 0.97, z); br.push(c); }
    body.add(new THREE.Mesh(mergeGeometries(br), dark)); }
  // wings: each a quad hinged at its root on the thorax's shoulder
  const wings = [1, -1].map(sx => { const g = new THREE.PlaneGeometry(0.92, 0.4); g.translate(0.46, 0, 0); g.rotateX(Math.PI / 2);      // root at the origin, the wing along +X, flat, its leading edge towards +Z
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.085, HY + 0.15, 0.0); const m = new THREE.Mesh(g, wingM); m.scale.x = sx; m.renderOrder = 3; pivot.add(m); body.add(pivot); return { pivot, m, sx }; });
  // legs: femur, tibia, tarsus as thin bars between hip, knee, ankle and foot (unit-long cylinders, scaled and aimed every time it is posed)
  const barG = new THREE.CylinderGeometry(1, 0.8, 1, 5); barG.translate(0, 0.5, 0);
  const HIP = [[0.085, HY - 0.05, 0.16], [0.1, HY - 0.06, 0.06], [0.09, HY - 0.055, -0.05]], REST = [[0.27, 0, 0.36], [0.4, 0, 0.03], [0.3, 0, -0.34]];      // the three of its left side, fore to aft (mirrored for the right)
  const legs = []; for (let i = 0; i < 3; i++) for (const sx of [1, -1]) { const segs = [0.02, 0.015, 0.011].map(r => { const m = new THREE.Mesh(barG, dark); m.userData.r = r; m.castShadow = true; body.add(m); return m; }); legs.push({ i, sx, segs, hip: new THREE.Vector3(sx * HIP[i][0], HIP[i][1], HIP[i][2]), rest: new THREE.Vector3(sx * REST[i][0], 0, REST[i][2]) }); }
  // what it throws on the surface it stands on (the shadow maps of a room are far too coarse for a thing this size, and their bias is taller than a fly): two dark
  // discs laid on the surface, their darkness in the vertices. One under it, broad and soft (the light it keeps off the surface from all round); one its body's own
  // shadow from the lamp, longer than wide, fairly sharp, thrown to the side the light goes.
  const disc = (core, dark) => { const n = 28, pos = [0, 0, 0], col = [0, 0, 0, dark], idx = []; for (const [r, a] of [[core, dark], [1, 0]]) for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; pos.push(r * Math.cos(t), r * Math.sin(t), 0); col.push(0, 0, 0, a); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 2; m.frustumCulled = false; group.add(m); return m; };
  const blot = disc(0.3, 0.8), cast = disc(0.74, 0.94);      // (in linear light: a white shell in a lamp's beam is several times over white, and half of that is still white) blot.name = 'fly-blot'; cast.name = 'fly-shadow';
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _k = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _n = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _m4 = new THREE.Matrix4();
  const aimBar = (m, a, b) => { _k.subVectors(b, a); const l = _k.length() || 1e-6; m.position.copy(a); m.quaternion.setFromUnitVectors(_up, _k.multiplyScalar(1 / l)); m.scale.set(m.userData.r, l, m.userData.r); };
  const api = { group, body, wings, legs, length,
    set({ pos, quat, t = 0, flying = 0, walk = 0, groom = 0, crouch = 0, shadow = null, visible = true }) {
      group.visible = visible; if (!visible) return api;
      body.position.set(pos[0], pos[1], pos[2]); body.quaternion.copy(quat);
      const fl = clamp(flying), lift = 1 - fl, sink = 0.035 * crouch;
      // the wings: folded back and flat over the abdomen, or beating (the stroke sweeps them fore and aft, they twist as they turn)
      const beat = Math.sin(2 * Math.PI * 190 * t), tw = Math.cos(2 * Math.PI * 190 * t);
      for (const w of wings) { const fold = w.sx * (Math.PI / 2 - 0.2), sweep = w.sx * (0.25 + 1.05 * beat);
        w.pivot.rotation.set(0, 0, 0); w.pivot.rotateY(lerp(fold, sweep, fl)); w.pivot.rotateZ(w.sx * lerp(-0.05, 0.2, fl)); w.pivot.rotateX(lerp(-0.06, 0.55 * tw, fl)); }
      // the legs. Standing: the feet stay where they are while the body goes on (three at a time: fore and hind of one side with the middle one of the other),
      // then swing forward. stride = how far a foot is carried per cycle; `walk` is metres walked, so the feet are still when it is.
      const stride = 0.34, ph = (walk / length) / stride;
      for (const L of legs) { const tri = (L.i + (L.sx > 0 ? 0 : 1)) % 2, u = ((ph + tri * 0.5) % 1 + 1) % 1, st = u < 0.62;      // stance for 62 % of the cycle
        const back = st ? lerp(0.31, -0.31, u / 0.62) : lerp(-0.31, 0.31, sm((u - 0.62) / 0.38)), up = st ? 0 : 0.07 * Math.sin(Math.PI * (u - 0.62) / 0.38);
        _b.copy(L.rest); _b.z += back * stride * (walk !== 0 ? 1 : 0); _b.y = up;
        if (L.i === 0 && groom > 0) { const rub = Math.sin(2 * Math.PI * 9 * t + (L.sx > 0 ? 0 : Math.PI)); _b.lerp(_a.set(L.sx * 0.03 * (1 + 0.5 * rub), 0.1 + 0.012 * rub, 0.45 + 0.03 * rub), sm(groom)); }      // forelegs up before its head, rubbed one on the other
        if (fl > 0) _b.lerp(_a.set(L.sx * (0.16 + 0.03 * L.i), -0.02 + HY * 0.55, L.rest.z * 0.55 - 0.05), fl);                                                           // in flight they trail under it
        _a.copy(L.hip); _a.y -= sink; const hip = _a.clone(), foot = _b.clone();
        // knee: out and up from the hip; ankle: most of the way down to the foot
        const knee = hip.clone().lerp(foot, 0.42); knee.y = hip.y + 0.13 * lift + 0.02 - sink; knee.x += L.sx * 0.05; const ank = knee.clone().lerp(foot, 0.72); ank.y = lerp(knee.y, foot.y, 0.86) + 0.012;
        aimBar(L.segs[0], hip, knee); aimBar(L.segs[1], knee, ank); aimBar(L.segs[2], ank, foot); }
      for (let i = 0; i < 5; i++) body.children[i].position.y = -sink; for (const w of wings) w.pivot.position.y = HY + 0.15 - sink;
      if (shadow && shadow.k > 0.01) { blot.visible = cast.visible = true; _n.set(...shadow.n).normalize(); const p = shadow.at || pos, up = 0.00012;
        // the tangent frame of the surface under it: f = the way its body lies there
        _k.set(0, 0, 1).applyQuaternion(quat); _k.addScaledVector(_n, -_k.dot(_n)).normalize(); _a.crossVectors(_k, _n);      // (_a = to its right, _k = forward, _n = up: a right-handed frame, the disc's own x, y, z)
        const basis = _q.setFromRotationMatrix(_m4.makeBasis(_a, _k, _n));
        blot.position.set(p[0] + _n.x * up, p[1] + _n.y * up, p[2] + _n.z * up); blot.quaternion.copy(basis); const sz = length * (0.62 + 1.6 * (1 - shadow.k)); blot.scale.set(sz * 0.8, sz * 1.15, 1); blot.material.opacity = shadow.k;
        // the cast shadow: where the lamp's light, going L, puts the body's middle (height h over the surface) on the surface
        const L = shadow.light || [0.2, -0.7, 0.7], ll = Math.hypot(L[0], L[1], L[2]) || 1, h = (0.17 + (shadow.h || 0)) * length, dn = -(L[0] * _n.x + L[1] * _n.y + L[2] * _n.z) / ll, t = h / Math.max(dn, 0.25);
        _b.set(L[0] / ll, L[1] / ll, L[2] / ll).multiplyScalar(t).addScaledVector(_n, h); cast.position.set(p[0] + _b.x + _n.x * up * 1.5 - _k.x * 0.1 * length, p[1] + _b.y + _n.y * up * 1.5 - _k.y * 0.1 * length, p[2] + _b.z + _n.z * up * 1.5 - _k.z * 0.1 * length);
        cast.quaternion.copy(basis); cast.scale.set(length * 0.2, length * 0.47, 1); cast.material.opacity = shadow.k * (shadow.sun ?? 1); } else blot.visible = cast.visible = false;
      return api; } };
  return api;
}
