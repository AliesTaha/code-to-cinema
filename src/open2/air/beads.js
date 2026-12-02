// air/beads.js (v11 r3 open2, system `air`). THE HANGING RAIN (bible, Amendment B, graft 12; B.1.2 frames 60 to 68; B.1.6 `air`).
// One boom of the Register's crown drains over the place: big drops (4 to 6 mm) fall 157 m in a column 1.6 m in radius at 9.0 m/s. From frame 60 to 68 the lens falls
// inside that column at their speed: the drops hang still and sharp round it while the rings go on turning and the near wall streaks upward. Before 60 and after 68
// the same drops are streaks (the shutter does that: every drop is posed from the sub-frame's own instant).
//
// A drop is not a mesh: it is a card that faces the lens, and its pixels are found by meeting the eye's ray with the drop itself (a flattened, breathing ellipsoid: a
// drop of 5 mm at its falling speed is no sphere), so its outline is exact at any size of frame, and it writes its own depth (the haze, the lens's blur and whatever
// passes behind it see a solid thing). What a drop SHOWS is the place itself: the ray is bent into the water, out of its far side, and followed into air/world.js
// (the sky, the moon, THE REGISTER and its pins ring by ring as they turn, the older Registers, the wall): the whole tower upside down in every bead, from the bead's
// own place, at the sub-frame's own instant; and on its skin the mirror of what is behind the lens, a glint of the moon, of the floods.
//   createBeads({ map, flight, column, O2_ORIGIN }) -> { mesh (for air's group, O2 metres), update(frame, cam, engine), count, near, visible(frame) }
// HARD EDGES kept here: none nearer the lens's own line than column.nearest (0.30 m); a drop that would come within 0.20 m of the lens while it streaks is not drawn;
// 22 of them are placed in the picture of frames 60 to 68 (sixteen sharp, 0.6 to 0.95 m off; six large and soft at the frame's edges), its middle left free.
import * as THREE from 'three';
import { WORLD, WORLD_GLSL } from './world.js';

const hsh = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };

