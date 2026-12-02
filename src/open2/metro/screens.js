// screens.js (v11 r3 open2, system `metro`). THE GREAT SCREENS, IN THE FILM'S OWN LANGUAGE. Each is the hall's telescreen itself (src/world/telescreen.js: the
// lamp field with THE EYE, the text board under it, the same wiring faults, the same type), drawn off-screen once a frame at one texel a lamp, and shown here on
// a wet glass face in WHITE phosphor (both fields cold white: the amendment's "white phosphor on dark"). No light is made: the face shines (radiance up to
// about 20), and a glow card in rig.late stands for the haze it lights.
//   `eye`    on the sky-bridge: THE EYE over its board (RELEASE REVIEW; CANDIDATES 2349; the clock; an order of the yard). Amendment B of the bible, 13: it looks
//            over its yard, FINDS THE LENS as the saccade ends (frame 76), BLINKS ONCE during the dive (80 to 88, shut at 84: map.js CITY.eye.blink when the map
//            has it) and is on the lens until the lens goes under it (135).
//   ROUND 2 (the critic's findings 1 and 9: `review` stood behind the portal's board, `count` behind the tower T1): both hang on THE STORE LINE now (plan.js SCREENS):
//   `review` IS THE CLOCK: the film's own time (23:41:07 at frame 0 and counting, as on the eye's board and the terminals), struck large on the dimmed eye: it TICKS;
//   `count`  CANDIDATES IN REVIEW / the count: it FALLS by one each time one of the hero file goes in at the gate (1.087 a second: YARD.file), on this board and on the eye's.
//   And each face has A VEIL: the wet air round it shines with its own white (the critic's finding 3), brightest at its frame, gone seven metres out; it dims as the eye shuts.
// A pure function of the frame: the eye's lids and gaze are keyed on frames, the telescreen's own flicker, refresh band and micro-saccades are functions of t.
import * as THREE from 'three';
import { createTelescreen, saccade } from '../../world/telescreen.js';
// v11 owner10 eye:
import { createHoloEye } from '../../world/holoeye.js';
import { lateMaterial } from '../late.js';
import * as MAP from '../map.js';
const O2_ORIGIN = MAP.O2_ORIGIN;
/** what the boards of the yard say under the eye: orders of the yard, nothing of the test (Amendment B, 15 a) */
export const ORDERS = ['KEEP TO YOUR FILE', 'NO HALT IN THE YARD', 'INTAKE 01 IS OPEN'];

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// ROUND 3 (the critic's finding 2: "THE COUNT IS NEVER READ WHOLE"). While the lens hangs at the reveal (122 to 129) `city`'s mast (-16, 22, 30) stands before the count's
// plane at x = -29.8 .. -30.9 (lab/v11/open2/metro/tools3/probe.mjs count) and the rack on the hook hides what is left of x = -20.4 .. -21.0: the count is read through the
// eight metres between them. So its words are set in three lines in the board's left 60 % (the telescreen centres a line: the same run of spaces after each line moves
// the three of them left by half its width: 18 spaces of the type's own size, 5.0 m), and its small print's right-hand word is short enough to end right of the mast.
const COUNT_PAD = ' '.repeat(18);
/** the veil's level against the face's own mean radiance; the eye's mean when it is open and on the lens (measured in the page: metro.js logs it once) */
export const VEIL = 0.62, EYE_REF = 0.66;
const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tPic, tBand; uniform float uGain, uBandGain, uLevel; uniform vec2 uSize; uniform vec3 uSky;
varying vec2 vUv; varying vec3 vWorld, vN;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  // the face from the bottom: the text board (1.5 of 9), a steel transom (0.25), the picture field (7.25): the telescreen's own proportions
  const float B = 1.5 / 9.0, Tm = 1.75 / 9.0; vec2 m = vUv * uSize;      // metres on the face
  // rain on the glass: runs that carry the light of the lamps behind them a little way down, and dim it between
  float run = vn(vec2(m.x * 2.6, m.y * 0.16 + 3.0)), fine = vn(vec2(m.x * 11.0, m.y * 0.7)), wet = smoothstep(0.42, 0.78, run * 0.7 + fine * 0.3);
  vec2 uv = vUv + vec2((fine - 0.5) * 0.0016, wet * 0.004);
  vec3 c = vec3(0.0);
  if (uv.y < B) c = texture2D(tBand, vec2(uv.x, uv.y / B)).rgb * uBandGain;
  else if (uv.y > Tm) c = texture2D(tPic, vec2(uv.x, (uv.y - Tm) / (1.0 - Tm))).rgb * uGain;
  c *= uLevel * (0.82 + 0.26 * wet) * (0.93 + 0.14 * vn(m * 0.6));
  // the wet glass mirrors the night
  vec3 V = normalize(cameraPosition - vWorld), N = normalize(vN); float F = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0); vec3 R = reflect(-V, N);
  vec3 refl = uSky * (0.4 + 0.6 * smoothstep(-0.2, 0.6, R.y)) * F * (0.6 + 0.8 * wet);
  float steel = step(B, uv.y) * step(uv.y, Tm); c = mix(c, vec3(0.004, 0.005, 0.006), steel);
  float e = max(c.r, max(c.g, c.b)), r = max(refl.r, max(refl.g, refl.b));
  gl_FragColor = vec4(c + refl, r / max(r + e, 1e-4));
}`;
const VERT = /* glsl */`varying vec2 vUv; varying vec3 vWorld, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

