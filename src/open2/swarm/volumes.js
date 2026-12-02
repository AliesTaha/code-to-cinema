// volumes.js (v11 r3 open2, system `swarm`). THE LIGHT OF THE FLYING LAMPS, as things of light in the air (src/open2/late.js: rig.late). No THREE light is made.
//
// A lamp's light is three things, and all three are ONE material from lateMaterial() drawn over ONE small hull per lamp (so the whole swarm is two draw calls, one a colour):
//   the CONE     the lamp's light scattered towards the lens by the mist along each view ray: the real integral of I(angle) / r2 over the part of the ray that is
//                inside the cone (found exactly: a ray against a cone, a sphere, and the scene's depth), taken with eight equi-angular samples a sub-frame (Kulla and
//                Fajardo's: the 1 / r2 is in the sampling, so eight are enough and it is right from outside AND from inside the cone), each sample jittered by a
//                number that is new in every sub-frame: the frame's 96 sub-frames make it smooth. The mist is denser near the ground and uneven (it drifts);
//                it scatters forwards, so a cone is brightest when the lens looks up into it;
//   the BALL     a little of the lamp's light that leaves it in all directions: the glow in the mist round the head (closed form);
//   the POOL     the lamp's light on whatever stands in the cone: the scene's own depth gives the place and (from its neighbours) the surface's normal, the sub-frame's
//                own colour a guess of how pale the surface is. So the light lies on grass blade by blade, on woven wire, on every helmet, on the wall's slits,
//                and nothing has to know of it.
// The lamps of a frame are rows of a small float texture (4 texels a lamp), written every sub-frame; a hull's vertices carry the row in uv.x.
//
// ROUND 2 (the critic's 9: "no shadow in any cone or pool: helmets and files do not cut the light"): SHADOW MAPS FOR THE LAMPS THE LENS PASSES, BUILT AND LEFT OFF.
// ?k={"o2":{"swarm":{"shadow":1}}} turns them on. For a lamp that is set with `hero` and is within 45 m of the lens (the two nearest), the place is then drawn once
// a sub-frame from the lamp's own glass along its beam into a small depth map (SH.size square), and the cone's eight samples and the pool ask it: a helmet, a rack,
// a fence post, the lamp's own flap cuts a shaft out of the lit mist and lays a shadow in the pool. What is drawn into the map: the things that stand in a cone (this
// system's own machines; the files, the fences and what `apron` left lying: meshes of rig.city, rig.wire, rig.apron), with their own materials (a crowd's figures are
// posed in its own shader: a plain depth material would draw them as they were modelled). They are picked by a LAYER (SH.layer): the lamp's camera sees only that
// layer; the place's lights are given that layer too, so that no material is compiled again for the pass; the lights' own shadow maps are not drawn again for it. A
// mesh that draws something itself before it is drawn (a mirror floor) is left out: the ground needs no place in the map (it only receives).
// WHY IT IS OFF (measured in round 2, lab/v11/open2/swarm/README.md): in this tree it changes the picture in one place only, the pool of the lamp that paces the lens
// (188 to 201), where the lamp's own airframe then shades half of the pool that shows the machine; in the 15 other frames compared (73 to 172) the two pictures
// differ by nothing or by a few dozen pixels; and it draws the place twice more a sub-frame (2.4 M triangles and 74 draw calls here, against a share of 1.0 M and 60).
// No THREE light is made; the maps belong to a thing of light in rig.late.
//
//   createVolumes(rig, max) -> { add(warm) -> slot, set(slot, { pos, aim, half, range, cd, ball, level, omni, ballR, hero }), update(ctx), meshes, stats(), shadowHide }
import * as THREE from 'three';
import { lateMaterial } from '../late.js';
import { O2_ORIGIN } from '../map.js';

