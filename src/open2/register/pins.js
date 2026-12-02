// pins.js (v11 r3 open2, `register`). THE RELEASED: a cell drilled through to the lit core: a pin of white light, the same white as the wall's windows.
//   createPins({ R, U, list, core })   the hero Register's pins: one card each (a few thousand), on its plate, turning with its ring. Near, the card lies on the plate
//                                       and is a BORE: the lit core seen down a hole 9 mm across and 5 mm deep (the far wall of the bore takes the light as the lens
//                                       moves off the axis). Far, the card turns to the lens and is never smaller than 1.5 pixels across: it is widened to that and
//                                       dimmed by the same ratio, so a pin's light is the same at any distance (bible B.1.4). polygonOffset (-2, -8): it is ON its plate.
//   createOlder({ R, U, core })         the four older Registers: one skin each, rings, bands and lips in its shader, and its pins as a FIELD in the shader (two
//                                       octaves of a lattice of soft blobs, each holding as many pins as its cells would: no shimmer at 160 to 520 m)
import * as THREE from 'three';
import { GLSL } from './steel.js';
import { VEIL_GLSL } from './veils.js';
import { LATE } from '../late.js';

export function createPins({ R, U, list, core = 1500, color = [0.84, 0.92, 1.0], heroBack = 0.0025 }) {
  const n = list.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const a = new Float32Array(n * 4), o = new Float32Array(n * 4); list.forEach((p, i) => { a.set([p.theta, p.x, p.y, p.ring], i * 4); o.set([p.open ?? -1, p.seed ?? 0, p.hero ? 1 : 0, p.out ?? 0], i * 4); });
  g.setAttribute('aPin', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aOpt', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uR: { value: R.R }, uCore: { value: new THREE.Vector3(color[0] * core, color[1] * core, color[2] * core) }, uHeroOn: { value: 0 }, uHeroBack: { value: heroBack } },
    transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
      uniform vec3 uO2; uniform vec2 uRes; uniform float uRot[32], uR, uFrame, uHeroOn, uHeroBack; attribute vec4 aPin, aOpt;
      varying vec2 vQ; varying vec3 vT; varying float vM, vGain, vSig, vPx, vHalf;
      void main() { float a = aPin.x + uRot[int(aPin.w + 0.5)], c = cos(a), s = sin(a); vec3 N = vec3(s, 0.0, c), T = vec3(c, 0.0, -s), Y = vec3(0.0, 1.0, 0.0);
        vec3 ctr = N * (uR + 0.0005 - aOpt.z * uHeroBack - aOpt.w) + T * aPin.y + Y * aPin.z; vec4 mvC = modelViewMatrix * vec4(ctr, 1.0); float dist = length(mvC.xyz), pxm = 2.0 * dist / (projectionMatrix[1][1] * uRes.y);
        vec3 wC = (modelMatrix * vec4(ctr, 1.0)).xyz, Vw = normalize(cameraPosition - wC), Nw = normalize(mat3(modelMatrix) * N), Tw = normalize(mat3(modelMatrix) * T); float cv = dot(Vw, Nw);
        float on = (aOpt.x < 0.0 ? 1.0 : smoothstep(aOpt.x - 0.1, aOpt.x + 0.5, uFrame)) * (aOpt.z > 0.5 ? uHeroOn : 1.0) * step(0.0, cv);
        float r0 = 0.0045, rOut = 0.0070 + 1.5 * pxm, rproj = r0 * sqrt(max(cv, 1e-4)), rmin = 0.75 * pxm, m = smoothstep(0.30, 0.75, rmin / rproj), sig = 0.8 * rmin; vPx = pxm; vHalf = rOut;
        vec4 mvA = modelViewMatrix * vec4(ctr + (T * position.x + Y * position.y) * rOut, 1.0), mvB = mvC + vec4(position.xy * sig * 2.6, 0.0, 0.0);
        vQ = position.xy; vM = m; vSig = sig; vT = vec3(dot(Vw, Tw), Vw.y, cv);
        // a point's light: its bore's area as the lens sees it (less at a grazing view: the bore is 5 mm deep), spread over the blob
        vGain = on * mix(1.0, r0 * r0 * max(cv, 0.0) * smoothstep(0.03, 0.40, cv) / (2.0 * sig * sig), m);
        // (a card that faces the lens, on a wall seen at a slant, has half of itself behind the wall: its DEPTH alone is brought towards the lens by what clears the wall, at most 0.25 m)
        vec4 mv = mix(mvA, mvB, m), cp = projectionMatrix * mv; float pull = m * min(sig * 2.6 * sqrt(max(1.0 - cv * cv, 0.0)) / max(cv, 0.08) + 0.01, 0.25); vec4 cq = projectionMatrix * (mv + vec4(0.0, 0.0, pull, 0.0)); cp.z = cq.z / cq.w * cp.w;
        gl_Position = on > 0.0 ? cp : vec4(0.0, 0.0, 2.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCore; varying vec2 vQ; varying vec3 vT; varying float vM, vGain, vSig, vPx, vHalf;
      void main() { // near: the bore. q = the place in the plate's plane (metres); the core is 5 mm down: what is seen of it shifts with the view
        vec2 q = vQ * vHalf; float r = length(q), r0 = 0.0045, e = 0.0003 + 0.6 * vPx; vec2 sh = vT.xy / max(vT.z, 0.08) * 0.005; float rc = length(q - sh);
        float mouth = 1.0 - smoothstep(r0 - e, r0 + e, r), coreSeen = mouth * (1.0 - smoothstep(r0 - e, r0 + e, rc));
        float wall = mouth * (1.0 - coreSeen) * (0.10 + 0.25 * clamp(1.0 - (rc - r0) / 0.006, 0.0, 1.0)), halo = (1.0 - mouth) * 0.012 * exp(-(r - r0) * 700.0);
        float near = coreSeen + wall + halo, far = exp(-dot(vQ, vQ) * 2.6 * 2.6 * 0.5);
        float k = mix(near, far, vM) * vGain; if (k <= 0.0) discard; gl_FragColor = vec4(uCore * k, 0.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'open2-register-pins'; mesh.renderOrder = 3;
  return { mesh, material: m, tris: n * 2 };
}

/** THE WET FLARE of a pin: its light on the veil that falls 0.32 m before it: a disc of lit falling water round every star, most of it thrown on towards a lens that
 *  looks at the pin through it. One card a pin, IN the veil (so the star is seen through its own flare with the right parallax), with the veil's own threads
 *  (veils.js veilDens: the same water). It is light in the air: it goes into rig.late. None for the pins of ring 27's dry span. */
export function createFlares({ R, U, list, core = 4000, color = [0.84, 0.92, 1.0], late, gain = 1 }) { const wet = list.filter(p => p.veil), n = wet.length, RV = R.R + R.veil.off, inLate = !!late;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const a = new Float32Array(n * 4), o = new Float32Array(n * 4); wet.forEach((p, i) => { a.set([p.theta, p.x, p.y, p.ring], i * 4); o.set([p.open ?? -1, p.seed ?? 0, p.lip, 0], i * 4); });
  g.setAttribute('aPin', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aOpt', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...LATE.uniforms, uR: { value: R.R }, uRV: { value: RV }, uCore: { value: new THREE.Vector3(color[0] * core, color[1] * core, color[2] * core) }, uGain: { value: new THREE.Vector2(gain, inLate ? 1 : 0) } },
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: !inLate, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
      uniform vec3 uO2; uniform vec2 uRes; uniform float uRot[32], uR, uRV, uFrame; attribute vec4 aPin, aOpt;
      varying vec2 vQ, vUV; varying vec3 vW, vPin; varying float vOn, vRing;
      void main() { float a0 = aPin.x, rot = uRot[int(aPin.w + 0.5)], a = a0 + rot, c = cos(a), s = sin(a); vec3 N = vec3(s, 0.0, c), T = vec3(c, 0.0, -s), Y = vec3(0.0, 1.0, 0.0); const float HR = 0.42;
        // the card lies in the veil, round the place where the line from the lens to the pin goes through it (so the star is always seen through the middle of its own flare)
        vec3 pinL = N * uR + T * aPin.y + Y * aPin.z, org = modelMatrix[3].xyz, pinW = (modelMatrix * vec4(pinL, 1.0)).xyz, Nw = normalize(mat3(modelMatrix) * N), Tw = normalize(mat3(modelMatrix) * T);
        vec3 eye = normalize(cameraPosition - pinW); float cv = dot(eye, Nw), thr = (uRV - uR) / max(cv, 0.12); vec3 ctrW = pinW + eye * thr, pW = ctrW + (Tw * position.x + Y * position.y) * HR;
        vec4 mv = viewMatrix * vec4(pW, 1.0); float pxm = 2.0 * length(mv.xyz) / (projectionMatrix[1][1] * uRes.y);
        vOn = (aOpt.x < 0.0 ? 1.0 : smoothstep(aOpt.x - 0.1, aOpt.x + 0.5, uFrame)) * smoothstep(1.2, 3.0, HR / pxm) * smoothstep(0.02, 0.15, cv); vRing = aPin.w;
        vec3 q = pW - org; float al = mod(atan(q.x, q.z) - rot, 6.2831853); vQ = position.xy * HR; vUV = vec2(al * uRV, aOpt.z - pW.y + uO2.y * 0.0 - org.y * 0.0);      // the veil's own coordinates: metres round the lip in the ring's frame, metres under its nose
        vUV.y = aOpt.z - (pW.y - org.y); vW = pW; vPin = pinW; gl_Position = vOn > 0.0 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0); }`,
    fragmentShader: /* glsl */`
      ${GLSL}
      ${VEIL_GLSL}
      uniform sampler2D tLateDepth; uniform vec2 uLateRes, uLateProj, uGain; uniform vec4 uLateHaze; uniform vec3 uCore; varying vec2 vQ, vUV; varying vec3 vW, vPin; varying float vOn, vRing;
      float lateLin(float d) { return uLateProj.y / (d * 2.0 - 1.0 + uLateProj.x); }
      void main() { float soft = 1.0; if (uGain.y > 0.5) { float zs = lateLin(texture2D(tLateDepth, gl_FragCoord.xy / uLateRes).x), zf = lateLin(gl_FragCoord.z); if (zf > zs + 0.02) discard; soft = clamp((zs - zf) / 0.10, 0.0, 1.0); }
        float px = max(max(length(vec2(dFdx(vUV.x), dFdy(vUV.x))), length(vec2(dFdx(vUV.y), dFdy(vUV.y)))), 1e-4), dens = 0.5 * veilDens(vUV, floor(vRing + 0.5), px) + 0.012 * (1.0 - smoothstep(4.8, 5.7, vUV.y)); if (dens < 1e-4) discard;      // (the threads, and the fine spray between them)
        // the pin's light on this bit of water: a bore 9 mm across and 5 mm deep throws a cone; the water throws most of it on, the way it was going
        vec3 Lv = vW - vPin; float d2 = dot(Lv, Lv), dl = sqrt(d2); vec3 L = Lv / dl, V = normalize(cameraPosition - vW); float r = length(vQ), ca = 0.32 / max(dl, 0.32), cone = smoothstep(0.10, 0.45, ca);
        float E = 3.1416 * 0.0045 * 0.0045 * ca / max(d2, 0.1), fwd = max(dot(L, V), 0.0), phase = 0.15 + 2.2 * pow(fwd, 4.0) + 3.0 * pow(fwd, 24.0);
        float k = E * cone * phase * dens * 16.0 * soft * vOn * uGain.x * (1.0 - smoothstep(0.30, 0.42, r));
        if (uGain.y > 0.5) { vec3 rv = vW - cameraPosition; float dist = length(rv), dy = rv.y, a = abs(uLateHaze.y * dy) < 1e-4 ? 1.0 : (1.0 - exp(-uLateHaze.y * dy)) / (uLateHaze.y * dy); k *= exp(-max(uLateHaze.x * exp(-uLateHaze.y * (cameraPosition.y - uLateHaze.z)) * a * dist, 0.0)) * uLateHaze.w; }
        gl_FragColor = vec4(safe(uCore * k), 0.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'open2-register-flares'; mesh.renderOrder = 6;
  return { mesh, material: m, tris: n * 2, n };
}

/** The four older Registers. */
export function createOlder({ R, U, core = 1500, color = [0.84, 0.92, 1.0] }) {
  const SEG = 96, pos = [], nor = [], uv = [], ix = [], idx = []; let n = 0;
  R.older.forEach((O, j) => { for (let i = 0; i <= SEG; i++) { const a = i / SEG * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); for (const y of [0, R.h + 3.5]) { pos.push(O.at[0] + R.R * sx, y, O.at[1] + R.R * cz); nor.push(sx, 0, cz); uv.push(a * R.R, y); ix.push(j); } }
    for (let i = 0; i < SEG; i++) { const a = n + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n += (SEG + 1) * 2;
    const c0 = n; pos.push(O.at[0], R.h + 3.5, O.at[1]); nor.push(0, 1, 0); uv.push(0, 999); ix.push(j); n++;
    for (let i = 0; i <= SEG; i++) { const a = i / SEG * 2 * Math.PI; pos.push(O.at[0] + R.R * Math.sin(a), R.h + 3.5, O.at[1] + R.R * Math.cos(a)); nor.push(0, 1, 0); uv.push(0, 999); ix.push(j); } for (let i = 0; i < SEG; i++) idx.push(c0, c0 + 1 + i, c0 + 2 + i); n += SEG + 1; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aIdx', new THREE.Float32BufferAttribute(ix, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uShare: { value: new THREE.Vector4(...R.older.map(o => o.stars)) }, uCore: { value: new THREE.Vector3(color[0] * core, color[1] * core, color[2] * core) } },
    vertexShader: /* glsl */`uniform vec3 uO2; attribute float aIdx; varying vec2 vUV; varying vec3 vP, vN; varying float vIdx;
      void main() { vUV = uv; vIdx = aIdx; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */`
      ${GLSL}
      uniform vec4 uShare; uniform vec3 uCore; varying vec2 vUV; varying vec3 vP, vN; varying float vIdx;
      // the pins of one octave of the lattice: cells of L metres; each holds as many pins as its share of the cells would, as one soft blob
      float pinField(vec2 q, float L, float lam, float seed) { vec2 c0 = floor(q / L); float sum = 0.0, sig = 0.42 * L;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = c0 + vec2(float(i), float(j)); vec2 h = h22(c + seed); float h3 = h21(c * 1.37 + seed + 5.1);
          float nlow = step(h.x, lam * 0.25) + step(h.y, lam * 0.25) + step(h3, lam * 0.25) + step(fract(h.x * 91.7 + h.y * 37.3), lam * 0.25), nhi = max(lam + sqrt(lam) * (h.x + h.y + h3 - 1.5) * 2.0, 0.0), cnt = mix(nlow, nhi, smoothstep(2.0, 4.0, lam));
          vec2 ctr = (c + 0.5 + (h - 0.5) * 0.5) * L, d = q - ctr; sum += cnt * exp(-dot(d, d) / (2.0 * sig * sig)); }
        return sum / (6.2831853 * sig * sig); }
      void main() { vec3 Ng = normalize(vN), V = normalize(cameraPosition - (vP + uO2)); Surf s; s.p = vP; s.Ng = Ng; s.V = V; s.N = Ng;
        if (vUV.y > 900.0) { s.albedo = vec3(0.03); s.f0 = vec3(0.3); s.rough = 0.5; s.coat = 0.6; s.occ = 1.0; s.flood = 0.0; s.moonShade = 1.0; gl_FragColor = vec4(safe(regShade(s)), 1.0); return; }
        float y = vUV.y, kf = floor(y / 6.0), yr = y - kf * 6.0, k = 28.0 - kf, sp = (mod(k, 2.0) > 0.5 ? 1.0 : -1.0) * (0.32 + 0.055 * mod(k * 7.0, 11.0)), arc = vUV.x + sp * uTime + h11(k * 3.7 + vIdx * 31.0) * 188.0;
        vec2 sc = vec2(vUV.x, vUV.y); float px = max(max(length(vec2(dFdx(sc.x), dFdy(sc.x))), length(vec2(dFdx(sc.y), dFdy(sc.y)))), 1e-3);
        float names = 1.0 - smoothstep(4.2 - 0.5 * px, 4.2 + 0.5 * px, yr), lip = smoothstep(5.80 - 0.5 * px, 5.80 + 0.5 * px, yr), crown = step(168.0, y);
        float n1 = fbm(vec2(arc * 0.21, kf * 3.1 + vIdx), px * 0.21), plate = fbm(vec2(floor(arc / 1.2) * 7.1, floor(yr / 1.4) + kf * 3.0), 0.0);
        s.albedo = vec3(0.034, 0.038, 0.045) * (1.0 + 0.6 * n1); s.f0 = mix(vec3(0.33, 0.36, 0.42), vec3(0.14, 0.15, 0.17), (1.0 - names) * (1.0 - lip)) * (1.0 + 0.5 * plate); s.rough = 0.34 + 0.3 * n1 + 0.2 * (1.0 - names); s.coat = 0.75; s.occ = 1.0 - 0.5 * lip * step(Ng.y, 0.5) * 0.0; s.flood = 0.0;
        s.moonShade = moonOnDrum(vP, Ng, 5.80 - yr, lip > 0.5 ? 0.3 : 0.0) * (1.0 - crown) + crown * step(0.0, dot(Ng, uMoonTo));
        vec3 c = regShade(s) * (1.0 + 0.9 * lip);
        // the released: fuller of light the older the tower; fullest at its top
        float share = (vIdx < 0.5 ? uShare.x : vIdx < 1.5 ? uShare.y : vIdx < 2.5 ? uShare.z : uShare.w) * (0.45 + 1.1 * kf / 27.0) * names * (1.0 - crown);
        if (share > 0.0) { float l = log2(px * 1.5), nn = floor(l), f = l - nn, La = exp2(nn + 1.0), t = smoothstep(0.45, 1.0, f); vec2 q = vec2(arc, y);
          float cv = max(dot(V, Ng), 0.0), flux = 3.1416 * 0.0045 * 0.0045 * cv * smoothstep(0.03, 0.40, cv), dens = 113.6;
          float I = mix(pinField(q, La, La * La * dens * share, vIdx * 17.0 + kf), pinField(q, 2.0 * La, 4.0 * La * La * dens * share, vIdx * 17.0 + kf + 0.5), t);
          c += uCore * flux * I; }
        gl_FragColor = vec4(safe(c), 1.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'open2-register-older';
  return { mesh, material: m, tris: idx.length / 3 };
}
