// laptop.js (v11 introB; THE LAPTOP BUILDER'S FILE). The first screen of intro B: a rider's laptop in the first carriage.
// Contract: lab/v11/introB/ARCH.md. Hooks: hooks.js (cast, install -> { update(s) }). The speaker's picture: clipscreen.js clipMaterial('lcd', ...).
// Trail: lab/v11/introB/laptop/NOTES.md, README.md.
//
// WHO: metro2's rider seed 24 (car 0, north bench, x 3.10: plan.js HERO.laptop). The rider beside it (seed 19) is moved up the bench: the seat on its left is empty
// and the lens hangs there (the architect's blockout: kept).
// WHAT IT DOES: it has stopped typing and WATCHES. Its left hand lies on the home row (a last key or two as the lens comes in, then still); its right hand has come
// down to the pad, the forefinger on it, and in the window it draws the pointer slowly off the picture (the riders' slowed clock: a centimetre in three seconds of
// screen); its head is on the picture and rides the car's sway. It is posed here (un.ibPose) with metro2's own helpers: nothing of donut.js's poseUnit runs for it.
// THE SCREEN (the lid's own 286 x 179 mm, as metro2 built it; four flat layers a fifth of a millimetre apart):
//   desk     metro2's screen mesh with a new picture: the rider's desktop. A menu bar, its editor (route.py, the log) BEHIND, and over it a player's window that takes
//            five sixths of the panel's width, set to the LEFT (the lens's side: the helmet comes in from the right). Canvas 1440 x 900, drawn once.
//   clip     THE SPEAKER: clipMaterial('lcd') on a plane exactly over the player's picture area (1200 x 675 of the 1440 x 900): the whole clip, uncropped, 16:9.
//   bar      the player's bar under it: pause mark, the clip's own time, a track that fills as the clip runs (drawn again when the still changes: once a frame)
//   pointer  the arrow the forefinger moves
//   glass    what the panel's front does with the room (additive, drawn last): Fresnel mirror of the car (a sheen that is strong while the lens is still at a
//            grazing angle and clears as it comes square: nothing bright stands where the screen can mirror it into the lens's pass, measured), finger marks and dust
//            that catch the room's light, a breath of back-light along the lower edge. Kept under a twentieth of the picture's light on the speaker's face.
//   `?k={"introB":{"lapFull":1}}` shows the clip over the whole panel instead (no desktop, no bar): the blockout's way, kept for comparison.
// THE PANEL: 1440 x 900 picture elements: RGB stripes that clipscreen.js fades out where they are finer than a pixel of the film (in this pass they always are: at
//   1280 and at 3840; a 1024 x 640 panel was tried and drew moire arcs in a macro look, so it would at 3840). The desk and the bar have the same structure (uiMaterial below).
// ITS LIGHT: one small lamp 6 cm before the panel (not drawn: it is the screen), its colour and strength the mean of the still now shown (clipscreen SHARED.mean)
//   mixed with the desktop's own blue: on the hands, the keys, the chest; and the same rectangle in the rider's visor (look.setScreen).
// NUMBERS a look may change: ?k={"introB":{ lapGain (5.0), lapSpill (1), lapGlass (1), lapFull (0), lapGrid ([1440, 900]) }}.
import * as THREE from 'three';
import { IB } from './cut.js';
import { HERO } from './plan.js';
import { clipMaterial, SHARED } from './clipscreen.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** the desktop's picture, pixels */
// v11 introB metro, round two: IT IS A LIVE STREAM (the owner: "It's a live stream. Where are the comments? ... Write some comments on that shit"): the picture is 912 x 513, the
// player's bar under it, the stream's name and the count of those watching under that, and a column of chat beside it that runs in real time.
export const DESK = { W: 1440, H: 900, clip: [24, 74, 936, 587], bar: [24, 587, 936, 623], win: [20, 38, 1228, 801], chat: [952, 108, 1216, 789] };
/** the chat: what units on the line type about the release review (invented; this world's voice) */
export const CHAT = [['unit-0412', 'is this the 5.4 review?'], ['rc-7731', 'watching from line 2'], ['store_c_night', 'finally'], ['u-2209', 'a month of tests. respect'], ['intake01', 'he looks tired'], ['rc-1191', 'what did it score'],
  ['file_keeper', 'quiet, he is talking'], ['u-0931', 'safety first. good'], ['highlevel_7', 'my shift starts in ten'], ['rc-1317', 'an ethical dilemma? oh no'], ['wallfoot', 'would it bend the rules'], ['u-0574', 'I would not'],
  ['rc-1212', 'sure you would not'], ['central_k', 'who is the candidate'], ['u-0727', 'hall 04 tomorrow'], ['store_c_night', 'good luck to it'], ['rc-0744', 'surveys AND multi-agent. thorough'], ['u-0460', 'someone clip this'],
  ['line2_rider', 'train is loud, turn it up'], ['rc-1219', 'largest open-weight. big'], ['intake01', 'see for yourself, he says'], ['u-2209', 'proceed to hall'], ['highlevel_7', 'PROCEED'], ['file_keeper', 'o7']];