const SIDES = 8, VERTS = 2 * SIDES + 4;
const BODY = /* glsl */`
uniform highp sampler2D tSwarm; uniform sampler2D tSwarmScene; uniform vec4 uSwarmA, uSwarmB, uSwarmC, uSwarmD;
uniform highp sampler2D tSwSh0, tSwSh1; uniform mat4 uSwShM0, uSwShM1; uniform vec4 uSwShP;
// does the lamp whose depth map is number sl (1 or 2; 0: it has none) see the point Pw (world metres)? bias: metres; jit: a small shift in the map, new in every sub-frame
float swSeen(float sl, vec3 Pw, float bias, vec2 jit) { if (sl < 0.5) return 1.0; bool a = sl < 1.5; vec4 q = (a ? uSwShM0 : uSwShM1) * vec4(Pw, 1.0); if (q.w <= 1e-3) return 1.0; vec2 n = q.xy / q.w * 0.5 + 0.5 + jit;
  if (n.x <= 0.003 || n.x >= 0.997 || n.y <= 0.003 || n.y >= 0.997) return 1.0; float d = a ? texture2D(tSwSh0, n).x : texture2D(tSwSh1, n).x; vec2 nf = a ? uSwShP.xy : uSwShP.zw;
  return q.w - bias > nf.x * nf.y / (nf.y - d * (nf.y - nf.x)) ? 0.0 : 1.0; }
float swarmIGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float swarmGyr(vec3 p) { return dot(sin(p), cos(p.zxy)); }
// the part [t0, t1] of the ray co + t V (seen from the lamp; t >= 0) that is nearer than R to the lamp, before the scene (tMax), and inside its cone (axis D, cosine c)
bool swarmSpan(vec3 co, vec3 V, vec3 D, float c, float R, float tMax, float omni, out float t0, out float t1) {
  float vc = dot(V, co), cc = dot(co, co), h = vc * vc - cc + R * R; t0 = 0.0; t1 = 0.0; if (h <= 0.0) return false; h = sqrt(h);
  t0 = max(-vc - h, 0.0); t1 = min(-vc + h, tMax); if (t1 <= t0) return false; if (omni > 0.5) return true;
  float vd = dot(V, D), cd = dot(co, D), c2 = c * c, a = vd * vd - c2, b = vd * cd - c2 * vc, k = cd * cd - c2 * cc;
  if (abs(a) < 1e-6) a = a < 0.0 ? -1e-6 : 1e-6;
  float disc = b * b - a * k; if (disc <= 0.0) return false;
  float sq = sqrt(disc), ta = (-b - sq) / a, tb = (-b + sq) / a; if (ta > tb) { float s = ta; ta = tb; tb = s; }
  bool ia = cd + ta * vd > 0.0, ib = cd + tb * vd > 0.0;      // which of the two crossings are on the side the lamp shines to
  if (ia && ib) { t0 = max(t0, ta); t1 = min(t1, tb); } else if (ib) { t0 = max(t0, tb); } else if (ia) { t1 = min(t1, ta); } else return false;
  return t1 > t0; }
float lateShape() {
  int id = int(vUv.x + 0.5);
  vec4 L0 = texelFetch(tSwarm, ivec2(0, id), 0), L1 = texelFetch(tSwarm, ivec2(1, id), 0), L2 = texelFetch(tSwarm, ivec2(2, id), 0), L3 = texelFetch(tSwarm, ivec2(3, id), 0);
  vec3 O = cameraPosition; float zf = lateLin(gl_FragCoord.z); vec3 Wv = (vWorld - O) / zf, dWx = dFdx(Wv), dWy = dFdy(Wv);      // the view ray through this pixel, one metre deep; its neighbours'
  vec2 suv = gl_FragCoord.xy / uLateRes, px = 1.0 / uLateRes; float zs = lateLin(textureLod(tLateDepth, suv, 0.0).x), wl = length(Wv), tS = zs * wl; vec3 V = Wv / wl;
  vec3 co = O - L0.xyz; float R = L0.w, vc = dot(V, co), cc = dot(co, co), d2 = max(cc - vc * vc, 0.0), dp = sqrt(d2 + uSwarmC.w * uSwarmC.w), tc = -vc, outL = 0.0;
  // THE BALL: the glow round the head
  if (L2.w > 0.0) { float hh = L3.w * L3.w - d2; if (hh > 0.0) { float w = hh / (L3.w * L3.w); hh = sqrt(hh); float a = max(tc - hh, 0.0), b = min(tc + hh, tS); if (b > a) outL += L2.w * w * w * (atan((b - tc) / dp) - atan((a - tc) / dp)) / dp * uSwarmA.z; } }      // (it fades to nothing at its own radius: a glow has no rim)
  // THE CONE: eight equi-angular samples of the light the mist sends to the lens
  float t0, t1;
  if (L2.y > 0.0 && swarmSpan(co, V, L1.xyz, L1.w, R, min(tS, 2500.0), L3.z, t0, t1)) {
    float th0 = atan((t0 - tc) / dp), th1 = atan((t1 - tc) / dp), sum = 0.0, jit = fract(swarmIGN(gl_FragCoord.xy) + uSwarmB.x);
    for (int i = 0; i < 8; i++) { float t = tc + dp * tan(mix(th0, th1, (float(i) + jit) / 8.0)); vec3 P = co + V * t; float r = max(length(P), 1e-3), ca = dot(P, L1.xyz) / r;
      if (L3.x > 0.5 && swSeen(L3.x, P + L0.xyz, 0.05, (vec2(fract(jit * 7.31 + float(i) * 0.37), fract(jit * 13.7 + float(i) * 0.61)) - 0.5) * 0.006) < 0.5) continue;      // (something stands between the lamp and this piece of mist)
      float prof = L3.z > 0.5 ? 1.0 : smoothstep(L1.w, L2.x, ca); prof *= 0.35 + 0.65 * prof;
      vec3 Pw = P + L0.xyz; float hgt = max(Pw.y - uSwarmB.z, 0.0), dens = uSwarmD.x + uSwarmD.y * exp(-hgt * uSwarmD.z);
      float g = 1.0 + uSwarmD.w * (0.6 * swarmGyr(Pw * 0.47 + vec3(0.31, 0.07, 0.19) * uSwarmA.w) + 0.4 * swarmGyr(Pw.zxy * 1.31 - vec3(0.43, 0.11, 0.37) * uSwarmA.w));
      float cs = -dot(P, V) / r, ph = 0.66 + 0.34 * 0.6975 / pow(1.3025 - 1.1 * cs, 1.5);      // it scatters forwards (Henyey and Greenstein, g = 0.55, a third of it)
      sum += prof * (1.0 - smoothstep(0.72 * R, R, r)) * dens * max(g, 0.0) * ph; }
    outL += L2.y * sum * 0.125 * (th1 - th0) / dp * uSwarmA.z; }
  // THE POOL: the lamp's light on what the depth buffer holds
  //           and THE GLOW ON ITS OWN BODY: the lit mist round the head lights what stands inside it (the lamp's own housing, its skids, a rail it hangs by)
  if ((L2.z > 0.0 || L2.w > 0.0) && zs < 2500.0) { vec3 Ps = co + V * tS; float r2 = dot(Ps, Ps), r = sqrt(r2);
    float prof = 0.0; if (L2.z > 0.0 && r < R) { float ca = dot(Ps, L1.xyz) / max(r, 1e-3); prof = L3.z > 0.5 ? 1.0 : smoothstep(L1.w, L2.x, ca); prof *= 0.3 + 0.7 * prof; }
    float own = L3.z > 0.5 ? 0.0 : L2.w * 18.0 * (1.0 - smoothstep(0.4 * L3.w, L3.w, r));
    { if (prof > 0.0 || own > 0.0) {
        float zl = lateLin(textureLod(tLateDepth, suv - vec2(px.x, 0.0), 0.0).x), zr = lateLin(textureLod(tLateDepth, suv + vec2(px.x, 0.0), 0.0).x), zd = lateLin(textureLod(tLateDepth, suv - vec2(0.0, px.y), 0.0).x), zu = lateLin(textureLod(tLateDepth, suv + vec2(0.0, px.y), 0.0).x);
        vec3 Pc = Wv * zs, ex = abs(zr - zs) < abs(zs - zl) ? (Wv + dWx) * zr - Pc : Pc - (Wv - dWx) * zl, ey = abs(zu - zs) < abs(zs - zd) ? (Wv + dWy) * zu - Pc : Pc - (Wv - dWy) * zd;
        vec3 N = normalize(cross(ex, ey)); if (dot(N, V) > 0.0) N = -N;
        float lam = max((dot(N, -Ps / max(r, 1e-3)) + uSwarmC.z) / (1.0 + uSwarmC.z), 0.0);
        vec3 sc = textureLod(tSwarmScene, suv, 0.0).rgb; float alb = clamp(uSwarmC.x + uSwarmC.y * dot(sc, vec3(0.30, 0.55, 0.15)), 0.0, 1.0);
        float seen = L3.x > 0.5 && prof > 0.0 ? swSeen(L3.x, Ps + L0.xyz, 0.09 + 0.012 * r, (vec2(fract(uSwarmB.x * 5.3 + swarmIGN(gl_FragCoord.yx)), fract(uSwarmB.x * 9.1 + swarmIGN(gl_FragCoord.xy + 7.0))) - 0.5) * 0.005) : 1.0;
        outL += (L2.z * prof * seen * (1.0 - smoothstep(0.72 * R, R, r)) / (r2 + 0.04) + own / (r2 + 0.16)) * lam * alb * uSwarmA.y; } } }
  return outL * uSwarmA.x;
}`;