const VERT = /* glsl */`
attribute vec4 aBead;                      // x, y' (its height in the falling column's own frame), z: metres from the column's axis; radius
attribute float aSeed;
uniform float uFall, uTime, uPad, uFallD, uWin; uniform vec2 uViewport;
uniform mat4 uVPa, uVPb;                   // the world to the frame half a window after and before this sub-frame's instant (air.js sliceCams); the window is uWin slices of the shutter
varying vec3 vView, vCentre; varying vec2 vRS; varying float vD;
void main() {
  vD = 0.0;
  vec4 c = modelViewMatrix * vec4(aBead.x, aBead.y - uFall, aBead.z, 1.0);
  float r = aBead.w; vRS = vec2(r, aSeed); vCentre = c.xyz;
  vec3 v = c.xyz + vec3(position.xy * r * uPad, 0.0); vView = v;
  gl_Position = projectionMatrix * vec4(v, 1.0);
  if (length(c.xyz) < 0.20) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);      // never through the lens
  // A DROP THAT WOULD BE A ROW OF DOTS IS NOT DRAWN. A frame is 96 or 128 instants; a drop whose picture moves further in one of them than its own width (a small
  // far one while the lens darts or whips: 54 to 59, 69 to 73) comes out as dots, one an instant (seen in round 8 in the still of frame 73). The large near
  // ones, which overlap themselves from instant to instant, streak and stay; while the lens falls with the drops nothing moves and every one of them is drawn.
  if (uWin > 0.0) {
    vec4 ca = uVPa * (modelMatrix * vec4(aBead.x, aBead.y - uFall - uFallD, aBead.z, 1.0)), cb = uVPb * (modelMatrix * vec4(aBead.x, aBead.y - uFall + uFallD, aBead.z, 1.0));
    if (ca.w > 0.05 && cb.w > 0.05) {
      float D = length((ca.xy / ca.w - cb.xy / cb.w) * 0.5 * uViewport) / uWin, rpx = r * 0.5 * uViewport.y * projectionMatrix[1][1] / max(-c.z, 0.05);
      vD = D;                                // (px of the frame that its picture moves in one instant: the fragment shader lets its points of light go with it)
      if (D > 1.6 * max(rpx, 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }
  }
}`;
const FRAG = /* glsl */`
${WORLD_GLSL}
const float BW1 = 1.0, BW2 = 1.0, BRIM = 0.8, BBIG = 0.8;      /* v11 owner27 skyr10: (set from the old widths measured inside the large drops: work/NOTES.md) */
uniform mat4 projectionMatrix; uniform mat3 uViewRotT; uniform vec3 uCamO2; uniform float uTime, uGlare, uGain, uSpark;
varying vec3 vView, vCentre; varying vec2 vRS; varying float vD;
// the drop: an ellipsoid flattened along the world's up, breathing a little (its two lowest modes), each drop in its own phase
vec3 shapeOf(float seed, float t) { float w = 0.045 * sin(t * (44.0 + 23.0 * seed) + seed * 40.0), fl = 0.80 + 0.06 * seed; return vec3(1.0 + 0.5 * w, fl - w, 1.0 + 0.5 * w); }
void main() {
  float pxm = length(fwidth(vView.xy)) * 0.7071;      /* v11 owner27 skyr10 (N42): a pixel's width on the drop's card, metres: taken from the varying, BEFORE any discard */
  float r = vRS.x; vec3 S = 1.0 / shapeOf(vRS.y, uTime);
  vec3 rd = uViewRotT * normalize(vView), C = uViewRotT * vCentre;            // the eye's ray and the drop's middle, in the world's axes, from the lens
  vec3 o = -C * S, d = rd * S; float a = dot(d, d), b = dot(o, d), cc = dot(o, o) - r * r, disc = b * b - a * cc;
  if (disc < 0.0) discard;
  float t = (-b - sqrt(disc)) / a; if (t <= 0.0) discard;
  vec3 P = rd * t, N = normalize((P - C) * S * S);
  // its own depth
  { float zv = -(normalize(vView) * t).z; gl_FragDepth = clamp(0.5 * (projectionMatrix[2][2] * -zv + projectionMatrix[3][2]) / zv + 0.5, 0.0, 1.0); }
  float cosi = clamp(dot(-rd, N), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - cosi, 5.0);
  // through the water: in at P, out at P2
  vec3 r1 = refract(rd, N, 1.0 / 1.333); vec3 o2 = (P - C) * S, d2 = r1 * S; float t2 = -2.0 * dot(o2, d2) / dot(d2, d2);
  vec3 P2 = P + r1 * t2, N2 = normalize((P2 - C) * S * S), r2 = refract(r1, -N2, 1.333); if (dot(r2, r2) < 0.5) r2 = reflect(r1, -N2);
  // (a point of light in the place (a pin, a lamp, the moon) is drawn no smaller than a third of what one pixel of the bead holds of the world: a bead bends a wide
  //  field into a few pixels, and a point drawn at its true size there is a flicker; drawn so, the tower's pins are points in the bead at any frame size)
  vec3 mr = reflect(rd, N);
  /* v11 owner27 skyr10 (N42, THE CHECKERBOARD ON EVERY DROP'S RIM): w1, w2 were length(fwidth(r2)), length(fwidth(mr)): screen differences over a 2 x 2 block of pixels of a ray that
     turns faster and faster towards the rim (and, in the rim's blocks, across pixels whose ray misses the drop): each pixel of a block got another width, and the blocks do not move
     with the sub-frame's jitter: a fixed stipple that no number of samples averages. Now the same widths from the optics, smooth in every pixel: how fast the bent ray (through a sphere
     of water: it turns by 2 (i - r)) and the mirrored ray (it turns by 2 i) turn across ONE PIXEL of the drop: along the radius and round it; rho = the ray's distance from the drop's axis */
  float rho2 = 1.0 - cosi * cosi, rho = sqrt(rho2), ci = max(cosi, 0.06), px1 = pxm / r, dR = 2.0 * (1.0 / ci - 1.0 / (1.333 * sqrt(1.0 - rho2 / 1.777))), dT = sin(2.0 * (acos(cosi) - asin(rho / 1.333))) / max(rho, 0.05);
  /* (THE OLD WIDTHS KEPT: in the last pixel or two before the drop's edge the old derivative had no value (a neighbour's ray missed the drop) and the widths fell to their floors
      (uGlare, 0.012): that is what made a small far drop "a rim and a point" and not a ring of smeared moon. The same here, but smoothly: rimK is 0 in the last 0.6 pixel, 1 from 1.6 in) */
  float rimK = mix(mix(BRIM, BBIG, 1.0 - smoothstep(0.03, 0.08, px1)), 1.0, smoothstep(0.6, 1.9, (1.0 - rho) / max(px1, 1e-4)));
  float w1 = BW1 * rimK * px1 * sqrt(dR * dR + dT * dT), w2 = BW2 * rimK * px1 * sqrt(4.0 / (ci * ci) + 4.0 * cosi * cosi);
  // (THE POINTS OF LIGHT IN A DROP, the pins, the lamps, the moon, are a third of a pixel wide: they are there while the drop's picture moves less than a third
  //  of a pixel in one instant of the shutter and gone when it moves a whole one: a streaking drop is its soft body alone. Until round 8 every lamp in every
  //  streaking drop was a row of dots: the dotted lines of frames 56 to 59 and 69 to 73.)
  float pts = 1.0 - smoothstep(0.3, 1.0, vD); o2PointGain = pts;
  vec3 through = o2World(uCamO2 + P2, r2, uTime, max(uGlare, 0.3 * w1), pts);
  vec3 mirror = o2World(uCamO2 + P, mr, uTime, max(uGlare, 0.3 * w2), pts);
  vec3 col = through * (1.0 - F) * 0.97 + mirror * F;
  // THE MOON IN EVERY BEAD: its image through the drop is far smaller than a pixel and (as light goes) thousands of times brighter than the sky: drawn as a point
  // of light no smaller than the pixel that holds it, where the bent ray meets the moon; and once more, fainter, as a glint on the drop's skin
  //  (ONE point, where the bent ray meets the moon: four tenths of a pixel's share of the world wide. A wider one is an arc along the bead's rim: the first rounds had rings.)
  { float a1 = acos(clamp(dot(r2, uWMoonTo), -1.0, 1.0)), f1 = max(0.40 * w1, 0.012), a2 = acos(clamp(dot(mr, uWMoonTo), -1.0, 1.0)), f2 = clamp(0.30 * w2, 0.012, 0.12);
    col += uWMoonCol * (uSpark * pts) * ((1.0 - F) * exp(-a1 * a1 / (f1 * f1)) + F * exp(-a2 * a2 / (f2 * f2))); }
  gl_FragColor = vec4(col * uGain, 1.0);
}`;