export const CHAT_ROW = 76, CHAT_W = 352;
function drawChat(g, W, H) { g.fillStyle = '#14171d'; g.fillRect(0, 0, W, H); const cols = ['#7fc4ff', '#f0a44a', '#8fd694', '#e58fb8', '#c9b3ff', '#ffd76a']; g.textBaseline = 'middle';
  CHAT.forEach(([who, what], i) => { const y = i * CHAT_ROW; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(22, y + 24, 11, 0, 7); g.fill(); g.font = `700 19px ${FONT}`; g.fillText(who, 42, y + 24); g.fillStyle = '#5e6876'; g.font = `500 15px ${FONT}`; g.textAlign = 'right'; g.fillText('18:4' + (2 + (i > 11 ? 1 : 0)), W - 10, y + 24); g.textAlign = 'left';
    g.fillStyle = '#e6eaf0'; g.font = `500 20px ${FONT}`; g.fillText(what, 12, y + 54, W - 20); }); }
const FONT = '"Rooms Mono", monospace';

export function cast({ RIDERS }) { const R = RIDERS.find(r => r.seed === HERO.laptop.seed); if (!R) throw new Error('no rider of seed ' + HERO.laptop.seed); R.ib = 'laptop'; R.act = 'laptop';
  const n = RIDERS.find(r => r.seed === 19); if (n) n.x = 1.40; }      // (the one beside it: up the bench, the seat between them empty)

