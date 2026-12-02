/* mast/glow.js (v11 boardlight, 1 Dec 2026). WHAT THE SCREENS DO TO THE CITY: the canyon of screens as a place lit by giant screens.
   Comments in this file are block comments only.

   createGlow(P, { group, late, far, ST }) -> { mesh, leds, stats() }      (async; P: api.js; group / late: the mast's; far: createFarCity's; ST: () => the mast's read state)
   Mounted by ONE line of mast.js (after the far city is made). Nothing else calls it: it sets its own uniforms in onBeforeRender, every sub-frame.

   ONE LATE PASS over the whole frame (a thing of light: added after the haze, like late.js's). It reads the scene's depth, finds every surface's place and the way it
   faces (from the depth's own slope), and for EVERY SCREEN (mast/boards.js SCREENS when that file is there; otherwise the meshes named holo-mast-screen-N; plus the
   main board while it plays) adds:
     THE AIR       the screen's light in the wet air between the lens and whatever stands behind (the closed form of a light's in-scatter along the ray, forward of the
                   screen only), with the rain's streaks in it;
     THE POOL      its light on every surface that faces it: the tower face round it, the roofs and the street below (an area light's fall-off from the nearest point
                   of the screen);
     THE MIRROR    the screen itself, mirrored: in the wet ground (puddles sharp, damp ground stretched and broken by ripples) and in the towers' faces (pane by pane:
                   each pane a little out of true, some panes glass and some not).
   The colour is the clip's own: the pool and the air take the still's mean (api.js uHoloMean: every screen shows the same still, so the canyon flickers as one),
   the mirror samples the clip's texture itself at a low mip through the screen's own crop.
   THE LAW OF THE HEAD: everything here is taken down round the gold figure while it stands (`guard`): nothing of this pass is a disc or bar behind its head.
   THE LED: one sheet 7 cm before every flat city screen that MULTIPLIES what is under it: module seams, each module's own level, single diodes when the lens is
   near enough (box-filtered by the pixel's footprint: from afar it is exactly 1, so the far picture does not change and nothing shimmers).
   Switches (holo.<name>): boardGlow (0 = none of this), glowAir, glowPool, glowMirror, glowLed (levels, x), glowGuard (0 .. 1). */
import * as THREE from 'three';
import { LATE } from '../../late.js';
import { MAN_O } from '../act/score.js';

