/* mast/screen.js (v11 holo; THE MAST BUILDER'S; ROUND 3, 1 Dec 07:20). THE MAIN BILLBOARD AS THIS CITY'S OWN SCREEN, and THE VEIL on the place's wall.
   Comments in this file are block comments only (several statements share a line; a line comment once swallowed a brace).

   createFace(P) -> { mesh, update(st) }      st = { k (the overlay's share 0 .. 1), wings (0 .. 1), time (s), rain (0 .. 1) }
     A sheet 8 cm before `act`'s board. LOOK 2: IT NO LONGER DRAWS THE PICTURE. act/board.js grades the clip itself since 07:17 (room 0.26 and cold, the speaker keyed) and
     its motes carry that same picture off the screen: a second grade on top would jump at the hand-over. This sheet is what makes that picture A SCREEN OF THIS CITY:
       THE WINGS     the room's two sides (the door frame, the shelf, the wall socket) are covered: left and right of him the screen carries the city's own
                     lettering (glyphs nobody can read, rows that climb, a red mark; on the right the trace of a voice, a ring that fills). He sits large in the
                     middle panel. They go dark module by module as act's room drains (S.act.dim), before the cells under them leave.
       THE LED       modules of 2.0 x 1.5 m: each a little under its neighbour in level, hair seams, the outer ring of modules uneven; single diodes when the lens
                     is near enough to resolve them (filtered away by the pixel's footprint otherwise: nothing shimmers). It only ever takes light away.
       THE BEZEL     a dark edge of 0.9 m inside the picture's border with a hair of light on its inner side; a taller foot band with one row of lettering.
       THE RAIN      water running down its face: runnels that catch the screen's light (fewer over the speaker), broad sheets that dim it a little as they drift down.
     Premultiplied: rgb = light added, alpha = how much of the board under it is taken away. It leaves with the board (S.act.boardGo).
   createVeil(o) -> { group, update(st) }
     The place's wall and its west wing are a matrix of lit cells at 150 to 380 m (three rounds of critics). They cannot be built in front of (the yard and the
     files are there). A sheet of night air stands 1.2 m off each face: its share grows with the distance from the lens (nothing within 60 m), it is broken into
     blocks of rooms so that few, irregular groups of cells still show, and it takes the figure's light and the gold. `holo.mastVeil=0` takes it out. */
import * as THREE from 'three';