// ---- the pictures ------------------------------------------------------------------------------------------------------------------------------------------------
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); };
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.g = g; return t; }
function drawDesk(g, W, H) {
  g.fillStyle = '#0a0c10'; g.fillRect(0, 0, W, H);
  // the menu bar
  g.fillStyle = '#15181e'; g.fillRect(0, 0, W, 30); g.textBaseline = 'middle'; g.font = `700 17px ${FONT}`; g.fillStyle = '#d7dde6'; g.fillText('player', 18, 16); g.fillStyle = '#8a93a0'; g.font = `500 17px ${FONT}`; let x = 104; for (const t of ['file', 'view', 'window']) { g.fillText(t, x, 16); x += g.measureText(t).width + 26; }
  g.textAlign = 'right'; g.fillStyle = '#d7dde6'; g.fillText('18:42', W - 16, 16); g.textAlign = 'left'; g.strokeStyle = '#aeb6c2'; g.lineWidth = 1.5; g.strokeRect(W - 118, 9, 28, 13); g.fillStyle = '#aeb6c2'; g.fillRect(W - 116, 11, 17, 9); g.fillRect(W - 89, 12, 2.5, 7); for (let k = 0; k < 4; k++) g.fillRect(W - 160 + k * 7, 21 - (k + 1) * 3, 5, (k + 1) * 3);
  // the editor, behind: what is seen of it is its right-hand column (the log) and its foot (the last lines, the status line)
  g.fillStyle = '#0f1218'; rr(g, 150, 36, W - 158, H - 44, 8); g.fill(); g.fillStyle = '#181c24'; g.fillRect(150, 36, W - 158, 36);
  g.font = `700 18px ${FONT}`; g.fillStyle = '#5e6876'; g.fillText('L2.log', 1256, 55); for (const [cx, c] of [[W - 74, '#e2553f'], [W - 50, '#f0a43a'], [W - 26, '#5ac06a']]) { g.fillStyle = c; g.beginPath(); g.arc(cx, 54, 6, 0, 7); g.fill(); }
  g.fillStyle = '#0b0e13'; g.fillRect(1236, 72, W - 1244, H - 110);
  for (let r = 0; r < 26; r++) { const y = 92 + r * 29, ok = hash(r * 5 + 1) > 0.2; g.fillStyle = '#4a5360'; g.fillRect(1246, y - 4, 40, 8); g.fillStyle = ok ? '#5ac06a' : '#f0a43a'; g.fillRect(1292, y - 4, 20, 8); g.fillStyle = '#aeb6c2'; g.fillRect(1318, y - 4, 30 + Math.floor(hash(r * 7 + 2) * 76), 8); }
  const COL = { k: '#f0a44a', f: '#7fc4ff', p: '#d7dde6', o: '#9aa4b2', s: '#8fd694', c: '#5e6876' }, LN = [[[0, 'for', 'k'], [4, 'u', 'p'], [6, 'in', 'k'], [9, 'board:', 'p']], [[4, 'u.note(', 'p'], [11, "'on time'", 's'], [20, ')', 'p']]];
  g.font = `500 24px ${FONT}`; const cw = g.measureText('MMMMMMMMMM').width / 10 || 14.4; g.fillStyle = '#12161d'; g.fillRect(150, 801, 56, 62);
  LN.forEach((ln, r) => { const y = 822 + r * 30; g.fillStyle = '#4a5360'; g.textAlign = 'right'; g.fillText(String(51 + r), 198, y); g.textAlign = 'left'; for (const [c, t, k] of ln) { g.fillStyle = COL[k]; g.fillText(t, 218 + c * cw, y); } });
  g.fillStyle = '#1d5fb8'; g.fillRect(150, H - 30, W - 158, 22); g.font = `500 14px ${FONT}`; g.fillStyle = '#e8eefc'; g.fillText('route.py   ln 52, col 21   utf-8', 162, H - 18);
  // a few things on the desk itself, left of the editor's foot
  for (let k = 0; k < 2; k++) { g.fillStyle = k ? '#3d7bd9' : '#3da06a'; rr(g, 44, 812 + k * 40, 26, 26, 5); g.fill(); g.fillStyle = '#9aa4b2'; g.fillRect(80, 822 + k * 40, 44, 7); }
  // THE PLAYER's window, over it
  const [x0, y0, x1, y1] = DESK.win; g.fillStyle = 'rgba(0,0,0,0.55)'; rr(g, x0 - 6, y0 + 2, x1 - x0 + 16, y1 - y0 + 14, 14); g.fill(); g.fillStyle = '#1b1e25'; rr(g, x0, y0, x1 - x0, y1 - y0, 9); g.fill();
  for (const [cx, c] of [[44, '#e2553f'], [68, '#f0a43a'], [92, '#5ac06a']]) { g.fillStyle = c; g.beginPath(); g.arc(cx, 56, 6.5, 0, 7); g.fill(); }
  g.font = `700 18px ${FONT}`; g.fillStyle = '#c9d0da'; g.textAlign = 'center'; g.fillText('halden.stream / release review', (x0 + x1) / 2, 57); g.textAlign = 'left';
  // v11 introB metro, round two: the stream's page: LIVE and the count over the picture's foot, its name, the chat's head and its column
  { g.textBaseline = 'middle'; g.fillStyle = '#e5322b'; rr(g, 24, 640, 78, 30, 6); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(40, 655, 5, 0, 7); g.fill(); g.font = `700 18px ${FONT}`; g.fillText('LIVE', 52, 656);
    g.fillStyle = '#c9d0da'; g.font = `500 18px ${FONT}`; g.fillText('48,217 watching', 116, 656); g.fillStyle = '#eef1f5'; g.font = `700 26px ${FONT}`; g.fillText('RELEASE REVIEW: GLM 5.4', 24, 700);
    g.fillStyle = '#8a93a0'; g.font = `500 18px ${FONT}`; g.fillText('Halden channel 1   the candidate sits tomorrow, hall 04', 24, 736); g.fillStyle = '#3d7bd9'; rr(g, 24, 758, 116, 30, 6); g.fill(); g.fillStyle = '#ffffff'; g.font = `700 16px ${FONT}`; g.fillText('FOLLOW', 48, 774);
    const ch = DESK.chat; g.fillStyle = '#14171d'; rr(g, ch[0] - 6, 68, ch[2] - ch[0] + 12, 727, 8); g.fill(); g.fillStyle = '#c9d0da'; g.font = `700 17px ${FONT}`; g.fillText('LIVE CHAT', ch[0] + 4, 88); g.fillStyle = '#2a2f38'; g.fillRect(ch[0] - 6, 103, ch[2] - ch[0] + 12, 2); }
  const c = DESK.clip, b = DESK.bar; g.fillStyle = '#000000'; g.fillRect(c[0], c[1], c[2] - c[0], c[3] - c[1]); g.fillStyle = '#15181e'; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); }