// v11 r3 open2 (the integrator, round 4): `scale` = [the 22 beads placed in the picture of the hang, the column's 2,200]: a factor on a bead's radius (1, 1 = as `air`
//   built them: 4 to 6 mm, which this lens draws 6 to 10 px wide at 1920: "a rim and a point", the builder's own words, where the bible asks for "the tower of white
//   pins upside down in each"). The place sets it (place.js; ?k={"o2":{"air":{"beadScale":[1,1]}}} gives the builder's beads back).
export function createBeads({ flight, column, register, groundY = 0, scale = [1, 1] }) {
  const AX = column.axis[0], AZ = column.axis[1], R0 = column.nearest, R1 = column.r, SPEED = column.speed, [H0, H1] = column.hang;
  // ---- the 22 that are near the lens in the picture of the hang: placed in the lens's own view at the middle of the hang
  const mid = (H0 + H1) / 2, c = flight.flightAt(mid / flight.FPS), fall = f => SPEED * (f - H0) / flight.FPS;
  const fw = new THREE.Vector3(c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]).normalize(), rt = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(rt, fw);
  const tx = 18 / c.focal, ty = tx * 9 / 16, list = [];
  const push = (x, y, z, r, s) => { const d = Math.hypot(x - AX, z - AZ); if (d < R0) { const k = (R0 + 0.01) / Math.max(d, 1e-4); x = AX + (x - AX) * k; z = AZ + (z - AZ) * k; } list.push([x - AX, y, z - AZ, r, s]); };
  // (screen places u, v in -1 .. 1, and how far: the nearest and largest towards the frame's edges, the middle left free for the tower; none on the moon, which
  //  stands about (0.50, 0.02) right of the middle in these frames)
  // (the lens of the hang is 21 mm at f/8, focused at 1.1 m: a bead is SHARP from 0.6 m out (6 to 9 pixels of a 1080 frame, twice that at 2160) and soft and large
  //  nearer. Sixteen stand where they are sharp, spread over the frame; six large soft ones stand at its edges, 0.33 to 0.42 m off, for the depth.)
  const HERO = [[-0.72, 0.55, 0.62], [-0.45, -0.35, 0.70], [0.70, -0.50, 0.66], [-0.82, -0.05, 0.80], [0.80, 0.60, 0.74], [0.25, -0.70, 0.85], [-0.25, 0.75, 0.90], [0.62, -0.12, 0.95], [-0.50, 0.20, 0.78],
    [0.08, 0.48, 0.92], [-0.12, -0.42, 0.88], [0.40, 0.82, 0.68], [-0.66, -0.78, 0.72], [0.90, 0.15, 0.86], [-0.34, -0.10, 0.94], [0.20, 0.10, 0.60],
    [-0.92, 0.80, 0.33], [0.94, -0.82, 0.34], [-0.95, -0.55, 0.36], [0.95, 0.42, 0.38], [0.05, -0.95, 0.40], [-0.10, 0.95, 0.42]];
  HERO.forEach(([u, v, z], i) => { const p = new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]).addScaledVector(fw, z).addScaledVector(rt, u * tx * z).addScaledVector(up, v * ty * z);
    push(p.x, p.y + fall(mid), p.z, (0.0020 + 0.0010 * hsh(i * 7 + 3)) * scale[0], hsh(i * 13 + 5)); });
  const near = list.length;
  // ---- the column: drops at every height the lens can see from frame `from` to `to` (in the falling frame the lens stays between y' = 8.6 and 12 and looks up)
  // (six in ten of them within a metre of the axis: where the lens holds them sharp)
  const N = 2200, Y0 = 8.2, Y1 = 17.6;
  for (let i = 0; i < N; i++) { const a = 6.2832 * hsh(i * 3 + 1), inner = i % 5 < 3, ra = inner ? R0 : 1.0, rb = inner ? 1.0 : R1, r = Math.sqrt(ra * ra + (rb * rb - ra * ra) * hsh(i * 3 + 2)); push(AX + r * Math.cos(a), Y0 + (Y1 - Y0) * hsh(i * 3 + 3), AZ + r * Math.sin(a), (0.0020 + 0.0010 * hsh(i * 5 + 11)) * scale[1], hsh(i * 17 + 7)); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(list.length * 4), Sd = new Float32Array(list.length); list.forEach((b, i) => { A.set(b.slice(0, 4), i * 4); Sd[i] = b[4]; });
  g.setAttribute('aBead', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Sd, 1)); g.instanceCount = list.length;
  const U = { ...WORLD.uniforms, uFall: { value: 0 }, uTime: { value: 0 }, uPad: { value: 1.75 }, uViewRotT: { value: new THREE.Matrix3() }, uCamO2: { value: new THREE.Vector3() }, uGlare: { value: 0.012 }, uGain: { value: 1.25 }, uSpark: { value: 96 },
    uVPa: { value: new THREE.Matrix4() }, uVPb: { value: new THREE.Matrix4() }, uWin: { value: 0 }, uFallD: { value: 0 }, uViewport: { value: new THREE.Vector2(1920, 1080) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'open2-air-beads'; mesh.frustumCulled = false; mesh.position.set(AX, 0, AZ);
  const _m = new THREE.Matrix4();
  return { mesh, material: mat, count: list.length, near, speed: SPEED, h0: H0,
    /** where each bead hangs in the column's own falling frame, O2 metres, and its radius: for the streaks they are while they fall past the lens (air/drops.js) */
    points: list.map(b => [AX + b[0], b[1], AZ + b[2], b[3]]),
    visible: f => f > column.from - 2 && f < column.to + 2,
    /** every sub-frame: f = the frame (a real number), cam = the lens in O2 metres (flight.js flightAt), camera = the engine's camera as it is posed;
     *  slice (air.js): { a, b: the world-to-frame matrices half a window after and before this instant, win: the window in slices of the shutter, dt: in seconds,
     *  size: [w, h] of the frame }: with it a drop that would be a row of dots is left out (see the vertex shader); without it every drop is drawn */
    update(f, cam, camera, slice) { mesh.visible = f > column.from - 2 && f < column.to + 2; if (!mesh.visible) return;
      if (slice) { U.uVPa.value.copy(slice.a); U.uVPb.value.copy(slice.b); U.uWin.value = slice.win; U.uFallD.value = SPEED * 0.5 * slice.dt; U.uViewport.value.set(slice.size[0], slice.size[1]); } else U.uWin.value = 0;
      U.uFall.value = SPEED * (f - H0) / flight.FPS; U.uTime.value = f / flight.FPS; U.uCamO2.value.set(cam.pos[0], cam.pos[1], cam.pos[2]);
      // (the moon's point in a bead is a point only while the bead hangs: as a drop streaks, a point is a row of dots, one a sub-frame: it is let go with the hang)
      U.uSpark.value = 96 * Math.min(1, Math.max(0, (f - (H0 - 1.2)) / 1.0)) * Math.min(1, Math.max(0, (H1 + 0.6 - f) / 0.6));
      camera.updateMatrixWorld(); U.uViewRotT.value.setFromMatrix4(_m.copy(camera.matrixWorld)); } };
}