const FACE_FRAG = /* glsl */`
uniform vec4 uFace; varying vec2 vUv;      /* uFace: the picture's share, the wings' level, time (s), rain */
float fh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y); }
/* how much of a pixel (px pitches wide) lines of width w (in pitches) at a pitch of 1 cover */
float cover(float x, float w, float px) { float a = x - 0.5 * px, b = x + 0.5 * px; return clamp(((floor(b) * w + min(fract(b), w)) - (floor(a) * w + min(fract(a), w))) / max(px, 1e-4), 0.0, 1.0); }
/* a runnel of water in a lane cw metres wide: (how much water, which way it bends the picture) */
vec2 runnel(vec2 m, float cw, float t, float sd) { float ci = floor(m.x / cw), r = fh(vec2(ci, sd)), L = 9.0 + 22.0 * fh(vec2(ci, sd + 3.0)), v = 5.0 + 7.0 * r;
  float cx = (ci + 0.5 + 0.26 * sin(m.y * 0.21 + r * 40.0)) * cw, dx = (m.x - cx) / (cw * 0.22), p = fract((m.y + t * v) / L + r);
  float tr = exp(-p * 7.0) * smoothstep(0.0, 0.012, p) * step(0.35, fh(vec2(ci, sd + 7.0))), g = exp(-dx * dx); return vec2(tr * g, dx * g * tr); }
/* the city's lettering: one glyph a unit cell, 3 x 5 marks mirrored about its middle (it looks written; it says nothing) */
float glyph(vec2 p, float sd) { vec2 gi = floor(p), q = (fract(p) - vec2(0.16, 0.12)) / vec2(0.68, 0.76); if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  vec2 d = floor(q * vec2(3.0, 5.0)), f = fract(q * vec2(3.0, 5.0)); float on = step(0.40, fh(gi * 7.3 + vec2(abs(d.x - 1.0), d.y) + sd));
  return on * step(0.10, f.x) * step(f.x, 0.90) * step(0.10, f.y) * step(f.y, 0.90); }
const vec3 COLD = vec3(0.34, 0.60, 1.0), VIOLET = vec3(0.44, 0.26, 1.0), RED = vec3(1.0, 0.05, 0.035), DUSK = vec3(0.004, 0.007, 0.020);
/* a wing: q = metres from the wing's inner edge (x) and from the picture's foot (y); sz = the wing's size; side 0 left, 1 right */
vec3 wingArt(vec2 q, vec2 sz, float side, float t) { vec3 c = DUSK; float rule = exp(-pow((q.x - 0.9) / 0.10, 2.0)); c += COLD * 0.50 * rule;
  if (side < 0.5) {      /* rows of lettering that climb, a red head mark, a slow bar under it */
    float gw = 1.15, rh = 2.3, y = q.y + t * 0.9, row = floor(y / rh), fy = fract(y / rh), x = q.x - 3.2, gx = floor(x / gw), len = 5.0 + floor(13.0 * fh(vec2(row, 3.0))), ind = floor(3.0 * fh(vec2(row, 9.0)));
    float word = step(0.0, x) * step(ind, gx) * step(gx, ind + len) * step(0.2, fh(vec2(row, 5.0))) * step(0.12, fh(vec2(floor(gx / (2.0 + floor(4.0 * fh(vec2(row, 1.0))))), row)));
    float g = glyph(vec2(x / gw, fy / 0.62), row * 3.1) * step(fy, 0.62) * word, top = smoothstep(sz.y - 13.0, sz.y - 11.0, q.y);
    c += mix(COLD, VIOLET, step(0.80, fh(vec2(row, 2.0)))) * 0.62 * g * (0.55 + 0.45 * fh(vec2(row, 7.0))) * (1.0 - top) * smoothstep(3.6, 5.0, q.y);
    float hx = q.x - 3.2, hy = q.y - (sz.y - 9.6); c += RED * 1.1 * step(0.0, hx) * step(hx, 3.4) * step(0.0, hy) * step(hy, 3.4);
    c += COLD * 0.75 * glyph(vec2((hx - 4.6) / 2.6, hy / 3.4), 71.0) * step(4.6, hx) * step(hx, 17.6) * step(0.0, hy) * step(hy, 3.4);
    float bar = step(3.2, q.x) * step(q.x, 3.2 + (sz.x - 7.0) * (0.35 + 0.3 * sin(t * 0.6))) * step(sz.y - 11.4, q.y) * step(q.y, sz.y - 11.0); c += COLD * 0.9 * bar;
  } else {               /* the trace of a voice that climbs (look 2: it was level bars, and the far screen S1 carries levels), a ring that fills, a block of lettering at the foot */
    float h0 = 12.0, h1 = sz.y - 22.0, cx = sz.x * 0.5 + 0.6, hwd = sz.x * 0.5 - 3.6, y = q.y + t * 2.2, row = floor(y / 0.9), fy = fract(y / 0.9);
    float env = 0.35 + 0.65 * fn(vec2(row * 0.07, 3.0)), amp = hwd * (0.06 + 0.94 * pow(fn(vec2(row * 0.43, 9.0)), 1.6) * env), dx = abs(q.x - cx), inb = step(h0, q.y) * step(q.y, h1) * step(0.22, fy);
    c += mix(COLD, VIOLET, smoothstep(0.3, 1.0, dx / hwd)) * 0.70 * step(dx, amp) * inb * (0.45 + 0.55 * smoothstep(amp, amp * 0.2, dx)) + COLD * 0.9 * exp(-pow(dx / 0.10, 2.0)) * step(h0, q.y) * step(q.y, h1);
    c += COLD * 0.35 * (exp(-pow((q.y - h0) / 0.08, 2.0)) + exp(-pow((q.y - h1) / 0.08, 2.0))) * step(dx, hwd) + RED * 1.0 * step(dx, 0.5) * step(abs(q.y - (h0 + (h1 - h0) * 0.62)), 0.5);
    vec2 rc = q - vec2(sz.x * 0.5 + 0.6, sz.y - 11.5); float rr = length(rc), an = atan(rc.x, rc.y) / 6.2832 + 0.5, arc = step(an, fract(t * 0.045) * 0.999 + 0.001);
    c += VIOLET * 0.9 * exp(-pow((rr - 5.6) / 0.22, 2.0)) * (0.15 + 0.85 * arc) + COLD * 0.5 * exp(-pow((rr - 4.3) / 0.10, 2.0)) * step(0.5, fract(an * 24.0 - t * 0.1));
    float gy = q.y - 4.2; c += COLD * 0.55 * glyph(vec2((q.x - 3.4) / 1.15, gy / 1.6), floor(gy / 2.3) + 40.0) * step(3.4, q.x) * step(q.x, sz.x - 3.0) * step(0.0, gy) * step(gy, 4.6) * step(fract(gy / 2.3), 0.70); }
  return c; }
void main() { vec2 m = vUv * uHoloSize; float px = max(max(fwidth(m.x), fwidth(m.y)), 1e-4), t = uFace.z;
  vec4 st = texture2D(tHoloD, vUv); float mt = smoothstep(0.25, 0.75, max(st.r, st.b)) * step(0.5, uHoloHasD);      /* (R the figure's place, B the clip's own limbs: together the speaker, as act/board.js reads it) */
  /* the water on its face */
  vec2 r1 = runnel(m, 0.85, t, 1.0) * (1.0 - smoothstep(0.30, 0.80, px / 0.85)), r2 = runnel(m + 13.7, 0.38, t * 1.3, 5.0) * (1.0 - smoothstep(0.30, 0.80, px / 0.38));
  float wet = (r1.x + 0.6 * r2.x) * uFace.w * (1.0 - 0.75 * mt), sheet = fn(vec2(m.x * 0.11, m.y * 0.035 + t * 0.5));
  vec3 c = vec3(0.0); float a = 0.0;
  vec2 e2 = min(m, uHoloSize - m); float ed = min(e2.x, e2.y); vec2 mid = floor(m / vec2(2.0, 1.5));
  /* THE WINGS (each module goes dark at its own instant) */
  float W0 = 0.295, W1 = 0.770, /* look 3: (0.245, 0.805: the middle panel is 53 m of the 112 now: he is larger in it) */ wl = 1.0 - smoothstep(W0 - 0.004, W0, vUv.x), wr = smoothstep(W1, W1 + 0.004, vUv.x), wing = max(wl, wr) * (1.0 - mt) * smoothstep(0.0, 0.2, uFace.y * 1.2 - fh(mid + 11.0));
  if (wing > 0.001) { vec3 wc = wl > wr ? wingArt(vec2(W0 * uHoloSize.x - m.x, m.y), vec2(W0 * uHoloSize.x, uHoloSize.y), 0.0, t) : wingArt(vec2(m.x - W1 * uHoloSize.x, m.y), vec2((1.0 - W1) * uHoloSize.x, uHoloSize.y), 1.0, t); c = wc * wing; a = wing; }
  /* THE LED: modules, seams, the uneven outer ring; single diodes when near. It takes light away, from the wings' art and from the picture under it alike */
  float ring = 1.0 - smoothstep(1.5, 6.0, ed), lvl = 0.90 + 0.10 * fh(mid) - ring * 0.30 * step(0.62, fh(mid + 3.0)) * (0.6 + 0.4 * sin(t * (3.0 + 5.0 * fh(mid + 5.0)) + 40.0 * fh(mid)));
  float seam = max(cover(m.x / 2.0, 0.02, px / 2.0), cover(m.y / 1.5, 0.027, px / 1.5)), led = lvl * (1.0 - 0.75 * seam);
  { vec2 lp = fract(m / 0.25) - 0.5; float near = 1.0 - smoothstep(0.12, 0.34, px / 0.25); led *= mix(1.0, smoothstep(0.50, 0.24, length(lp)), near); }
  led *= 0.93 + 0.07 * sheet; c *= led; a = 1.0 - (1.0 - a) * led * (1.0 - 0.50 * uFace.y * (1.0 - mt));      /* look 3: (the room behind him gives up half of what act's grade leaves it, until act's own dim takes it) */
  /* THE BEZEL and its foot band */
  float bz = 1.0 - smoothstep(0.86, 0.94, ed), foot = 1.0 - smoothstep(2.9, 3.0, m.y), dark = max(bz, foot); c = c * (1.0 - dark) + DUSK * 0.5 * dark; a = max(a, dark);
  float hw = max(0.07, px * 0.75), hair = (exp(-pow((ed - 1.0) / hw, 2.0)) * (1.0 - foot) + exp(-pow((m.y - 3.06) / hw, 2.0)) * step(1.0, e2.x)) * min(1.0, 0.11 / px); c += COLD * 1.5 * hair;
  { float gx = m.x - 6.0, row = glyph(vec2(gx / 1.0, (m.y - 0.95) / 1.35), 17.0) * step(0.95, m.y) * step(m.y, 2.30) * step(0.0, gx) * step(0.3, fh(vec2(floor(gx / 7.0), 2.0))) * step(m.x, uHoloSize.x - 6.0);
    c += COLD * 0.42 * row * (1.0 - bz); float rs = step(2.6, m.x) * step(m.x, 3.9) * step(0.98, m.y) * step(m.y, 2.28); c += RED * 0.9 * rs; }
  /* the water catches the screen's light */
  c += COLD * 0.065 * wet * (1.0 - dark) * (0.5 + fn(m * 0.08 + 5.0));
  c *= uFace.x; a *= uFace.x; if (a < 0.002 && max(c.r, max(c.g, c.b)) < 0.0005) discard;
  gl_FragColor = vec4(c * uHoloGain, a);
  #include <colorspace_fragment>
}`;