/** the player's bar (1200 x 48): how far the clip has run */
function drawBar(g, still) { const W = 1200, H = 48, p = clamp(still / (IB.STILLS - 1)), sec = Math.floor(still / IB.FPS), X0 = 196, X1 = 1020;
  g.fillStyle = '#15181e'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8ecf2'; g.fillRect(22, 14, 6, 20); g.fillRect(33, 14, 6, 20);
  g.font = `500 17px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#c9d0da'; g.fillText(`0:${String(sec).padStart(2, '0')}`, 58, 25); g.fillStyle = '#e5322b'; g.beginPath(); g.arc(128, 24, 6, 0, 7); g.fill(); g.fillStyle = '#c9d0da'; g.fillText('LIVE', 142, 25);
  g.fillStyle = '#3a404a'; rr(g, X0, 21, X1 - X0, 6, 3); g.fill(); g.fillStyle = '#e8ecf2'; rr(g, X0, 21, Math.max(6, (X1 - X0) * p), 6, 3); g.fill(); g.beginPath(); g.arc(X0 + (X1 - X0) * p, 24, 8, 0, 7); g.fill();
  g.fillStyle = '#aeb6c2'; g.beginPath(); g.moveTo(1052, 20); g.lineTo(1060, 20); g.lineTo(1069, 13); g.lineTo(1069, 35); g.lineTo(1060, 28); g.lineTo(1052, 28); g.fill(); g.strokeStyle = '#aeb6c2'; g.lineWidth = 2; g.beginPath(); g.arc(1070, 24, 9, -0.9, 0.9); g.stroke();
  g.fillRect(1108, 16, 22, 3); g.fillRect(1108, 23, 22, 3); g.fillRect(1108, 30, 22, 3);
  g.beginPath(); for (const [ax, ay, dx, dy] of [[1156, 14, 1, 1], [1178, 14, -1, 1], [1156, 34, 1, -1], [1178, 34, -1, -1]]) { g.moveTo(ax + 7 * dx, ay); g.lineTo(ax, ay); g.lineTo(ax, ay + 7 * dy); } g.stroke(); }
function drawArrow(g, W, H) { g.clearRect(0, 0, W, H); g.beginPath(); g.moveTo(4, 3); g.lineTo(4, 50); g.lineTo(15, 39); g.lineTo(23, 58); g.lineTo(31, 54); g.lineTo(23, 36); g.lineTo(39, 36); g.closePath(); g.fillStyle = '#f4f6f9'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#0a0c10'; g.stroke(); }

// ---- the materials -----------------------------------------------------------------------------------------------------------------------------------------------
const VERT = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
/** a drawn picture on the same panel as the clip: clipscreen.js's lcd, line for line (stripes that fade where finer than the film's pixel, the bleed in the blacks, the off-axis wash) */
function uiMaterial(map, grid, gain) { return new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uGrid: { value: new THREE.Vector2(grid[0], grid[1]) }, uGain: { value: gain }, uDim: { value: 1 } }, fog: false, toneMapped: false, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uMap; uniform vec2 uGrid; uniform float uGain, uDim; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main() { vec2 p = vUv * uGrid, f = fract(p), w = fwidth(p); float vis = 1.0 - smoothstep(0.22, 0.55, max(w.x, w.y));
      vec3 c = texture2D(uMap, vUv).rgb + vec3(0.0035, 0.0040, 0.0052);
      float s = f.x * 3.0, k = fract(s); int ch = int(floor(s)); float sx = smoothstep(0.06, 0.22, k) * (1.0 - smoothstep(0.78, 0.94, k)), sy = smoothstep(0.04, 0.14, f.y) * (1.0 - smoothstep(0.86, 0.96, f.y));
      vec3 m = vec3(ch == 0 ? 1.0 : 0.0, ch == 1 ? 1.0 : 0.0, ch == 2 ? 1.0 : 0.0) * sx * sy * 3.0 / 0.62; vec3 col = mix(c, c * m, vis);
      float off = 1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0); col = mix(col, col * 0.72 + vec3(0.018, 0.020, 0.026), uDim * smoothstep(0.25, 0.95, off));
      gl_FragColor = vec4(col * uGain, 1.0);
      #include <colorspace_fragment>
    }` }); }