/** S = plan.js SCREENS. Returns { group (O2 metres), late: [meshes for rig.late], ready, frame(f, camO2), lamps: [...] (for lampsAt), stats }. */
export function makeScreens(rig, S) {
  const group = new THREE.Group(); group.name = 'open2-metro-screens'; const late = [], out = [], KM = (rig.K && rig.K.o2 && rig.K.o2.metro) || {}, VK = KM.veil ?? 1, EYE_BOARD = rig.K && rig.K.openEyeBoard ? 1 : 0 /* v11 owner10 openeye: 0 (the default) = THE EYE FLOATS FREE: no face, no rectangular veil, no projectors on a frame; ?k={"openEyeBoard":1} = the board as it was */;      // (?k={"o2":{"metro":{"veil":0}}}: no veil)
  const WHITE = [0.80, 0.90, 1.0];
  for (const s of S) {
    const n = new THREE.Vector3(...s.n).normalize(), R = new THREE.Vector3(n.z, 0, -n.x).normalize(), U = new THREE.Vector3().crossVectors(n, R), w = s.w, h = w * 9 / 22;      // (the lit face keeps the telescreen's 22 : 9; what is left of the housing is louvres: ranks.js / bridge.js)
    const basis = new THREE.Matrix4().makeBasis(R, U, n), yc = s.at[1] + (s.h - h) / 2, at = new THREE.Vector3(s.at[0], yc, s.at[2]);                                         // the face sits at the top of its housing
    const tele = createTelescreen(rig.engine, { frame: false, seed: 11 + out.length * 6, glow: 0, lightGain: 0, position: [at.x + O2_ORIGIN[0], at.y + O2_ORIGIN[1], at.z + O2_ORIGIN[2]], title: 'RELEASE REVIEW', sloganPeriod: 1e6, slogans: ORDERS,
      // v11 owner10 eye: (THE EYE is the hologram before this face, as in the hall: the face keeps its board and is otherwise dark; `mean` = the light the old picture gave, EYE_REF)
      ...(s.name === 'eye' && !KM.noHolo ? { holo: { panel: 0, light: 0, mean: EYE_REF / 1.0, ...((KM.eyeBare ?? 1) ? { words: 0 } : {}) /* v11 eye5 hall: the Eye's board is BARE: no strip, no counter, no words under it (the owner's law for the Eye; ?k={"o2":{"metro":{"eyeBare":0}}} = as it was) */ } } : {}) });
    tele.group.quaternion.setFromRotationMatrix(basis); tele.group.updateMatrixWorld(true);
    tele.setState({ tint: WHITE, bandTint: WHITE, notice: 'CANDIDATES 2349', autoBlink: false, slogan: s.name === 'eye' ? 0 : s.name === 'review' ? 1 : 2 });
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: false, uniforms: { tPic: { value: tele.textures.picture }, tBand: { value: tele.textures.band }, uGain: { value: 3.4 }, uBandGain: { value: 6.0 }, uLevel: { value: 1 }, uSize: { value: new THREE.Vector2(w, h) }, uSky: { value: new THREE.Vector3(0.19, 0.29, 0.5) } } });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); face.matrixAutoUpdate = false; face.matrix.copy(basis).setPosition(at); face.name = 'open2-metro-screen-' + s.name; group.add(face); if (s.name === 'eye' && !EYE_BOARD && !KM.noHolo) face.visible = false;      // v11 owner10 openeye: the dark glass behind the Eye is not hung
    // the haze before it shines: a card half as large again, its colour the face's own average (measured by the telescreen every frame)
    // (the veil: p = metres from the face's middle on the card; outside the face it falls off with the distance from its edge, inside it is a fourteenth: the picture keeps its blacks: THE EYE is as it was)
    const VM = 7.0, gm = lateMaterial({ color: [0, 0, 0], soft: 2.5, uniforms: { uVeil: { value: new THREE.Vector4(w / 2, h / 2, w + 2 * VM, h + 2 * VM) } },
      body: 'uniform vec4 uVeil; float lateShape() { vec2 p = (vUv - 0.5) * uVeil.zw, e = abs(p) - uVeil.xy; float d = length(max(e, 0.0)), sd = max(e.x, e.y); return exp(-d / 2.1) * (1.0 - smoothstep(4.5, 7.0, d)) * mix(0.07, 1.0, smoothstep(-0.9, 0.0, sd)); }' });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * VM, h + 2 * VM), gm); card.matrixAutoUpdate = false; card.matrix.copy(basis).setPosition(at.clone().addScaledVector(n, 0.6)); card.frustumCulled = false; card.name = 'open2-metro-screenglow-' + s.name; if (!(s.name === 'eye' && !EYE_BOARD && !KM.noHolo)) /* v11 owner10 openeye: (the veil is a rectangle, brightest at the face's frame: it goes with the face; the Eye keeps its own round glow) */ late.push(card);
    // v11 owner10 eye: the same hologram as the hall's (src/world/holoeye.js), hung before the face's picture field, projected from the face's corners
    let holo = null; if (s.name === 'eye' && !KM.noHolo) { const NEW_EYE = KM.eyeNew ?? 1, HR = NEW_EYE ? (KM.eyeR ?? (EYE_BOARD ? 3.0 : 4.2) /* v11 owner10 openeye: (free of its board it need not fit inside one: 1.4 times the size, 0.9 m higher; ?k={"o2":{"metro":{"eyeR":3,"eyeY":0.3}}} = the size it had) */) : 3.3, c = NEW_EYE ? [0, EYE_BOARD ? 0.3 : (KM.eyeY ?? 1.2), KM.eyeZ ?? 1.1] /* v11 eye5 hall p3: (2.75 at 2.6 m before its face: from o2_yard's lens, far to one side, it stood over the left 55 % of its board and the right 45 % was black: fault N76. Larger and 1.1 m before the face: it stays on the middle of its board from every lens of the opening) */ : [0, 0.9, 4.2] /* v11 eye5 hall: (the living Eye: smaller and nearer its face, so its lids stay inside the board's frame from below) */, hw = w / 2 - 0.4, hh = h / 2 - 0.3;
      holo = createHoloEye({ /* v11 eyeswarm integ: (round 2) ONE EYE IN THE WHOLE FILM: the swarm's, here too (round 1 kept today's with `swarm: 0`: small in the yard its seven rings read as loops; orbits now draw the globe and one ring at this size) */ swarm: NEW_EYE /* v11 eye5 hall: THE OPENING TAKES THE FILM'S LIVING EYE (sheets/yard_new_vs_old.jpg: the old one is a diagram of rings; this reads as an eye at once). ?k={"o2":{"metro":{"eyeNew":0}}} = the old one */ /* v11 eyeswarm integ: (round 3) THE OPENING KEEPS TODAY'S EYE: three critics: the swarm's was paler and greyer there and no clearer; the opening is the owner's bar. Take this out to try the swarm's again */, radius: HR, seed: 7, params: { body: { gain: 2.4, plateDark: 0.5 }, iris: { gain: NEW_EYE ? 3.2 : 2.2 } /* v11 eye5 hall: */, orbits: { rings: 0.4, glyphs: 0, field: 0.3, craft: 0.5, small: 3 } } /* v11 eyeswarm integ: (round 2: small and out of focus in the yard it must be a lit globe first: its plates let the glow through, its one ring steps back) */, emitters: (EYE_BOARD ? [[-hw, hh], [hw, hh], [-hw, -0.2], [hw, -0.2]] : [] /* v11 owner10 openeye: (no board, no projectors at its corners and no beams from them) */).map(([x, y]) => [x - c[0], y - c[1], 0.3 - c[2]]) });
      holo.group.quaternion.setFromRotationMatrix(basis); holo.group.position.copy(at).addScaledVector(R, c[0]).addScaledVector(U, c[1]).addScaledVector(n, c[2]); holo.group.name = 'open2-metro-holo-eye'; group.add(holo.group); }
    out.push({ s, tele, mat, gm, at, n, w, h, holo, level: s.name === 'review' ? 0.9 * (KM.clock ?? 0) /* v11 eye5 hall: the clock board beside the Eye is out (FAULTS r2z: 'no clock beside the Eye'; clock: 1 = as it was) */ : s.name === 'count' ? 0.85 * (KM.count ?? 0) /* v11 eye5 hall p2: the count board beside the Eye is out too (fault #3: it still read CANDIDATES IN REVIEW; count: 1 = as it was) */ : 1, avg: new THREE.Color() });
    if (s.name !== 'eye' && !(out[out.length - 1].level > 0) && (KM.dead ?? 0) === 0) face.visible = false;      // v11 eye5 hall p3: (fault N76: 'a second billboard is a dead black rectangle': a board that shows nothing is not hung: the clock's and the count's faces go with their pictures; clock: 1 / count: 1 bring each back)
  }
  // the clock and the count, as functions of the frame
  const p2 = v => String(v).padStart(2, '0'), clockAt = f => { const c = 23 * 3600 + 41 * 60 + 7 + Math.floor(Math.max(f, 0) / 24); return p2(Math.floor(c / 3600) % 24) + ':' + p2(Math.floor(c / 60) % 60) + ':' + p2(c % 60); };
  const countAt = f => 2349 - Math.floor(Math.max(0, f / 24 * (MAP.YARD.file.speed / MAP.YARD.file.pitch) + 0.35));
  const say = f => { const n = countAt(f); if (out[1]) { out[0].tele.setState({ say: { on: 1, text: clockAt(f) }, notice: 'CANDIDATES ' + n }); out[1].tele.setState({ say: { on: 1, text: 'CANDIDATES' + COUNT_PAD + '\nIN REVIEW' + COUNT_PAD + '\n' + n + COUNT_PAD }, notice: 'YARD 4' }); } if (out[2]) out[2].tele.setState({ notice: 'CANDIDATES ' + n }); };
  say(0);
  const ready = Promise.all(out.map(o => o.tele.ready));
  const eye = out[2] || null;
  /** once a frame: f = frame of the flight, cam = the lens (O2 metres) */
  function frame(f, cam) { const t = f / 24; say(f);
    if (eye) {      // ---- THE EYE: it sweeps its files; it finds the lens (frames 73 to 76); it blinks once (80 .. 84 .. 88); it stays on the lens ----
      const B = (MAP.CITY && MAP.CITY.eye && MAP.CITY.eye.blink) || [80, 84, 88], look = sm((f - 73) / 3), blink = f <= B[1] ? sm((f - B[0]) / (B[1] - B[0])) : 1 - sm((f - B[1]) / (B[2] - B[1]));
      // (a picture of an eye that looks straight out of its screen looks at whoever looks at it: to find the lens is to come to the middle; then it follows it a little)
      const gz = saccade(t, [{ t: 0, x: 0.45, y: -0.5 }, { t: 1.1, x: -0.35, y: -0.6 }, { t: 2.2, x: 0.15, y: -0.72 }]), fx = 0.05 * Math.sin((f - 112) * 0.11), fy = -0.04 - 0.05 * sm((f - 118) / 16);
      eye.tele.setGaze(gz[0] + (fx - gz[0]) * look, gz[1] + (fy - gz[1]) * look);
      eye.tele.setState({ blink: blink * 0.98, lid: 1 + 0.3 * sm((f - 74) / 3) * (1 - sm((f - 124) / 14)), pupil: 0.3 - 0.14 * look, brightness: 1 }); eye.level = 1;
      // v11 owner10 eye: the hologram: it surveys its yard (three places, turning slowly from one to the next), comes round to THE LENS as the saccade ends (frames 70 to 78) and
      // stays on it; it does not blink (a god does not): its pupil closes on the lens and a ring of light leaves it (80 to 100)
      if (eye.holo) { const H = eye.holo, P = H.group.position, Rr = new THREE.Vector3(eye.n.z, 0, -eye.n.x).normalize(), pt = (x, y, d) => [P.x + eye.n.x * d + Rr.x * x, P.y + y, P.z + eye.n.z * d + Rr.z * x];
        const K = [pt(-16, -15, 34), pt(12, -16, 40), pt(-4, -17, 26)], u1 = sm((t - 0.9) / 0.9), u2 = sm((t - 2.0) / 0.9), lk = sm((f - 70) / 8);
        const a = K[0].map((v, i) => v + (K[1][i] - v) * u1 + (K[2][i] - K[1][i]) * u2), c = cam && cam.pos ? (cam.pos.isVector3 ? [cam.pos.x, cam.pos.y, cam.pos.z] : cam.pos) : a;
        H.aim(a.map((v, i) => v + (c[i] - v) * lk)); H.setState({ level: 1 + 0.35 * Math.sin(Math.PI * sm((f - 78) / 22)), pupil: 0.62 - 0.4 * lk, open: 1 + 0.12 * lk, pulse: sm((f - 80) / 20), gain: KM.holoGain ?? 1 }); H.update(t); eye.tele.setState({ holoLevel: H.state.level }); } }
    for (const o of out) { o.tele.update(t, null); o.mat.uniforms.uLevel.value = o.level; const a = o.tele.average, k = 3.4 * o.level * VEIL * VK; o.gm.uniforms.uLateColor.value.setRGB(a.r * k, a.g * k, a.b * k); o.avg.setRGB(a.r * 3.4 * o.level, a.g * 3.4 * o.level, a.b * 3.4 * o.level); } }
  return { group, late, ready, frame, list: out, clockAt, countAt,
    /** how much of its full light THE EYE's face sends now (1 = open and looking; it falls as it blinks): for what it throws on the steel round it and on the yard */
    eyeLevel: () => (eye ? Math.min(1.6, Math.max(eye.tele.average.r, eye.tele.average.g, eye.tele.average.b) / EYE_REF) : 0),      // (v11 owner10 eye: with the hologram this is its level: the telescreen's mean carries it, opts.holo.mean)
    lamps: () => out.map(o => ({ pos: [o.at.x, o.at.y, o.at.z], color: WHITE, radiance: 14 * o.level, r: o.w / 2, h: o.h, kind: 'screen:' + o.s.name, n: [o.n.x, o.n.y, o.n.z] })),
    stats: () => ({ triangles: out.length * 4, drawCalls: out.length * 2, textures: out.flatMap(o => [[o.s.name + '-picture', 440, 145], [o.s.name + '-band', 880, 60]]) }) };
}