export function createFace(P) { const U = { ...P.U, uFace: { value: new THREE.Vector4(1, 1, 0, 1) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`${P.GLSL} varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(holoPoint(uv, 0.08), 1.0); }`,
    fragmentShader: '#define HOLO_FRAGMENT\n' + P.GLSL + FACE_FRAG });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 4, 4), mat); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'holo-mast-face';
  return { mesh, update(st) { const k = st.k; mesh.visible = k > 0.002; U.uFace.value.set(k, st.wings, st.time, st.rain); } }; }

const VEIL_VERT = /* glsl */`varying vec3 vP, vW; varying vec2 vUv; void main() { vUv = uv; vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const VEIL_FRAG = /* glsl */`uniform vec4 uVeil, uVeilB; uniform vec3 uVeilC, uVeilE; varying vec3 vP, vW; varying vec2 vUv;      /* uVeil: share, clear to (m), length (m), -; uVeilB: the light's place and its reach squared */
  float vh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1.0, 0.0)), f.x), mix(vh(i + vec2(0.0, 1.0)), vh(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main() { float d = length(cameraPosition - vW), a = uVeil.x * (1.0 - exp(-max(d - uVeil.y, 0.0) / uVeil.z));
    /* rooms: blocks of three cells by one floor; one block in six lets its light through, in districts */
    vec2 cb = floor(vUv / vec2(9.0, 4.2)); float open = step(0.80, vh(cb)) * smoothstep(0.42, 0.60, vn(cb * 0.21 + 3.0)); a *= 1.0 - 0.55 * open;
    vec3 Lb = uVeilB.xyz - vP; float att = 1.0 / (1.0 + dot(Lb, Lb) / uVeilB.w); vec3 c = uVeilC * (0.75 + 0.5 * vn(vUv * 0.03)) + uVeilE * att;
    if (a < 0.003) discard; gl_FragColor = vec4(c * a, a);
    #include <colorspace_fragment>
  }`;
/* o = { WALL: map.js's, src: [x, y, z] the figure's light } */
export function createVeil(o) { const { WALL } = o, group = new THREE.Group(); group.name = 'holo-mast-veil';
  const U = { uVeil: { value: new THREE.Vector4(0, 60, 70, 0) }, uVeilB: { value: new THREE.Vector4(o.src[0], o.src[1], o.src[2], 150 * 150) }, uVeilC: { value: new THREE.Vector3(0.0045, 0.0046, 0.0095) }, uVeilE: { value: new THREE.Vector3() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  /* a standing sheet from [x0, z0] to [x1, z1], y0 .. y1; its uv in metres along it and up */
  const sheet = (a, b, y0, y1, name) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, y0, len, y0, len, y1, 0, y1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 0; m.name = name; group.add(m); return m; };
  const OFF = 1.2, zs = WALL.z - OFF, top = WALL.parapet - 0.6; sheet([WALL.x0 + 1, zs], [WALL.x1 - 1, zs], WALL.plinth, top, 'holo-mast-veil-face');
  /* the two wings (city/wall.js: they leave the wall's ends at 0.87 rad for 240 m); the sheet stands OFF metres before each, towards the yard */
  const A = 0.87, LEN = 240; for (const sx of [-1, 1]) { const x0 = sx * WALL.x1, dx = sx * Math.cos(A), dz = -Math.sin(A), n = [-sx * Math.sin(A), -Math.cos(A)];
    sheet([x0 + n[0] * OFF + dx * 1.5, WALL.z + n[1] * OFF + dz * 1.5], [x0 + n[0] * OFF + dx * (LEN - 2), WALL.z + n[1] * OFF + dz * (LEN - 2)], 0, top, 'holo-mast-veil-wing' + (sx > 0 ? 'L' : 'R')); }
  return { group, update(st) { group.visible = st.k > 0.003; U.uVeil.value.x = st.k; U.uVeilE.value.set(st.e[0], st.e[1], st.e[2]); } }; }