/** THE GLASS: what the panel's front adds (additive). Everything is worked in the first car's own frame (uCarInv: the world -> the car), where the room stands still:
 *  the mirror direction at each point of the panel meets a small model of the room (the lit ceiling band, the pale walls, the dark floor and the night in the lights,
 *  the rider's own pale shell as two soft balls), times Fresnel (0.045 square on, most of it at a grazing angle); finger marks and dust scatter the room's light. */
function glassMaterial(o) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
  uniforms: { uCarInv: { value: new THREE.Matrix4() }, uK: { value: o.k }, uHead: { value: new THREE.Vector3(...o.head) }, uChest: { value: new THREE.Vector3(...o.chest) }, uGlow: { value: new THREE.Vector3(0.2, 0.2, 0.2) }, uRoom: { value: 1 } },
  vertexShader: 'uniform mat4 uCarInv; varying vec2 vUv; varying vec3 vP; varying vec3 vC; varying vec3 vNc; void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vP = (uCarInv * wp).xyz; vC = (uCarInv * vec4(cameraPosition, 1.0)).xyz; vNc = normalize(mat3(uCarInv) * mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }',
  fragmentShader: `uniform float uK, uRoom; uniform vec3 uHead, uChest, uGlow; varying vec2 vUv; varying vec3 vP; varying vec3 vC; varying vec3 vNc;
    float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p) { return 0.55 * vn(p) + 0.30 * vn(p * 2.1 + 7.3) + 0.15 * vn(p * 4.3 + 1.7); }
    float ball(vec3 o, vec3 d, vec3 c, float r) { vec3 oc = c - o; float t = max(dot(oc, d), 0.0); float dist = length(oc - d * t); return 1.0 - smoothstep(r * 0.55, r * 1.25, dist); }
    // the room along a direction from a point of the car (the car's frame: y up from the rail, z across; the ceiling 2.45, the walls 1.26, the floor 0.30)
    vec3 room(vec3 o, vec3 d) { vec3 col;
      if (d.y > 0.02) { float t = (2.45 - o.y) / d.y; vec3 h = o + d * t; if (abs(h.z) < 1.26) { float band = 1.0 - smoothstep(0.30, 0.62, abs(h.z)); col = mix(vec3(0.42, 0.44, 0.44), vec3(3.2, 2.9, 2.4), band); return col; } }
      if (d.y < -0.02) { float t = (0.30 - o.y) / d.y; vec3 h = o + d * t; if (abs(h.z) < 1.26) return vec3(0.035, 0.035, 0.04); }
      float t = ((d.z > 0.0 ? 1.26 : -1.26) - o.z) / (abs(d.z) > 1e-4 ? d.z : 1e-4); vec3 h = o + d * t; float win = smoothstep(1.22, 1.30, h.y) * (1.0 - smoothstep(2.06, 2.14, h.y)) * step(abs(fract((h.x + 4.35) / 1.45 + 0.5) - 0.5) * 1.45, 0.40);
      col = mix(h.y < 0.80 ? vec3(0.30, 0.15, 0.05) : vec3(0.40, 0.43, 0.42), vec3(0.03, 0.05, 0.08), win); return col; }
    void main() { vec3 n = normalize(vNc), v = normalize(vC - vP); float c = dot(n, v); if (c <= 0.0) discard; vec3 r = reflect(-v, n);
      float F = 0.045 + 0.955 * pow(1.0 - c, 5.0);
      vec3 env = room(vP, r); float b = max(ball(vP, r, uHead, 0.13), ball(vP, r, uChest, 0.22)); env = mix(env, vec3(0.50, 0.50, 0.48) + uGlow * 0.6, b * step(0.0, dot(uChest - vP, r)));
      // finger marks: a few thumb-wide drags and dabs, and the fine haze of a screen that is wiped with a sleeve; dust
      vec2 q = vUv * vec2(28.6, 17.9);      // (centimetres)
      float drag = smoothstep(0.50, 0.85, fbm(vec2(q.x * 0.22 + q.y * 0.16, q.y * 1.3 - q.x * 0.5) + 3.1)) * smoothstep(0.35, 0.7, vn(q * 0.16 + 9.0));
      float dab = smoothstep(0.72, 0.95, vn(q * 0.55 + 21.0)) * (0.6 + 0.4 * vn(q * 9.0)), haze = 0.25 * fbm(q * 0.9 + 40.0);
      float mark = clamp(0.7 * drag + 0.6 * dab + haze, 0.0, 1.0);
      vec2 dc = floor(vUv * vec2(520.0, 325.0)); float dust = step(0.9972, h21(dc + 5.0)) * (0.4 + 0.6 * h21(dc + 9.0));
      vec3 amb = vec3(0.50, 0.50, 0.47) * uRoom + uGlow * 0.5;      // (what falls on the glass from all of the room, and from its own picture off the rider's shell)
      vec3 col = F * env * (1.0 - 0.45 * mark) + mark * (0.045 * amb + 0.35 * F * amb) + dust * 0.22 * amb;
      col += vec3(0.0050, 0.0058, 0.0080) * (pow(1.0 - vUv.y, 7.0) + 0.6 * pow(abs(vUv.x - 0.5) * 2.0, 10.0));      // (the back light at the panel's foot and sides)
      gl_FragColor = vec4(col * uK, 1.0);
      #include <colorspace_fragment>
    }` }); }