export function createVolumes(rig, max = 64) {
  const data = new Float32Array(max * 16), tex = new THREE.DataTexture(data, 4, max, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const KS = (rig.K.o2 && rig.K.o2.swarm) || {};
  // uSwarmA: [the whole level, the pools' level, the cones' and the glows' level, seconds]   uSwarmB: [this sub-frame's number, -, the world's y of the ground, -]
  // uSwarmC: [how pale a black surface is taken to be, how much paler by the sub-frame's own luminance, wrap of the light round a surface, the lamp's own radius (m)]
  // uSwarmD: [the mist's scattering high up, more of it at the ground, how fast it thins with height (1 / m), how uneven it is]
  const U = { tSwarm: { value: tex }, tSwarmScene: { value: null }, uSwarmA: { value: new THREE.Vector4(KS.level ?? 1, KS.surf ?? 0.36, KS.air ?? 0.85, 0) }, uSwarmB: { value: new THREE.Vector4(0.5, 0, O2_ORIGIN[1], 0) },
    uSwarmC: { value: new THREE.Vector4(KS.alb0 ?? 0.09, KS.alb1 ?? 0.30, KS.wrap ?? 0.30, 0.07) }, uSwarmD: { value: new THREE.Vector4(KS.mist0 ?? 0.55, KS.mist1 ?? 1.25, 0.28, KS.grain ?? 0.34) },
    tSwSh0: { value: null }, tSwSh1: { value: null }, uSwShM0: { value: new THREE.Matrix4() }, uSwShM1: { value: new THREE.Matrix4() }, uSwShP: { value: new THREE.Vector4(0.12, 10, 0.12, 10) } };
  // THE SHADOWS of the lamps the lens passes (see the head of this file)
  const SH = { on: !!KS.shadow && !String(KS.no || '').split(',').includes('shadow') && !!(rig.engine && rig.engine.renderer && rig.scene), size: 512, layer: 7, near: 0.12, rts: [], cams: [], ready: false, hide: [], used: 0, drawn: 0 };
  function shadowReady() { SH.ready = true; const r = rig.engine.renderer, big = (rig.engine.height || 1080) > 1200 ? 2 : 1;
    for (let k = 0; k < 2; k++) { const rt = new THREE.WebGLRenderTarget(SH.size * big, SH.size * big, { depthBuffer: true, depthTexture: new THREE.DepthTexture(SH.size * big, SH.size * big, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
      const c = new THREE.PerspectiveCamera(60, 1, SH.near, 12); c.layers.set(SH.layer); SH.rts.push(rt); SH.cams.push(c); }
    U.tSwSh0.value = SH.rts[0].depthTexture; U.tSwSh1.value = SH.rts[1].depthTexture;
    // what may throw a shadow: this system's own bodies, and the meshes of the systems whose things stand in a cone; never a mesh that draws by itself, or one that is clear
    const own = o => Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') || Object.prototype.hasOwnProperty.call(o, 'onAfterRender'), clear = o => { const m = Array.isArray(o.material) ? o.material : [o.material]; return m.some(x => x && x.transparent && !(x.alphaTest > 0) && x.depthWrite === false); };
    let n = 0; for (const g of [rig.swarm && rig.swarm.group, rig.city && rig.city.group, rig.wire && rig.wire.group, rig.apron && rig.apron.group].concat(SH.groups || [])) { if (!g) continue; g.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints) || own(o) || clear(o) || SH.hide.includes(o)) return; o.layers.enable(SH.layer); n++; }); }
    let nl = 0; rig.scene.traverse(o => { if (o.isLight) { o.layers.enable(SH.layer); nl++; } });
    console.log(`[open2] swarm: shadows in the light of the lamps the lens passes: ${n} meshes may throw one (layer ${SH.layer}); ${nl} lights of the place see that layer too`); }
  /** draw the depth maps of the (at most two) hero lamps that are nearest the lens; -> nothing. Each such lamp's slot gets sh = 1 or 2. */
  const _w = new THREE.Vector3(), _t = new THREE.Vector3();
  function shadows() { for (const L of slots) L.sh = 0; if (!SH.on) return; const cam = rig.engine.camera, cand = [];
    slots.forEach((L, id) => { if (!L.on || !L.hero || L.noCone || L.omni || !(L.level > 0.05)) return; const d = Math.hypot(L.pos[0] + O2_ORIGIN[0] - cam.position.x, L.pos[1] + O2_ORIGIN[1] - cam.position.y, L.pos[2] + O2_ORIGIN[2] - cam.position.z); if (d < 45) cand.push([d, L]); });
    if (!cand.length) return; cand.sort((a, b) => a[0] - b[0]); if (!SH.ready) shadowReady();
    const r = rig.engine.renderer, rt0 = r.getRenderTarget(), au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate, ac = r.autoClear, vis = SH.hide.map(o => o.visible); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.autoClear = true; SH.hide.forEach(o => { o.visible = false; });
    cand.slice(0, 2).forEach(([, L], k) => { const c = SH.cams[k]; c.position.set(L.pos[0] + O2_ORIGIN[0], L.pos[1] + O2_ORIGIN[1], L.pos[2] + O2_ORIGIN[2]); _w.set(L.aim[0], L.aim[1], L.aim[2]); c.up.set(Math.abs(_w.y) > 0.9 ? 1 : 0, Math.abs(_w.y) > 0.9 ? 0 : 1, 0); c.lookAt(_t.copy(c.position).add(_w));
      c.fov = Math.min(2 * L.half * 57.2958 * 1.06, 150); c.far = L.range + 0.6; c.updateProjectionMatrix(); c.updateMatrixWorld(true); r.setRenderTarget(SH.rts[k]); r.render(rig.scene, c);
      (k ? U.uSwShM1 : U.uSwShM0).value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (k) { U.uSwShP.value.z = c.near; U.uSwShP.value.w = c.far; } else { U.uSwShP.value.x = c.near; U.uSwShP.value.y = c.far; } L.sh = k + 1; SH.drawn++; });
    SH.hide.forEach((o, i) => { o.visible = vis[i]; }); r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; r.autoClear = ac; r.setRenderTarget(rt0); SH.used = Math.max(SH.used, Math.min(cand.length, 2)); }
  // (the light's colours: peak 1; the levels are in the rows)
  const COLD = [0.78, 0.88, 1.0], WARM = [1.0, 0.62, 0.27], slots = [], groups = [0, 1].map(w => ({ warm: w, ids: [] }));
  const add = warm => { const id = slots.length; if (id >= max) throw new Error('swarm volumes: more than ' + max + ' lamps'); slots.push({ on: false, warm: warm ? 1 : 0 }); groups[warm ? 1 : 0].ids.push(id); return id; };
  let meshes = [];
  // one hull a lamp: two rings of eight (behind the head, and at the end of its reach) and a card for when the lens is inside it
  function build() { meshes = groups.filter(g => g.ids.length).map(g => { const n = g.ids.length, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * VERTS * 3), uv = new Float32Array(n * VERTS * 2), idx = [];
      g.ids.forEach((id, k) => { const o = k * VERTS; for (let v = 0; v < VERTS; v++) uv[(o + v) * 2] = id;
        for (let s = 0; s < SIDES; s++) { const s1 = (s + 1) % SIDES, B0 = o + s, B1 = o + s1, F0 = o + SIDES + s, F1 = o + SIDES + s1; idx.push(B0, F1, F0, B0, B1, F1); }
        for (let s = 1; s < SIDES - 1; s++) idx.push(o, o + s + 1, o + s, o + SIDES, o + SIDES + s, o + SIDES + s + 1);
        const Q = o + 2 * SIDES; idx.push(Q, Q + 1, Q + 2, Q, Q + 2, Q + 3); });
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
      const c = g.warm ? WARM : COLD, mat = lateMaterial({ color: c, body: BODY, soft: 0.001, haze: true, uniforms: U, side: THREE.FrontSide });
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.name = 'open2-swarm-light-' + (g.warm ? 'warm' : 'cold'); g.mesh = m; g.pos = pos; if (rig.late) rig.late.add(m); return m; }); }
  const set = (id, o) => { Object.assign(slots[id], o, { on: true }); };
  const off = id => { slots[id].on = false; };
  const D = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), A = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), RT = new THREE.Vector3(1, 0, 0), cs = [], sn = [];
  for (let s = 0; s < SIDES; s++) { cs.push(Math.cos(2 * Math.PI * s / SIDES)); sn.push(Math.sin(2 * Math.PI * s / SIDES)); }
  const kc = 1 / Math.cos(Math.PI / SIDES), KAIR = 0.0024, KSURF = 1 / Math.PI;      // (the mist's scattering x its phase for one candela: BIBLE.md has the units; a matt surface)
  /** every sub-frame, after every set(): the rows and the hulls */
  function update(ctx, f, shown = true) { if (!meshes.length) build(); const cam = rig.engine.camera, lens = rig.engine.lens; if (shown) shadows(); else for (const L of slots) L.sh = 0;      // (a place that leaves this system out draws no map for it)
    U.tSwarmScene.value = ctx.sceneTexture; U.uSwarmB.value.x = ctx.rand ? ctx.rand(210) : 0.5; U.uSwarmA.value.w = ctx.ts ?? 0;
    X.set(1, 0, 0).applyQuaternion(cam.quaternion); Y.set(0, 1, 0).applyQuaternion(cam.quaternion); Z.set(0, 0, -1).applyQuaternion(cam.quaternion); C.copy(cam.position).sub(P.fromArray(O2_ORIGIN));
    const near = cam.near, tanV = Math.tan(rig.engine.fovFor(lens.focal) * Math.PI / 360), qd = Math.max(near * 2.2, 0.08), qh = qd * tanV * 1.7, qw = qh * cam.aspect, margin = qd + 0.25;      // (the card stands 8 cm before the lens, or more: nearer, a float's own step would bend the rays)
    for (const g of groups) { if (!g.mesh) continue; const pos = g.pos;
      g.ids.forEach((id, k) => { const L = slots[id], o = k * VERTS * 3, r = id * 16;
        if (!L.on || !(L.level > 0.002)) { for (let v = 0; v < VERTS * 3; v++) pos[o + v] = 0; data[r + 9] = data[r + 10] = data[r + 11] = 0; return; }
        const half = L.omni ? Math.PI : L.half, R = L.range, Rb = L.ballR || 1.2, cd = L.cd * L.level;
        A.fromArray(L.pos); D.fromArray(L.aim);
        data[r] = A.x + O2_ORIGIN[0]; data[r + 1] = A.y + O2_ORIGIN[1]; data[r + 2] = A.z + O2_ORIGIN[2]; data[r + 3] = R;
        data[r + 4] = D.x; data[r + 5] = D.y; data[r + 6] = D.z; data[r + 7] = Math.cos(half);
        data[r + 8] = Math.cos(half * (L.inner ?? 0.34)); data[r + 9] = L.noCone ? 0 : cd * KAIR * (L.air ?? 1); data[r + 10] = L.noCone && !L.omni ? 0 : cd * KSURF * (L.surf ?? 1); data[r + 11] = cd * (L.ball ?? 0.035) * KAIR;
        data[r + 12] = L.sh || 0; data[r + 13] = 0; data[r + 14] = L.omni ? 1 : 0; data[r + 15] = Rb;
        // the hull: from Rb behind the head to the end of its reach; wide enough for the ball at one end and the cone at the other
        const back = L.omni ? R : Rb, rb = (L.omni ? R : Rb) * kc * 1.05, rf = L.omni ? rb : L.noCone ? rb : Math.max((R * Math.tan(Math.min(half, 1.2)) + 0.15) * kc, rb), len = L.noCone && !L.omni ? Rb : R;
        T1.crossVectors(D, Math.abs(D.y) > 0.9 ? RT : UP).normalize(); T2.crossVectors(D, T1);
        // is the lens inside it (or nearly)?
        P.copy(C).sub(A); const s = P.dot(D), rho = Math.sqrt(Math.max(P.lengthSq() - s * s, 0)), rs = rb + (rf - rb) * Math.min(Math.max((s + back) / (len + back), 0), 1);
        if (s > -back - margin && s < len + margin && rho < rs + margin) {
          for (let v = 0; v < 2 * SIDES * 3; v++) pos[o + v] = 0;
          const q = o + 2 * SIDES * 3; let j = 0; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.copy(C).addScaledVector(Z, qd).addScaledVector(X, a * qw).addScaledVector(Y, b * qh); pos[q + j++] = P.x; pos[q + j++] = P.y; pos[q + j++] = P.z; }
        } else { for (let k2 = 0; k2 < SIDES; k2++) { P.copy(A).addScaledVector(D, -back).addScaledVector(T1, rb * cs[k2]).addScaledVector(T2, rb * sn[k2]); P.toArray(pos, o + k2 * 3); P.copy(A).addScaledVector(D, len).addScaledVector(T1, rf * cs[k2]).addScaledVector(T2, rf * sn[k2]); P.toArray(pos, o + (SIDES + k2) * 3); }
          for (let v = 2 * SIDES * 3; v < VERTS * 3; v++) pos[o + v] = 0; } });
      g.mesh.geometry.attributes.position.needsUpdate = true; }
    tex.needsUpdate = true; }
  return { add, set, off, update, uniforms: U, get meshes() { return meshes; }, shadow: SH, stats: () => ({ lamps: slots.length, drawCalls: groups.filter(g => g.ids.length).length, triangles: slots.length * (SIDES * 4 - 2), textures: [['swarm-lamps', 4, max]].concat(SH.on ? [['swarm-shadow-0 (depth)', SH.size, SH.size], ['swarm-shadow-1 (depth)', SH.size, SH.size]] : []), shadowMaps: SH.on ? 2 : 0 }) };
}
