// figure.js (v11 holo; THE FIGURE BUILDER'S FILE). ROUND 3 OF THE SWARM (1 Dec 07:00; BRIEF.md "ROUNDS 3 AND 4", CRITICS_R2.md). Notes: lab/v11/holo/figure/README.md.
// createFigure(P) -> { group, late, update(S), stats }. P and S: api.js. Round 2's file: lab/v11/holo/figure/work/figure_r2_backup.js.
// THE METHOD OF ROUND 2 STANDS: the head is A HULL FROM THE OWNER'S OWN TURN CLIP (tools/hull.py), neck and chest a plain slim form (sculpt.py); THE FACE IS THE TALKING
//   CLIP'S LUMINANCE AS LIGHT on the hull's front (the body stands on the pyramid's rays, so a point's clip pixel is its own picture uv): no skin colour, no room, no print.
// WHAT IS NEW IN ROUND 3:
//   1 HAIR IS A MASS WITH A HAIRLINE: on the front the clip's own dark above the brows IS the hair (his real hairline, his own quiff); on the sides and back the hull's
//     hair in locks and strands; DARK AND DENSE (it hides the sky), with a thin sheen at its edge. The face's light now runs round to 75 degrees from the filming axis.
//   2 THE LIMBS ARE THE CLIP'S OWN: arms and hands that gesture, and THE ARM THAT POINTS, are the speaker's own (strip B: pack.py limbs(): skin inside his matte):
//     a sheet of light standing before the chest where the hands speak and in the shoulder's plane where the arm goes out. The sculpted arm is NOT drawn any more.
//   3 THE BODY: a neckline as a hair of light, a soft fall of cloth, and A LOWER EDGE THAT DISSOLVES into falling streaks (the picture's lowest 30 %).
//   4 SUBSTANCE: dense at the core (head 0.97, cloth 0.9: the skyline does not read through him), translucent only at the rim; strata of light (0.55 m apart, a whisper,
//     gone where finer than two pixels); MOTES on and in the form (two point clouds in the late pass, tested against the scene's depth).
//   5 GOLD IS A CONSTELLATION, NEVER A MASK: as act's front passes, the surface goes to a dark amber veil with a hot rim (no shaded face) and the motes turn gold: many
//     faint, few bright, their brightness the clip's own light: brow, cheekbones, shoulders and the pointing hand are read from them; the arm that stands alone is brightest.
//   6 THE EYES: two small points of light on the open iris (a blink closes them: a lid is not dark).
// The strip assets/intro/d/NNNN.jpg: R the body's matte (hull + limbs), G its relief, B THE CLIP'S LIMBS (it was the speaker's matte: only this file read it).
// NUMBERS (K = ?holo.<name>=, or S.act.<name> from `act`'s score, which wins): relief 0 .. 1 (1)   turn degrees (0)   level (0.95)   gild 0 .. 1   still -1
//   face 0 .. 1 (1)   solid (1)   grey 1 = the hull alone, grey   motes (1: the motes' level)   limbs (1; 0 = no limbs)   strata (1)
import * as THREE from 'three';
import { LATE } from '../late.js';
/* (interleaved gradient noise, moved a prime step every sub-frame) */
const HASH = /* glsl */`uniform float uFigSeed; float figRand(vec2 p) { p += uFigSeed * 5.588238; return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
/* WHAT EVERY ONE OF THE FIGURE'S SHADERS SHARES: the clip's light, the hues, the gold, how much of the body is there. FIGTEX is set by the stage (a vertex shader has no bias) */
const COMMON = /* glsl */`
  uniform float uFigRel, uFigLevel, uFigGild, uFigOff, uFigFace, uFigSolid, uFigGrey, uFigMotes, uFigStrata; uniform vec3 uEye;
  float figH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float figN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(figH(i), figH(i + vec2(1.0, 0.0)), f.x), mix(figH(i + vec2(0.0, 1.0)), figH(i + vec2(1.0, 1.0)), f.x), f.y); }
  float figL(vec2 uv, float b) { return dot(FIGTEX(uv, b).rgb, vec3(0.2126, 0.7152, 0.0722)); }
  /* a log curve from the hair's black (0.0075) to the brow's highlight (0.30): the hair is plainly darker than the skin, the skin keeps its modelling */
  float figGrade(float l) { return pow(clamp(log2(max(l, 1e-4) / 0.0075) / 5.32, 0.0, 1.0), 1.15); }
  float figFace(vec2 uv) { vec2 px = vec2(uHoloSize.y / uHoloSize.x, 1.0); float g0 = figGrade(figL(uv, 0.0));
    float gb = 0.25 * (figGrade(figL(uv + vec2(0.007, 0.0) * px, 2.5)) + figGrade(figL(uv - vec2(0.007, 0.0) * px, 2.5)) + figGrade(figL(uv + vec2(0.0, 0.007), 2.5)) + figGrade(figL(uv - vec2(0.0, 0.007), 2.5)));
    return clamp(g0 + 0.45 * (g0 - gb), 0.0, 1.0); }
  /* THE BODY'S LAW IN BLUE: violet in the lows, Halden's cold blue, a cold white at the top; a darker core where it faces the lens, a rim that falls off */
  vec3 figBlue(float lum, float ndv, float rimK) { ndv = clamp(ndv, 0.0, 1.0); lum = clamp(lum, 0.0, 1.0); float core = mix(1.0, 0.58, pow(clamp(ndv, 0.0, 1.0), 1.4)), rim = (0.55 * pow(1.0 - ndv, 2.0) + 0.45 * pow(1.0 - ndv, 4.5)) * rimK;
    vec3 b = mix(vec3(0.36, 0.15, 0.95) * 0.55, vec3(0.30, 0.58, 1.00), smoothstep(0.02, 0.50, lum)); b = mix(b, vec3(0.70, 0.86, 1.00), 0.40 * smoothstep(0.78, 1.0, lum));
    return b * (0.05 + 1.25 * lum) * core + vec3(0.58, 0.78, 1.00) * rim * 0.50; }
  /* IN GOLD THE SURFACE IS ONLY A VEIL: dark amber, a hot rim; no face is shaded on it (the motes carry him) */
  vec3 figVeil(float ndv, float hot, float rimK) { ndv = clamp(ndv, 0.0, 1.0); float rim = (0.55 * pow(1.0 - ndv, 2.0) + 0.45 * pow(1.0 - ndv, 4.5)) * rimK; return vec3(0.42, 0.13, 0.015) * (0.10 + 0.10 * hot) + vec3(1.00, 0.70, 0.26) * rim * (0.55 + 0.9 * hot); }
  float figGild(vec2 uv) { return smoothstep(0.30, 0.70, max(uFigGild, actGildAt(uv))); }
  /* the lower edge: the picture's lowest 30 % thins away (n: 0 .. 1, what breaks it up) */
  float figLow(vec2 uv, float n) { return smoothstep(0.0, 1.0, (uv.y - 0.03) / 0.27 * 1.5 - 0.5 * n); }
  /* what the score and the picture's edges leave of a point */
  float figThere(vec2 uv) { return smoothstep(0.0, 0.02, uv.x) * smoothstep(0.0, 0.02, 1.0 - uv.x) * smoothstep(0.0, 0.06, uHoloIgn * 1.06 - uv.y) * (1.0 - uHoloOut) * actOwn(uv) * (1.0 - actGone(uv)) * smoothstep(0.0, 0.30, uFigRel * actRise(uv)); }`;
const LATE_FS = /* glsl */`uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj; uniform vec4 uLateHaze; varying vec3 vCol;
  float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
  void main() { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.30) discard;
    vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(vCol * exp(-3.2 * r) * uLateHaze.w, 0.0); }`;
/* a small seeded generator: every farm job must draw the same motes */
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export async function createFigure(P) { const { U, HOLO, K, plan } = P, outer = new THREE.Group(), group = new THREE.Group(), lateOuter = new THREE.Group(), late = new THREE.Group(); outer.name = 'holo-figure'; group.name = 'holo-figure-turned'; outer.add(group); group.matrixAutoUpdate = false;
  lateOuter.name = 'holo-figure-late'; lateOuter.add(late); late.matrixAutoUpdate = false;
  /* (`act` wraps the shared chunk and gives actRise / actOwn / actGone, actGildAt / actHeat, actArm and uActGild, uActT, uActArm. Without it: neutral stand-ins) */
  const hasAct = /float actRise\s*\(/.test(P.GLSL), hasAct2 = /float actGildAt\s*\(/.test(P.GLSL) && /float actHeat\s*\(/.test(P.GLSL), hasArm = /float actArm\s*\(/.test(P.GLSL) && /uActArm/.test(P.GLSL), GLSL = P.GLSL + (hasAct ? '' : /* glsl */`
    uniform float uActGild, uActT; float actRise(vec2 uv) { return 1.0; } float actOwn(vec2 uv) { return 1.0; } float actGone(vec2 uv) { return 0.0; }`) + (hasAct2 ? '' : /* glsl */`
    float actGildAt(vec2 uv) { return smoothstep(0.0, 0.11, uActGild * 1.25 - 0.04 - clamp((0.78 - uv.x) / 0.73, 0.0, 1.0)); }
    float actHeat(vec2 uv) { float x = (uActGild * 1.25 - 0.04 - clamp((0.78 - uv.x) / 0.73, 0.0, 1.0) - 0.05) / 0.045; return uActGild > 0.0 && uActGild < 1.0 ? exp(-x * x) : 0.0; }`) + (hasArm ? '' : /* glsl */`
    uniform float uFigArmAlone; float figArmAlone(vec2 uv) { return 0.0; }`) + (hasArm ? /* glsl */`
    float figArmAlone(vec2 uv) { return uActArm * actArm(uv); }` : '');
  const r = await fetch(HOLO.DIR_D + 'figure.json'); if (!r.ok) throw new Error('no assets/intro/d/figure.json (run lab/v11/holo/tools/sculpt.py, pack.py)'); const J = await r.json();
  if (!J.bust) throw new Error('assets/intro/d/figure.json is the OLD one (no bust): run lab/v11/holo/tools/pack.py');
  const rb = await fetch(HOLO.DIR_D + 'bust.bin'); if (!rb.ok) throw new Error('no assets/intro/d/bust.bin'); const buf = await rb.arrayBuffer();
  const B = J.bust, nv = B.nv, p16 = new Int16Array(buf, B.off.pos, nv * 4), n8 = new Int8Array(buf, B.off.nrm, nv * 4), pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), qs = B.QS / 32767;
  for (let i = 0; i < nv; i++) { pos[i * 3] = p16[i * 4] * qs; pos[i * 3 + 1] = p16[i * 4 + 1] * qs; pos[i * 3 + 2] = p16[i * 4 + 2] * qs; nrm[i * 3] = n8[i * 4] / 127; nrm[i * 3 + 1] = n8[i * 4 + 1] / 127; nrm[i * 3 + 2] = n8[i * 4 + 2] / 127; }
  const wa8 = new Uint8Array(buf.slice(B.off.wa, B.off.wa + nv * 4)), wb8 = new Uint8Array(buf.slice(B.off.wb, B.off.wb + nv * 4)), idx = new Uint32Array(buf.slice(B.off.idx, B.off.idx + B.nt * 12));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aWa', new THREE.BufferAttribute(wa8, 4, true)); g.setAttribute('aWb', new THREE.BufferAttribute(wb8, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const V3 = a => new THREE.Vector3(a[0], a[1], a[2]);
  const FU = { uFigRel: { value: 1 }, uFigSeed: { value: 0 }, uFigLevel: { value: K.level ?? 0.95 }, uFigGild: { value: 0 }, uPose: { value: new THREE.Vector4(HOLO.FACE[0], 0.5, 0.27, 1) }, uPose2: { value: new THREE.Vector4() },
    uFigPitch: { value: J.pitch }, uFigHead0: { value: J.D.head0 }, uNeck: { value: V3(J.neck) }, uEye: { value: V3(J.eye) }, uFigOff: { value: 0 }, uFigFace: { value: 1 }, uFigSolid: { value: 1 }, uFigGrey: { value: K.grey ? 1 : 0 },
    uFigMotes: { value: K.motes ?? 1 }, uFigStrata: { value: K.strata ?? 1 } };
  if (!hasAct) { FU.uActGild = { value: 0 }; FU.uActT = { value: 0 }; } if (!hasArm) FU.uFigArmAlone = { value: 0 };
  /* THE POSE (lab/v11/holo/tools/pack.py pose() is the reference): the head on its neck, at its own size in this still. (No jaw, and the sculpted arm is not drawn) */
  const POSE = /* glsl */`
    uniform float uFigPitch, uFigHead0; uniform vec4 uPose, uPose2; uniform vec3 uNeck; attribute vec4 aWa, aWb;
    vec3 headTurn(vec3 p) { float cp = cos(uFigPitch), sp = sin(uFigPitch), cy = cos(uPose2.w), sy = sin(uPose2.w), cr = cos(uPose2.z), sr = sin(uPose2.z);
      p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy); return vec3(p.x * cr + p.y * sr, -p.x * sr + p.y * cr, p.z); }
    void posed(inout vec3 p, inout vec3 n) { p = mix(p, uNeck + headTurn(p - uNeck) * uPose.w + vec3(uPose2.xy, 0.0), aWa.x); n = normalize(mix(n, headTurn(n), aWa.x)); }
    vec2 uvOf(vec3 p) { return vec2(uPose.x + p.x * uPose.z * uHoloSize.y / uHoloSize.x, uPose.y + p.y * uPose.z); }
    vec3 placed(vec3 p) { vec2 uv = uvOf(p); return holoPoint(uv, (uFigHead0 + p.z * uPose.z * uHoloSize.y) * uFigRel * actRise(uv)); }`;
  const VS = /* glsl */`${GLSL} uniform float uFigRel; ${POSE}
    varying vec3 vW, vNw, vNm, vRest; varying vec2 vUvP; varying vec4 vWa; varying float vCloth;
    void main() { vec3 p = position, n = normal; vRest = position; vWa = aWa; vCloth = aWb.y; posed(p, n); vNm = n; vUvP = uvOf(p);
      /* the pyramid bends space: the normal goes through it as the cross of two tangents */
      vec3 t1 = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(n, t1), w0 = placed(p), w1 = placed(p + 0.006 * t1), w2 = placed(p + 0.006 * t2);
      vec3 nw = cross(w1 - w0, w2 - w0); vNw = mat3(modelMatrix) * (dot(nw, nw) > 1e-12 ? normalize(nw) : normalize(uHoloE - uHoloC));
      vec4 w = modelMatrix * vec4(w0, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      if (aWb.x > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); /* (the sculpted arm: the limbs are the clip's own now) */ }`;
  /* what the body and the limbs' sheet do alike once they know their light: strata, gold, how much is there, the lower edge */
  const FINISH = /* glsl */`
    vec4 figFinish(float lum, float ndv, float dense, vec2 uv, vec3 w, float rimK) {
      /* STRATA: planes of light 0.55 m apart that climb slowly: a whisper, and gone where they would be finer than two pixels (no moire, no stripes at film size) */
      float sy = w.y / 0.55 - uHoloTime * 0.30, sw = fwidth(sy), st = pow(0.5 + 0.5 * cos(6.2832 * sy), 6.0); lum *= 1.0 + 0.20 * uFigStrata * (st - 0.25) * (1.0 - smoothstep(0.22, 0.50, sw));
      float gild = figGild(uv), heat = min(actHeat(uv), 1.0), alone = figArmAlone(uv);
      vec3 c = mix(figBlue(lum, ndv, rimK), figVeil(ndv, alone, rimK), gild);
      c += mix(vec3(0.74, 0.88, 1.00), vec3(1.00, 0.82, 0.46), step(0.001, max(uActGild, uFigGild))) * heat * 0.55;
      float a = dense * (smoothstep(0.0, 0.22, ndv) * 0.55 + 0.45) * uFigSolid;      /* (look 2: at 0.2 the body's edge was thin enough for a dark line beside its own arm) */ a = mix(a, mix(0.62, 0.88, 1.0 - rimK) * (0.55 + 0.45 * smoothstep(0.0, 0.5, ndv)), gild);
      a *= figLow(uv, figN(vec2(uv.x * 260.0, uv.y * 9.0 + uHoloTime * 0.15))) * figThere(uv);
      return vec4(c * uHoloGain * uFigLevel, a); }`;
  const FS = /* glsl */`#define HOLO_FRAGMENT
    #define FIGTEX(uv, b) texture2D(tHoloC, uv, b)
    ${GLSL} ${HASH} ${COMMON} ${FINISH}
    varying vec3 vW, vNw, vNm, vRest; varying vec2 vUvP; varying vec4 vWa; varying float vCloth;
    void main() { vec3 N = normalize(vNw), Vv = normalize(cameraPosition - vW), nm = normalize(vNm); bool back = !gl_FrontFacing; if (back) N = -N;
      float ndv = clamp(dot(N, Vv), 0.0, 1.0), rnd = figRand(gl_FragCoord.xy), hair0 = vWa.w; vec2 uv = vUvP;
      /* THE HULL'S OWN SOFT SHADING (in the form's own frame): a high key from its right, a breath from below */
      float key = pow(clamp(dot(nm, normalize(vec3(-0.45, 0.55, 0.70))) * 0.5 + 0.5, 0.0, 1.0), 1.6), under = pow(clamp(-nm.y * 0.5 + 0.5, 0.0, 1.0), 2.0);
      if (uFigGrey > 0.5) { if (back) discard; gl_FragColor = vec4(vec3(0.03 + 0.55 * key + 0.25 * pow(1.0 - ndv, 3.0)) * uHoloGain * 0.35, 1.0); return; }
      float headw = smoothstep(0.0, 0.11, vRest.y) * (1.0 - vCloth);
      /* THE FACE: the clip's light for this point's own pixel, wherever the surface is within 75 degrees of the filming axis (it fades from 52) */
      float wn = smoothstep(0.26, 0.62, nm.z), wo = 1.0 - smoothstep(40.0, 65.0, uFigOff), wf = wn * wo * uFigFace * (back ? 0.0 : 1.0), lumF = figFace(uv);
      float lumH = (0.20 + 0.50 * key + 0.05 * under) * mix(0.80, 1.0, smoothstep(0.15, 0.85, nm.z));
      /* THE HAIR: on the front the clip's own dark above the brows (the real hairline); round the sides and the back the hull's; the crown is hair whatever the clip says there */
      float hairC = (1.0 - smoothstep(0.20, 0.38, lumF)) * smoothstep(0.70, 0.77, vRest.y), hair = max(mix(hair0, hairC, wf), hair0 * smoothstep(0.87, 0.95, vRest.y));
      float lk = 0.5 + 0.5 * sin(vRest.x * 30.0 + 5.0 * sin(vRest.z * 6.0 + vRest.y * 4.0)), sd = 0.5 + 0.5 * sin(vRest.x * 150.0 + 9.0 * sin(vRest.y * 7.0 + vRest.z * 5.0) + 4.0 * sin(vRest.z * 13.0));
      float lumHair = mix(0.02 + 0.17 * lk * lk + 0.08 * sd * lk, min(lumF, 0.26) * 0.55 + 0.03 * sd, wf) + 0.07 * pow(1.0 - ndv, 3.0);      /* (test 1: at 0.07 .. 0.25 with the rim on it the hair was as light as the skin) */
      float lumHead = mix(mix(lumH, lumF, wf), lumHair, hair);
      /* THE EYES: a point of light on each open iris */
      vec2 de = (vec2(abs(vRest.x), vRest.y) - uEye.xy) / vec2(0.022, 0.016); float glint = exp(-dot(de, de)) * step(0.2, vRest.z) * (1.0 - smoothstep(0.30, 0.55, lumF)) * wf;
      /* BELOW THE CHIN: a plain garment: the neck's skin a little lighter than the cloth, the neckline a hair of light, a soft fall of cloth */
      float fold = sin(vRest.x * 13.0 + 2.2 * sin(vRest.y * 2.6 + 1.0)) * smoothstep(-0.55, -1.2, vRest.y), collar = vCloth * (1.0 - vCloth) * 4.0;
      float lumB = (0.20 + 0.42 * key + 0.05 * under) * mix(0.74, 0.62, vCloth) * (1.0 + 0.12 * fold * vCloth) + 0.08 * collar;
      float lum = clamp(mix(lumB, lumHead, headw) + 0.85 * glint, 0.0, 1.0);
      float dense = mix(mix(0.90, 0.97, headw), 0.97, hair * headw);
      vec4 o = figFinish(lum, ndv, dense, uv, vW, 1.0 - 0.85 * hair * headw); o.rgb += vec3(0.80, 0.92, 1.00) * glint * 0.8 * (1.0 - figGild(uv)) * uHoloGain * uFigLevel;
      if (back) { /* the far inner wall: faint, so the body has an inside */ o.rgb *= 0.30; o.a *= 0.12; rnd = figRand(gl_FragCoord.yx + 17.0); }
      if (o.a <= rnd) discard; gl_FragColor = vec4(o.rgb, 1.0);
      #include <colorspace_fragment>
    }`;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...FU }, vertexShader: VS, fragmentShader: FS, transparent: false, depthWrite: true, depthTest: true, fog: false, toneMapped: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = 'holo-figure-bust'; group.add(mesh);
  /* ---- THE LIMBS: the clip's own arms and hands (strip B), a sheet on the strip's relief (G): before the chest where the hands speak, in the shoulder's plane where the arm points */
  const limbsOn = (K.limbs ?? 1) > 0, LU0 = 0.0, LU1 = 0.86, LV0 = 0.0, LV1 = 0.80; let sheet = null, lpts = null;
  const SHEET_VS = /* glsl */`${GLSL} uniform float uFigRel; varying vec3 vW; varying vec2 vUvP;
    void main() { vec2 uv = position.xy; vUvP = uv; float d = mix(uHoloRelief.x, uHoloRelief.y, textureLod(tHoloD, uv, 0.0).g) * uFigRel * actRise(uv);
      vec4 w = modelMatrix * vec4(holoPoint(uv, d), 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SHEET_FS = /* glsl */`#define HOLO_FRAGMENT
    #define FIGTEX(uv, b) texture2D(tHoloC, uv, b)
    ${GLSL} ${HASH} ${COMMON} ${FINISH}
    varying vec3 vW; varying vec2 vUvP;
    void main() { vec2 uv = vUvP, tx = vec2(1.5 / 640.0, 1.5 / 360.0); /* (five taps: the strip's own pixels stood as steps on the hand's edge in the near view) */ float m = 0.3 * texture2D(tHoloD, uv).b + 0.175 * (texture2D(tHoloD, uv + tx).b + texture2D(tHoloD, uv - tx).b + texture2D(tHoloD, uv + tx * vec2(1.0, -1.0)).b + texture2D(tHoloD, uv - tx * vec2(1.0, -1.0)).b), a0 = smoothstep(0.12, 0.72, m); if (a0 <= 0.0 || uHoloHasD < 0.5) discard;
      /* the limb's own roundness from its mask: 0 at its edge, 1 inside (a rim that falls off, a denser core); its light the clip's, softened (no stripe of a sleeve) */
      vec3 c1 = FIGTEX(uv, 0.5).rgb; float sk = smoothstep(1.12, 1.30, c1.r / max(c1.g, 1e-3)), e = smoothstep(0.30, 0.98, m), ndv = 0.45 + 0.55 * e, lf = mix(figGrade(figL(uv, 3.5)) * 0.8, figFace(uv), sk), lum = clamp(0.16 + 0.66 * lf, 0.0, 0.92);
      vec4 o = figFinish(lum, ndv, 0.95, uv, vW, 0.40 + 0.60 * figArmAlone(uv)); o.a *= a0 * smoothstep(0.06, 0.26, uv.y);      /* (look 1: lit edges drew every limb as an outlined plate; the resting hand was a stump at the foot) */ if (o.a <= figRand(gl_FragCoord.xy + 31.0)) discard; gl_FragColor = vec4(o.rgb, 1.0);
      #include <colorspace_fragment>
    }`;
  if (limbsOn) { const GX = 300, GY = 190, sp = new Float32Array((GX + 1) * (GY + 1) * 3), si = new Uint32Array(GX * GY * 6); let k = 0;
    for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { sp[k++] = LU0 + (LU1 - LU0) * i / GX; sp[k++] = LV0 + (LV1 - LV0) * j / GY; sp[k++] = 0; } k = 0;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1; si[k++] = a; si[k++] = b; si[k++] = d; si[k++] = a; si[k++] = d; si[k++] = c; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setIndex(new THREE.BufferAttribute(si, 1));
    sheet = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { ...U, ...FU }, vertexShader: SHEET_VS, fragmentShader: SHEET_FS, transparent: false, depthWrite: true, depthTest: true, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    sheet.frustumCulled = false; sheet.renderOrder = 1; sheet.name = 'holo-figure-limbs'; group.add(sheet); }
  /* ---- THE MOTES (late pass, additive, tested against the scene's depth): light that holds the form; IN GOLD THEY ARE THE FIGURE -------------------------------------------- */
  const LATE_MAT = (vs) => new THREE.ShaderMaterial({ uniforms: { ...LATE.uniforms, ...U, ...FU }, vertexShader: vs, fragmentShader: LATE_FS, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  /* what a mote does with its light: many faint, few bright; blue: a quiet dust on the form; gold: the constellation */
  const MOTE = /* glsl */`
    attribute vec3 aRnd; varying vec3 vCol;
    void mote(float lum, float ndv, vec2 uv, vec4 clipPos, float there) { float g = figGild(uv), alone = figArmAlone(uv), mag = pow(aRnd.z, mix(14.0, 4.2, g));
      lum = clamp(lum, 0.0, 1.0); float tw = 0.65 + 0.35 * sin(uHoloTime * (2.0 + 5.0 * aRnd.x) + 60.0 * aRnd.y), rimw = ndv > 0.0 ? 1.0 + mix(1.6, 0.5, g) * pow(clamp(1.0 - ndv, 0.0, 1.0), 3.0) : 1.0, face = ndv > 0.0 ? 1.0 : 0.07;      /* (test 2: the far side's motes drew a second outline inside the chest; in gold the rim was a row of bulbs) */
      float gl = mix(1.0, max(smoothstep(0.08, 0.46, uv.y + 0.16 * (aRnd.x - 0.5)), 1.0 - smoothstep(0.34, 0.42, uv.x)), g); /* (look 3: the thinning foot took the pointing arm with it, which lies low in the picture: the arm is exempt) */ float br = gl * mix(0.17 * (0.15 + lum) * (0.04 + 3.4 * mag), (0.03 + 0.72 * lum * lum + 0.16 * lum) * (0.16 + 4.0 * mag) * (1.0 + 2.2 * alone), g) * tw * rimw * face * there * uFigMotes;      /* (test 1: the blue motes were a frosting, the gold a cream) */
      float sm = mix(0.075, 0.10, g) * (0.7 + 1.5 * mag), ps = sm / max(uHoloPix, 1e-4); gl_PointSize = clamp(ps * 2.0, 1.5, 7.0); br *= min(1.0, ps * ps * 1.8);
      vec3 hue = mix(mix(vec3(0.42, 0.62, 1.00), vec3(0.80, 0.93, 1.00), mag), mix(vec3(1.00, 0.36, 0.04), vec3(1.00, 0.72, 0.30), smoothstep(0.05, 0.9, mag + 0.35 * lum)), g);
      vCol = hue * br * uHoloGain * uFigLevel; gl_Position = br > 0.002 ? clipPos : vec4(2.0, 2.0, 2.0, 1.0); }`;
  const PTS_VS = /* glsl */`
    #define FIGTEX(uv, b) textureLod(tHoloC, uv, b)
    ${GLSL} ${COMMON} ${POSE} ${MOTE}
    void main() { vec3 p = position, n = normal; float rest_y = position.y; posed(p, n);
      float gq = figGild(uvOf(p)); p += n * (0.006 + (0.004 + 0.010 * gq) * sin(uHoloTime * (0.8 + 1.7 * aRnd.x) + 50.0 * aRnd.y));      /* they breathe on the form; in gold more */
      vec2 uv = uvOf(p); vec4 w = modelMatrix * vec4(placed(p), 1.0);
      vec3 Nw = mat3(modelMatrix) * normalize(uHoloR * n.x + vec3(0.0, n.y, 0.0) + normalize(uHoloE - uHoloC) * n.z); float ndv = clamp(dot(Nw, normalize(cameraPosition - w.xyz)), -1.0, 1.0);      /* (looks 1 and 2: h 135 .. 141, the lens on the axis, were BLACK: ndv a hair over 1, pow of a negative base, one NaN mote, the bloom did the rest) */
      float key = pow(clamp(dot(n, normalize(vec3(-0.45, 0.55, 0.70))) * 0.5 + 0.5, 0.0, 1.0), 1.6), headw = smoothstep(0.0, 0.11, rest_y) * (1.0 - aWb.y);
      float wn = smoothstep(0.26, 0.62, n.z) * (1.0 - smoothstep(40.0, 65.0, uFigOff)) * uFigFace, lf = figGrade(figL(uv, 1.0)), lumH = 0.20 + 0.50 * key;
      float hairC = (1.0 - smoothstep(0.20, 0.38, lf)) * smoothstep(0.70, 0.77, rest_y), hair = max(mix(aWa.w, hairC, wn), aWa.w * smoothstep(0.87, 0.95, rest_y));
      float lum = mix((0.20 + 0.42 * key) * mix(0.84, 0.62, aWb.y), mix(mix(lumH, lf, wn), mix(0.03, 0.13, figGild(uv)), hair), headw);
      mote(lum, ndv * (1.0 - 0.7 * hair * headw) + 0.7 * hair * headw * sign(ndv), uv, projectionMatrix * viewMatrix * w, figThere(uv) * figLow(uv, aRnd.x) * (1.0 - mix(0.8, 0.35, figGild(uv)) * hair * headw)); }`;
  const LPTS_VS = /* glsl */`
    #define FIGTEX(uv, b) textureLod(tHoloC, uv, b)
    ${GLSL} ${COMMON} ${MOTE}
    void main() { vec2 uv = position.xy; vec4 s = textureLod(tHoloD, uv, 0.0); float m = smoothstep(0.30, 0.62, s.b) * step(0.5, uHoloHasD);
      float d = mix(uHoloRelief.x, uHoloRelief.y, s.g) * uFigRel * actRise(uv) + 0.18 + 0.10 * sin(uHoloTime * (0.8 + 1.7 * aRnd.x) + 50.0 * aRnd.y);
      vec4 w = modelMatrix * vec4(holoPoint(uv, d), 1.0); float lf = figGrade(figL(uv, 1.5)), e = smoothstep(0.30, 0.98, s.b);
      mote(clamp(0.24 + 0.66 * lf, 0.0, 1.0), 0.30 + 0.70 * e, uv, projectionMatrix * viewMatrix * w, m * figThere(uv) * figLow(uv, aRnd.x)); }`;
  /* the bust's motes: points on its triangles by area, the head three times as dense; none on the sculpted arm */
  const NP = Math.round(K.moteCount ?? 240000), rnd = rng(77123), nt = B.nt, cum = new Float64Array(nt); { let acc = 0;
    for (let t = 0; t < nt; t++) { const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2], ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az, vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, area = 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz), head = wa8[a * 4] > 127, arm = wb8[a * 4] > 127;
      acc += arm || ay < -2.2 ? 0 : area * (head ? 3 : 1); cum[t] = acc; } }
  const mp = new Float32Array(NP * 3), mn = new Float32Array(NP * 3), mwa = new Float32Array(NP * 4), mwb = new Float32Array(NP * 4), mr = new Float32Array(NP * 3), tot = cum[nt - 1];
  for (let i = 0; i < NP; i++) { const x = rnd() * tot; let lo = 0, hi = nt - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (cum[md] < x) lo = md + 1; else hi = md; }
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, a = idx[lo * 3], b = idx[lo * 3 + 1], c = idx[lo * 3 + 2];
    for (let k = 0; k < 3; k++) { mp[i * 3 + k] = pos[a * 3 + k] * w + pos[b * 3 + k] * u + pos[c * 3 + k] * v; mn[i * 3 + k] = nrm[a * 3 + k] * w + nrm[b * 3 + k] * u + nrm[c * 3 + k] * v; mr[i * 3 + k] = rnd(); }
    for (let k = 0; k < 4; k++) { mwa[i * 4 + k] = (wa8[a * 4 + k] * w + wa8[b * 4 + k] * u + wa8[c * 4 + k] * v) / 255; mwb[i * 4 + k] = (wb8[a * 4 + k] * w + wb8[b * 4 + k] * u + wb8[c * 4 + k] * v) / 255; } }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(mn, 3)); pg.setAttribute('aWa', new THREE.BufferAttribute(mwa, 4)); pg.setAttribute('aWb', new THREE.BufferAttribute(mwb, 4)); pg.setAttribute('aRnd', new THREE.BufferAttribute(mr, 3));
  const pts = new THREE.Points(pg, LATE_MAT(PTS_VS)); pts.frustumCulled = false; pts.name = 'holo-figure-motes'; late.add(pts);
  if (limbsOn) { const LX = 520, LY = 270, n = LX * LY, lp = new Float32Array(n * 3), lr = new Float32Array(n * 3); let k = 0;
    for (let j = 0; j < LY; j++) for (let i = 0; i < LX; i++) { lp[k] = LU0 + (LU1 - LU0) * (i + rnd()) / LX; lp[k + 1] = LV0 + (LV1 - LV0) * (j + rnd()) / LY; lp[k + 2] = 0; lr[k] = rnd(); lr[k + 1] = rnd(); lr[k + 2] = rnd(); k += 3; }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('aRnd', new THREE.BufferAttribute(lr, 3));
    lpts = new THREE.Points(lg, LATE_MAT(LPTS_VS)); lpts.frustumCulled = false; lpts.name = 'holo-figure-limb-motes'; late.add(lpts); }
  /* ---- every sub-frame: the still's pose, the morph, a new seed. No allocation. ---------------------------------------------------------------------------------------------- */
  const pose = J.pose, p4 = FU.uPose.value, p2 = FU.uPose2.value; let seed = 0, last = -1;
  const num = (S, n, d) => { const a = S.act && S.act[n]; return typeof a === 'number' ? a : (typeof K[n] === 'number' ? K[n] : d); };
  /* (THE TURN: the whole bust turned about the vertical through the head, O2 metres: the bench's three-quarter and profile without `act`) */
  const TM = new THREE.Matrix4(), RM = new THREE.Matrix4(), IM = new THREE.Matrix4(); let lastTurn = 0, pv = plan.holoPoint(HOLO.FACE[0], HOLO.FACE[1], J.D.head0);
  const setTurn = deg => { if (!deg) { group.matrix.identity(); } else { RM.makeRotationY(deg * Math.PI / 180); TM.makeTranslation(pv[0], pv[1], pv[2]); IM.makeTranslation(-pv[0], -pv[1], -pv[2]); group.matrix.copy(TM).multiply(RM).multiply(IM); } late.matrix.copy(group.matrix); group.matrixWorldNeedsUpdate = true; late.matrixWorldNeedsUpdate = true; };
  return { group: outer, late: lateOuter,
    update(S) { seed = (seed + 1) % 4096; FU.uFigSeed.value = seed; const rel = Math.min(1, Math.max(0, num(S, 'relief', 1))); FU.uFigRel.value = rel; FU.uFigLevel.value = typeof K.level === 'number' ? K.level : 0.95; FU.uFigGild.value = num(S, 'gild', 0) * (hasAct ? 0 : 1) + (typeof K.gild === 'number' ? K.gild : 0) * (hasAct ? 1 : 0);
      FU.uFigFace.value = typeof K.face === 'number' ? K.face : 1; FU.uFigSolid.value = typeof K.solid === 'number' ? K.solid : 1; FU.uFigOff.value = S.off ? Math.hypot(S.off[0], S.off[1]) : 0;
      if (!hasAct) FU.uActT.value = (S.h || 0) / 24;
      const ks = typeof K.still === 'number' ? K.still : -1, n = Math.min(pose.length - 1, Math.max(0, Math.round(ks >= 0 ? ks : (S.frame || 0))));
      if (n !== last) { const f = pose[n]; p4.set(f[0], f[1], f[2], f[7] || 1); p2.set(f[3], f[4], f[5], f[6]); last = n; pv = plan.holoPoint(f[0], f[1] + 0.5 * f[2], J.D.head0); lastTurn = NaN; }
      const vis = rel > 0.01; mesh.visible = vis; pts.visible = vis && FU.uFigMotes.value > 0; if (sheet) sheet.visible = vis; if (lpts) lpts.visible = vis && FU.uFigMotes.value > 0;
      const turn = S.lock > 0 || rel < 0.02 || hasAct ? 0 : (typeof K.turn === 'number' ? K.turn : 0) * rel; if (turn !== lastTurn) { setTurn(turn); lastTurn = turn; } },
    stats: () => ({ round: 6, swarmRound: 3, hull: true, projection: 'luminance', limbs: limbsOn ? 'clip' : 'none', motes: NP + (limbsOn ? 520 * 270 : 0), act2: hasAct2, armAlone: hasArm, vertices: nv, triangles: B.nt, poses: pose.length, act: hasAct }) }; }