const MAXN = 72;      /* v11 boardlight2 */
const FRAG = /* glsl */`
#define MAXN ${MAXN}
uniform sampler2D tLateDepth, tClip; uniform vec2 uLateRes, uLateProj, uGP; uniform vec4 uLateHaze; uniform mat4 uGInv; uniform vec3 uCam;
uniform vec4 uA[MAXN], uB[MAXN], uC[MAXN]; uniform vec3 uD[MAXN]; uniform int uN; uniform vec4 uK, uGuard; uniform float uAspect, uHasClip;
varying vec2 vN;
float lin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
vec3 relAt(vec2 fc) { vec2 uv = fc / uLateRes; float L = lin(texture2D(tLateDepth, uv).x); vec2 q = uv * 2.0 - 1.0; return mat3(uGInv) * vec3(q.x * L * uGP.x, q.y * L * uGP.y, -L); }
float gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  if (uN < 1) discard;      /* v11 boardlight3: (outside the hologram's scene: nothing) */
  vec2 fc = gl_FragCoord.xy; float L = lin(texture2D(tLateDepth, fc / uLateRes).x); bool sky = !(L > 0.0) || L > 6000.0;
  vec3 vv = vec3(vN.x * uGP.x, vN.y * uGP.y, -1.0), rd = normalize(mat3(uGInv) * vv); float T = sky ? 3000.0 : L * length(vv);
  vec3 P = rd * T, n = vec3(0.0, 1.0, 0.0), nb = n; float mirror = 0.0, F = 0.0, sx = 0.1, sy = 0.15, brk = 1.0, F0 = 0.04; vec3 R = rd;      /* v11 boardlight2: (sx, sy: how far the mirrored screen is smeared past its own edges, in half sizes; brk: its break-up) */
  if (!sky) { vec3 a = relAt(fc + vec2(2.0, 0.0)) - P, b = P - relAt(fc - vec2(2.0, 0.0)), c = relAt(fc + vec2(0.0, 2.0)) - P, e = P - relAt(fc - vec2(0.0, 2.0));
    vec3 dx = dot(a, a) < dot(b, b) ? a : b, dy = dot(c, c) < dot(e, e) ? c : e, nn = cross(dx, dy); float nl = length(nn); n = nl > 1e-9 ? nn / nl : -rd; if (dot(n, rd) > 0.0) n = -n;
    vec3 Pw = P + uCam; nb = n; mirror = 0.2;
    if (n.y > 0.75) { float pud = smoothstep(0.42, 0.60, gn(Pw.xz * 0.031) * 0.65 + gn(Pw.xz * 0.11 + 4.0) * 0.35); vec2 rip = vec2(gn(Pw.xz * 0.8 + uK.w * 0.7), gn(Pw.xz * 0.8 + 7.3 - uK.w * 0.6)) - 0.5 + 0.6 * (vec2(gn(Pw.xz * 0.17), gn(Pw.xz * 0.17 + 5.1)) - 0.5);
      nb = normalize(n + vec3(rip.x, 0.0, rip.y) * mix(0.10, 0.025, pud)); mirror = mix(0.9, 1.7, pud); sy = mix(2.6, 0.5, pud); sx = mix(0.22, 0.06, pud); F0 = 0.10;
      brk = mix(0.35 + 0.9 * gn(Pw.xz * vec2(0.9, 0.9)) * gn(Pw.xz * 0.23 + 2.0) * 2.0, 1.0, pud); }
    else if (abs(n.y) < 0.35) { vec3 tw = normalize(cross(vec3(0.0, 1.0, 0.0), n)); vec2 cell = floor(vec2(dot(Pw, tw) / 3.2, Pw.y / 3.6)); float hs = gh(cell);
      nb = normalize(n + tw * (gh(cell + 3.1) - 0.5) * 0.022 + vec3(0.0, 1.0, 0.0) * (gh(cell + 9.7) - 0.5) * 0.016); mirror = 0.40 + 0.25 * step(0.38, hs);      /* (look 1: at 0.07 / 0.05 and 0.3 | 1 the panes were a mosaic of blocks, not glass) */ sx = 0.12; sy = 0.35; F0 = 0.11; brk = 0.75 + 0.5 * gh(cell + 1.7); }
    F = F0 + (1.0 - F0) * pow(1.0 - max(dot(-rd, nb), 0.0), 5.0); R = reflect(rd, nb); }
  vec3 air = vec3(0.0), surf = vec3(0.0), mir = vec3(0.0); float keep = 1.0, onS = 0.0;
  for (int i = 0; i < MAXN; i++) { if (i >= uN) break;
    vec3 c = uA[i].xyz, nr = vec3(uB[i].x, 0.0, uB[i].y), rt = vec3(nr.z, 0.0, -nr.x), col = uD[i]; float hw = uA[i].w, hh = uB[i].z, lv = uB[i].w, A = 4.0 * hw * hh;
    /* the air */
    float sA = sqrt(A), r0 = 0.22 * sA; vec3 q = c + nr * r0; float b = dot(q, rd), h = sqrt(max(dot(q, q) - b * b, 0.0) + r0 * r0), I = (atan((T - b) / h) + atan(b / h)) / h * exp(-h / (2.2 * sA));      /* v11 boardlight2: (a volume before the screen, not a veil over the frame) */
    vec3 pc = rd * clamp(b, 0.0, T) - c, eP = rd * T - c; float fr = smoothstep(-0.2, 0.55, dot(pc, nr) / (length(pc) + 1.0));
    /* (the screen's own picture stays clean: a ray that ends on this screen takes a sixth of its air) */ float own = (!sky && abs(dot(eP, nr)) < 2.0 && abs(dot(eP, rt)) < hw + 1.0 && abs(eP.y) < hh + 1.0) ? 0.16 : 1.0; air += col * (A * I * fr * own);
    if (!sky) { vec3 dP = P - c; float su = dot(dP, rt), sv = dP.y, sn = dot(dP, nr);
      /* the pool */
      vec3 Lv = rt * (clamp(su, -hw, hw) - su) + vec3(0.0, clamp(sv, -hh, hh) - sv, 0.0) - nr * sn; float d2 = dot(Lv, Lv);
      if (d2 > 6.0) { vec3 ld = Lv * inversesqrt(d2); float cs = max(dot(-ld, nr), 0.0) * 0.8 + 0.2 * step(-3.0, sn), cr = max(dot(n, ld), 0.0) * 0.85 + 0.15; surf += col * (uK.y * A * cs * cr / (3.1416 * (d2 + 0.35 * A)));
        /* v11 boardlight2: ITS OWN BUILDING. The face it hangs on, lit with falloff from the screen's edge (more below it: the wet face carries it down); what stands proud of that face takes more, what is recessed less */
        float co = dot(n, nr), e = sqrt(d2), rl = 0.5 * min(hw, hh) + 5.0;
        if (sn > -9.0 && sn < 3.0 && co > 0.5) surf += col * (uK.y * 0.95 * exp(-e / rl) * (0.30 + 0.70 * smoothstep(-5.0, 0.6, sn)) * (sv < -hh ? 1.5 : 1.0));
        /* CONTACT: ledges, piers and reveals near the screen (faces that are not the wall's own) catch it by their true angle: lit on the screen's side, dark on the other */
        else if (e < 3.0 * rl && sn > -9.0) surf += col * (uK.y * 3.4 * max(dot(n, ld), 0.0) * exp(-e / (0.6 * rl))); }
      /* the mirror */
      float dn = dot(R, nr); if (dn < -0.02 && sn > 0.6) { float t = -sn / dn; vec3 hp = dP + R * t; vec2 q2 = vec2(dot(hp, rt) / hw, hp.y / hh), aq = abs(q2);
        float m = (1.0 - smoothstep(0.94, 1.0 + sx, aq.x)) * (aq.y < 1.0 ? 1.0 : exp(-(aq.y - 1.0) / sy));      /* v11 boardlight2: (smeared past the screen's top and foot: the long streak of a light in a wet street) */
        if (m > 0.004) { vec2 qc = clamp(q2, -1.0, 1.0); vec3 tc = lv > 0.0 && uHasClip > 0.5 ? textureLod(tClip, uC[i].xy + qc * 0.5 * uC[i].zw, 2.0 + 2.0 * min(1.0, max(aq.y - 1.0, 0.0))).rgb * (0.85 * lv) : col; mir += tc * (F * mirror * m * brk * uK.z); } }
      /* (nothing is mirrored in the main board's own plane or in what stands up to 14 m behind it: that is behind the gold figure) */ if (i == uN - 1 && abs(su) < hw + 1.0 && abs(sv) < hh + 1.0 && sn > -14.0 && sn < 1.5) keep = 0.0;
      /* (a screen's own face is a light, not a mirror: nothing is mirrored in it and it takes a quarter of the others' pools: its picture stays clean) */ if (abs(sn) < 1.2 && abs(su) < hw + 0.5 && abs(sv) < hh + 0.5) onS = 1.0; } }
  surf = surf * (1.0 - 0.75 * onS) + mir * keep * (1.0 - onS);
  float streak = pow(gn(vec2(fc.x / uLateRes.y * 420.0, fc.y / uLateRes.y * 7.0 + uK.w * 26.0)), 5.0) * 0.7 + 0.25 * gn(vec2(fc.x / uLateRes.y * 3.0 + uK.w * 0.05, fc.y / uLateRes.y * 2.0));
  vec3 o = air * uK.x * (0.85 + streak) + surf * exp(-T / 1600.0);
  vec2 g = (vN - uGuard.xy) * vec2(uAspect, 1.0) / vec2(uGuard.z * 0.62, uGuard.z); o *= 1.0 - uGuard.w * exp(-dot(g, g));
  o = o / (1.0 + max(o.r, max(o.g, o.b)) * 0.22);      /* (a shoulder: a thing of light in the air is never white) */
  gl_FragColor = vec4(o * uLateHaze.w, 0.0); }`;