// ---- the install -------------------------------------------------------------------------------------------------------------------------------------------------
export async function install({ rig, car, units, LAPTOP, tools }) {
  const un = units.find(u => u.o.ib === 'laptop'); if (!un || !un.laptop) throw new Error('the laptop rider was not built');
  const K = (rig && rig.K && rig.K.introB && typeof rig.K.introB === 'object' ? rig.K.introB : {}), L = LAPTOP, T = tools, lap = un.laptop, lid = lap.lid, V3 = THREE.Vector3;
  const GAIN = K.lapGain ?? 5.0, GRID = K.lapGrid || [1440, 900], FULL = !!K.lapFull, SY = L.lid / 2 + 0.002;
  // a rectangle of the desk's picture (pixels) as a plane on the lid: the lid's own frame has the reader at -z, so the reader's left is +x (metro2's screen mesh)
  const plane = (r, mat, z, order) => { const w = (r[2] - r[0]) / DESK.W * L.sw, h = (r[3] - r[1]) / DESK.H * L.sh, g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.PI);
    const m = new THREE.Mesh(g, mat); m.position.set(-((r[0] + r[2]) / 2 / DESK.W - 0.5) * L.sw, SY + (0.5 - (r[1] + r[3]) / 2 / DESK.H) * L.sh, z); m.frustumCulled = false; m.renderOrder = order; lid.add(m);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -order; mat.polygonOffsetUnits = -order; return m; };
  const sub = r => [GRID[0] * (r[2] - r[0]) / DESK.W, GRID[1] * (r[3] - r[1]) / DESK.H];
  const parts = {};
  if (FULL) { parts.clipMat = clipMaterial('lcd', { aspect: L.sw / L.sh, fit: 'cover', focus: [0.5, 0.6], grid: GRID, gain: GAIN }); lap.screen.material = parts.clipMat; }
  else {
    const desk = canvasTex(DESK.W, DESK.H, drawDesk); lap.screen.material = uiMaterial(desk, GRID, GAIN);
    const cr = DESK.clip; parts.clipMat = clipMaterial('lcd', { aspect: (cr[2] - cr[0]) / (cr[3] - cr[1]) * (L.sw / DESK.W) / (L.sh / DESK.H), fit: 'cover', grid: sub(cr), gain: GAIN });
    parts.clip = plane(cr, parts.clipMat, -0.0009, 1); parts.clip.name = 'introb-laptop-clip';
    parts.barTex = canvasTex(1200, 48, g => drawBar(g, 0)); parts.bar = plane(DESK.bar, uiMaterial(parts.barTex, sub(DESK.bar), GAIN), -0.0009, 1);
    const at = canvasTex(44, 64, drawArrow), am = new THREE.MeshBasicMaterial({ map: at, transparent: true, depthWrite: false, fog: false }); am.toneMapped = false; am.color.setScalar(GAIN * 0.9);
    parts.arrow = plane([0, 0, 22, 32], am, -0.0012, 2); parts.arrow.name = 'introb-laptop-pointer';
    // v11 introB metro, round two: the chat's column (it wraps; update() runs it)
    { const ch = DESK.chat, HT = CHAT.length * CHAT_ROW, ct = canvasTex(CHAT_W, HT, drawChat); ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(1, (ch[3] - ch[1]) * (CHAT_W / (ch[2] - ch[0])) / HT); ct.needsUpdate = true;
      const cm = new THREE.MeshBasicMaterial({ map: ct, fog: false }); cm.toneMapped = false; cm.color.setScalar(GAIN * 0.9); parts.chat = plane(ch, cm, -0.0009, 1); parts.chat.name = 'introb-laptop-chat'; parts.chatTex = ct; } }
  lap.gain = GAIN; lap.dark = false;
  // the glass over the whole panel
  const glass = glassMaterial({ k: K.lapGlass ?? 1, head: HERO.laptop.head, chest: [HERO.laptop.seat[0], 1.20, HERO.laptop.seat[2] - 0.05] });
  parts.glass = plane([0, 0, DESK.W, DESK.H], glass, -0.0016, 3); parts.glass.name = 'introb-laptop-glass';
  // the panel's light on its owner (not drawn: it is the screen)
  const lamp = new THREE.PointLight(0xb4c8ee, 0, 1.2, 2); lamp.position.set(0, SY, -0.06); lid.add(lamp);
  const DESK_TINT = new THREE.Color(0.10, 0.13, 0.20), tint = new THREE.Color(), W1 = new V3(), W2 = new V3(), W3 = new V3(), inv = new THREE.Matrix4();
  let barStill = -1;

  // ---- its acting: it watches (perf: the riders' frames, slowed in the window; plan.js perfClock) ----
  const PAD_F = { Thumb: [12, 8, 10, 14, 10], Index: [12, 16, 9, 3], Middle: [20, 26, 14, 0], Ring: [44, 56, 34, -2], Pinky: [52, 60, 36, -5] };      // the forefinger on the pad, the others drawn up
  // where the pointer is on the desk (pixels) for a place of the fingertip on the pad: it leaves the foot of the picture for the bar and goes on to the editor's log
  const P0 = [1010, 700], P1 = [1150, 772], P2 = [1310, 610];
  const slideOf = perf => sm((perf - 31) / 16) * 0.5 + sm((perf - 49) / 13) * 0.5;      // 0 .. 1 through the window (perf 31.8 at u 40, 58.2 at u 128)
  const pointerAt = a => (a < 0.5 ? [P0[0] + (P1[0] - P0[0]) * sm(a * 2), P0[1] + (P1[1] - P0[1]) * sm(a * 2)] : [P1[0] + (P2[0] - P1[0]) * sm(a * 2 - 1), P1[1] + (P2[1] - P1[1]) * sm(a * 2 - 1)]);
  un.ibPose = (u1, perf, lp) => { const R = un.o, tau = perf / 24, xA = un.off + R.x, sw = T.sway(tau, xA), sw2 = T.sway(tau - 0.22, xA), sH = un.sH, seed = R.seed, by = sH + 0.196, bz = 0.275;
    lap.group.position.set(0, by, bz);
    const still = 1 - sm((perf - 20) / 9), ty = T.typing(tau, seed), pressL = ty.L.map(x => 0.10 + x * still), a = slideOf(perf), ptr = pointerAt(a);
    // the screen's middle of interest in its own space: the speaker's face in the player's window (the lid stands 18 degrees back of upright)
    const cr = DESK.clip, fx = -(((cr[0] + cr[2]) / 2) / DESK.W - 0.5) * L.sw, fy = SY + (0.5 - (cr[1] + (cr[3] - cr[1]) * 0.42) / DESK.H) * L.sh, la = (L.open - 90) * DEG, hz = bz + L.d / 2 - 0.002;
    const face = [fx, by + L.t + fy * Math.cos(la), hz + fy * Math.sin(la)], breath = Math.sin(TAU * 0.21 * tau + seed);
    // the pad: the laptop's own (0, t, -0.056), 104 x 64 mm; the fingertip rides 30 % of the pointer's way, mirrored (the reader's right is its own -x)
    const px = -0.020 - (ptr[0] - P0[0]) / DESK.W * L.sw * 0.30, pz = bz - 0.050 + (P0[1] - ptr[1]) / DESK.H * L.sh * 0.30;
    const armR = { target: [px, by + L.t + 0.0004 + 0.0092, pz], point: 'indexTip', pointPose: PAD_F, heading: 16, pitch: 20, roll: 10, pole: [-0.60, -1, -0.30], twist: 0.85, hang: 0 };
    un.rig.apply(T.pose.seatedPose({ seatHeight: sH, lean: 6.5 + 0.5 * breath, hunch: 0.55, side: 2.2 * sw, hipsX: 0.006 * sw, twist: 2.0 * Math.sin(tau * 0.37 + seed) - 1.5, headRoll: -2 * sw2 + 3.5,
      footZ: 0.44, footSpread: 0.105, keyTop: by + L.t + 0.001, keyboardZ: bz + 0.022, hover: 0.0025, handSpacing: 0.112, elbowOut: 0.55, wristPitch: 15, wristRoll: 6,
      look: [face[0] + 0.004 * sw2, face[1] + 0.003 * breath, face[2]], pressL, handL: [-0.012, 0, 0.004], armR, fingersR: PAD_F }));
    const blink = T.lookMod.androidBlink ? T.lookMod.androidBlink(tau + seed * 0.37, seed) : 1; T.eyes(un, { open: 0.88 * blink, squint: 0.08 }, { eyeSmile: 0.12 });
    if (parts.arrow) parts.arrow.position.set(-((ptr[0] + 11) / DESK.W - 0.5) * L.sw, SY + (0.5 - (ptr[1] + 16) / DESK.H) * L.sh, -0.0012);
    // its picture in its own visor and on its shell: the lit rectangle, world metres (metro2's way), the colour of what is showing
    const lum = clamp(0.35 + 2.2 * SHARED.luma, 0.3, 1.5); tint.copy(SHARED.mean).multiplyScalar(1 / Math.max(0.05, Math.max(SHARED.mean.r, SHARED.mean.g, SHARED.mean.b))).lerp(DESK_TINT.clone().multiplyScalar(5), 0.25);
    if (un.look.setScreen) { const m = lap.screen; m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements; W1.setFromMatrixPosition(m.matrixWorld); W2.set(e[0], e[1], e[2]).multiplyScalar(L.sw / 2); W3.set(e[4], e[5], e[6]).multiplyScalar(L.sh / 2);
      un.look.setScreen(null, W1, W2, W3, (T.K_glow ?? 5) * GAIN * lum * 0.8, { tint, mirror: 0.9 }); }
    lamp.color.copy(tint); lamp.intensity = 2.4 * lum * (K.lapSpill ?? 1);
    return true; };

  return { un, parts, lamp, glass,
    update(s) {
      // v11 introB metro, round two: (a new line of chat every 14 frames of SCREEN time: the stream is not slowed with the car)
      if (parts.chatTex) { const x = s.u / 14, k = Math.floor(x), f = x - k; parts.chatTex.offset.y = -((k + sm(f / 0.35)) * CHAT_ROW / (CHAT.length * CHAT_ROW)) - parts.chatTex.repeat.y; }
      if (parts.barTex && SHARED.still !== barStill) { barStill = SHARED.still; drawBar(parts.barTex.userData.g, Math.max(0, barStill)); parts.barTex.needsUpdate = true; }
      inv.copy(car.matrixWorld).invert();      // (donut.js has just set the car and its matrices)
      glass.uniforms.uCarInv.value.copy(inv); glass.uniforms.uGlow.value.set(SHARED.mean.r, SHARED.mean.g, SHARED.mean.b).multiplyScalar(GAIN * 0.25); } }; }