const LED_FRAG = /* glsl */`uniform vec2 uSize; uniform float uLed; varying vec2 vUv;
float lh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cover(float x, float w, float px) { float a = x - 0.5 * px, b = x + 0.5 * px; return clamp(((floor(b) * w + min(fract(b), w)) - (floor(a) * w + min(fract(a), w))) / max(px, 1e-4), 0.0, 1.0); }
void main() { vec2 m = vUv * uSize, md = m / vec2(2.0, 1.5), pw = fwidth(md); float far = smoothstep(0.35, 1.6, max(pw.x, pw.y));
  float seam = max(cover(md.x, 0.035, pw.x), cover(md.y, 0.045, pw.y)), lvl = mix(0.93 + 0.14 * lh(floor(md)), 1.0, far);
  vec2 dp = m / 0.24, dw = fwidth(dp); float lit = (1.0 - cover(dp.x, 0.30, dw.x)) * (1.0 - cover(dp.y, 0.30, dw.y));      /* (a diode's share of its pitch: 0.7 x 0.7; from afar exactly 0.49) */
  float k = lvl * (1.0 - 0.55 * seam * (1.0 - far)) * lit / 0.49; gl_FragColor = vec4(vec3(mix(1.0, k, uLed)), 1.0); }`;

export async function createGlow(P, { group, late, far = null, ST = () => ({}) } = {}) {
  const { HOLO, K = {}, U } = P; let list = null, CLIPU = null, from = 'meshes', CANYON = null;      /* v11 boardlight3: CANYON.on (mast/boards.js; city.js sets it each sub-frame): false outside the hologram's own scene: NOTHING of this file is drawn then */
  try { const B = await import('./boards.js'); if (B && B.CANYON) CANYON = B.CANYON; if (B && Array.isArray(B.SCREENS) && B.SCREENS.length) { list = B.SCREENS; CLIPU = B.CLIP || null; from = 'boards.js'; } } catch (e) { /* (boards.js is the boards builder's: without it the screens' meshes are read) */ }
  /* every screen as { c: Vector3 (O2 metres), n: [nx, nz], hw, hh, level, crop, clip (it shows the clip), flat } */
  const scr = [], cropOf = (w, h) => { const sa = w / h, ca = 16 / 9, sp = sa < ca ? [sa / ca, 1] : [1, ca / sa], cl2 = (v, a, b) => Math.min(b, Math.max(a, v)); return [cl2(0.55, 0.5 * sp[0], 1 - 0.5 * sp[0]), cl2(0.56, 0.5 * sp[1], 1 - 0.5 * sp[1]), sp[0], sp[1]]; };
  const seen = new Set(); if (list) for (const s of list) { if (scr.length >= MAXN - 1) break; if (s.id !== undefined) { if (seen.has(s.id)) continue; seen.add(s.id); } scr.push({ c: new THREE.Vector3(s.p[0], s.p[1], s.p[2]), n: [s.n[0], s.n[2]], hw: s.w / 2, hh: s.h / 2, level: s.level ?? 6, crop: s.crop || cropOf(s.w, s.h), clip: true, curve: s.curve > 0 ? s.curve : 0, flat: true, cold: [0.26, 0.28, 0.60] }); }
  else if (far && far.group) far.group.traverse(o => { if (!/^holo-mast-screen-\d+$/.test(o.name || '') || scr.length >= MAXN - 1) return; const gp = o.geometry && o.geometry.parameters, us = o.material && o.material.uniforms; if (!gp || !us || !us.uScr) return;
    const kind = us.uScr.value.y; scr.push({ c: o.position.clone(), n: [Math.sin(o.rotation.y), Math.cos(o.rotation.y)], hw: gp.width / 2, hh: gp.height / 2, level: us.uScr.value.w, crop: cropOf(gp.width, gp.height), clip: kind < 6.5, flat: true, cold: [0.26, 0.28, 0.60] }); if (!CLIPU && us.tClip) CLIPU = { tex: us.tClip, on: us.uClipOn }; });
  const main = { c: new THREE.Vector3(HOLO.C[0], HOLO.C[1], HOLO.C[2]), n: [HOLO.N[0], HOLO.N[2]], hw: HOLO.W / 2, hh: HOLO.H / 2, level: 0, crop: [0.5, 0.5, 1, 1], clip: true, main: true }; scr.push(main);

  const N = scr.length, v4 = () => Array.from({ length: MAXN }, () => new THREE.Vector4()), GU = { tLateDepth: LATE.uniforms.tLateDepth, uLateRes: LATE.uniforms.uLateRes, uLateProj: LATE.uniforms.uLateProj, uLateHaze: LATE.uniforms.uLateHaze,
    tClip: { value: null }, uHasClip: { value: 0 }, uGInv: { value: new THREE.Matrix4() }, uGP: { value: new THREE.Vector2(1, 1) }, uCam: { value: new THREE.Vector3() }, uA: { value: v4() }, uB: { value: v4() }, uC: { value: v4() },
    uD: { value: Array.from({ length: MAXN }, () => new THREE.Vector3()) }, uN: { value: N }, uK: { value: new THREE.Vector4() }, uGuard: { value: new THREE.Vector4(0, 0, 1, 0) }, uAspect: { value: 16 / 9 } };
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: GU, depthTest: false, depthWrite: false, transparent: true, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: FRAG }));
  mesh.frustumCulled = false; mesh.name = 'holo-mast-glow'; mesh.renderOrder = -5; late.add(mesh);
  const AIR = (K.glowAir ?? 1) * 1.8e-4 /* v11 boardlight2: (the air is local now: exp(-h / 2.2 sqrt(A))) */, POOL = (K.glowPool ?? 0.6 /* director 1 Dec 14:45: the merged canyon made the flanks beige and the night thin: stepped back (the builder's own knobs) */) * 0.20, MIR = (K.glowMirror ?? 0.4 /* director: as above */) * 2.0, GUARD = K.glowGuard ?? 0.8, _w = new THREE.Vector3(), _h = new THREE.Vector3(), _m3 = new THREE.Matrix3();
  const canyonOn = () => !CANYON || !!CANYON.on;
  mesh.onBeforeRender = (r, s, cam) => { if (!canyonOn()) { GU.uN.value = 0; GU.uGuard.value.set(0, 0, 1, 0); return; } GU.uN.value = N; /* v11 boardlight3 */ const st = ST() || {}, mw = group.matrixWorld, cp = cam.matrixWorld.elements, pe = cam.projectionMatrix.elements, mean = U.uHoloMean.value, gain = U.uHoloGain ? U.uHoloGain.value : 5.3;
    GU.uGInv.value.copy(cam.matrixWorld); GU.uGP.value.set(1 / pe[0], 1 / pe[5]); GU.uAspect.value = pe[5] / pe[0]; GU.uCam.value.set(cp[12] % 4096, cp[13], cp[14] % 4096);
    const tex = (CLIPU && CLIPU.tex.value) || (U.tHoloC && U.tHoloC.value) || null, clipOn = tex && (!CLIPU || !CLIPU.on || CLIPU.on.value > 0.5); GU.tClip.value = tex; GU.uHasClip.value = tex ? 1 : 0;
    main.level = gain * 0.35 * Math.max(0, Math.min(1, st.board ?? 0)) * Math.max(0, Math.min(1, st.face ?? 1));
    _m3.setFromMatrix4(mw);
    for (let i = 0; i < N; i++) { const q = scr[i]; _w.copy(q.c).applyMatrix4(mw); _h.set(q.n[0], 0, q.n[1]).applyMatrix3(_m3).normalize();
      GU.uA.value[i].set(_w.x - cp[12], _w.y - cp[13], _w.z - cp[14], q.hw); const cl = q.clip && (q.main || clipOn); GU.uB.value[i].set(_h.x, _h.z, q.hh, cl ? q.level : -1); GU.uC.value[i].set(q.crop[0], q.crop[1], q.crop[2], q.crop[3]);
      if (cl) GU.uD.value[i].set(mean.r, mean.g, mean.b).multiplyScalar(0.85 * q.level); else GU.uD.value[i].set(q.cold[0], q.cold[1], q.cold[2]).multiplyScalar(0.5 * q.level); }
    GU.uK.value.set(AIR, POOL, MIR, U.uHoloTime ? U.uHoloTime.value : 0);
    /* the guard round the gold figure: its middle 22 m under the head, 46 m of half height, while it stands (the mast's `lean` is act's morph: 0 flat .. 1 free) */
    const on = Math.max(0, Math.min(1, (st.lean ?? 0) * 3)) * (1 - Math.max(0, Math.min(1, st.out ?? 0)));
    _w.set(MAN_O[0], MAN_O[1] - 22, MAN_O[2]).applyMatrix4(mw).applyMatrix4(cam.matrixWorldInverse); const z = -_w.z;
    if (z > 1 && on > 0) GU.uGuard.value.set(_w.x * pe[0] / z, _w.y * pe[5] / z, Math.max(0.25, 46 * pe[5] / z), GUARD * on); else GU.uGuard.value.set(0, 0, 1, 0); };

  /* THE LED: a multiplying sheet before every flat city screen */
  const leds = [], LED = K.glowLed ?? 1;
  if (LED > 0) for (const q of scr) { if (q.main) continue; let lg; if (q.curve) { const th = q.hw * 2 / q.curve; lg = new THREE.CylinderGeometry(q.curve + 0.07, q.curve + 0.07, q.hh * 2, 24, 1, true, -th / 2, th); lg.translate(0, 0, -q.curve - 0.07); } else lg = new THREE.PlaneGeometry(q.hw * 2, q.hh * 2);      /* v11 boardlight2: (curved ones and ribbons too) */
    const m = new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: { uSize: { value: new THREE.Vector2(q.hw * 2, q.hh * 2) }, uLed: { value: 0 } }, fog: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: LED_FRAG }));
    m.position.set(q.c.x + q.n[0] * 0.07, q.c.y, q.c.z + q.n[1] * 0.07); m.rotation.y = Math.atan2(q.n[0], q.n[1]); m.frustumCulled = false; m.name = 'holo-mast-glow-led'; m.renderOrder = 2; m.onBeforeRender = () => { m.material.uniforms.uLed.value = canyonOn() ? Math.min(1, LED) : 0; }; /* v11 boardlight3 */ group.add(m); leds.push(m); }
  console.log(`[holo] glow: ${N} screens (from ${from}), ${leds.length} LED sheets`);
  return { mesh, leds, stats: () => ({ screens: N, from, leds: leds.length }) }; }
