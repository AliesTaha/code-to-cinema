// plate/atlas.js (v11 r3 open2, system `plate`). THE WRITING AS DISTANCE FIELDS, made on the card once, when the page is built.
// The hero plate's letters are not triangles: they are a RELIEF that plate/steel.js ray-marches per pixel (true parallax, true occlusion, true depth written to
// the depth buffer), and what it marches is here: for every point of the plate, how far it is from the nearest centre line of a cut stroke (the Register's ONE
// font: register/glyphs.js; the ONE list: register/names.js), from the nearest stroke of a struck stamp (HELD, RELEASED), and how much water and rust has run
// down to it from the strokes over it.
//   makeAtlas(renderer, { rect: [s0, v0, s1, v1], texel (m), segs: [[x0, y0, x1, y1, kind], ...] }) -> { texture, rect, texel, w, h, bytes }
//     kind 0: a cut stroke of a designation (R = distance / 8 mm; B = 1 - weep under it);  kind 1: a stamp's stroke (G = distance / 2 mm)
//     texture: RGBA half float, mip-mapped, linear. A = 1 (free).
// Exact: every texel takes the smallest distance over all strokes (MIN blending). A distance field of straight strokes is linear across a trench's wall, so
// a texel of 0.1 mm holds a wall to a few microns.
import * as THREE from 'three';

const VERT = /* glsl */`
attribute vec4 aSeg; attribute float aKind;
uniform vec4 uRect; uniform float uPad, uWeepLen;
varying vec2 vP; varying vec4 vSeg; varying float vKind;
void main() {
  vec2 lo = min(aSeg.xy, aSeg.zw) - uPad, hi = max(aSeg.xy, aSeg.zw) + uPad;
  if (aKind < 0.5) lo.y -= uWeepLen;                      // a cut stroke weeps downwards
  vec2 p = mix(lo, hi, position.xy);
  vP = p; vSeg = aSeg; vKind = aKind;
  gl_Position = vec4((p - uRect.xy) / (uRect.zw - uRect.xy) * 2.0 - 1.0, 0.0, 1.0);
}`;
const FRAG = /* glsl */`
precision highp float;
varying vec2 vP; varying vec4 vSeg; varying float vKind;
uniform float uWeepLen;
float hash1(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main() {
  vec2 a = vSeg.xy, b = vSeg.zw, ab = b - a; float l2 = max(dot(ab, ab), 1e-12), t = clamp(dot(vP - a, ab) / l2, 0.0, 1.0), d = length(vP - a - ab * t);
  if (vKind > 0.5) { gl_FragColor = vec4(1.0, min(d / 0.002, 1.0), 1.0, 1.0); return; }
  // the weep: under the stroke (the lower lip of a stroke that lies flat holds water and lets it go; a standing stroke lets go at its foot)
  float lo = min(a.x, b.x) - 0.0009, hi = max(a.x, b.x) + 0.0009, inx = smoothstep(lo - 0.0006, lo + 0.0006, vP.x) * (1.0 - smoothstep(hi - 0.0006, hi + 0.0006, vP.x));
  float u = abs(ab.x) > 1e-6 ? clamp((vP.x - a.x) / ab.x, 0.0, 1.0) : (a.y < b.y ? 0.0 : 1.0), ys = mix(a.y, b.y, u) - 0.0015, dv = ys - vP.y;
  float flat_ = abs(ab.x) / sqrt(l2), seed = hash1(a * 913.0 + b * 371.0), len = uWeepLen * (0.25 + 0.75 * seed) * (0.45 + 0.55 * flat_);
  float weep = dv > 0.0 ? inx * exp(-dv / (0.35 * len)) * (1.0 - smoothstep(0.7 * len, len, dv)) * (0.35 + 0.65 * flat_) : 0.0;
  gl_FragColor = vec4(min(d / 0.008, 1.0), 1.0, 1.0 - weep, 1.0);
}`;

export function makeAtlas(renderer, { rect, texel, segs, weepLen = 0.045 }) {
  const w = Math.round((rect[2] - rect[0]) / texel), h = Math.round((rect[3] - rect[1]) / texel);
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, stencilBuffer: false });
  rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping; rt.texture.name = 'open2-plate-atlas';
  // only the strokes that can reach this rectangle
  const pad = 0.0082, keep = segs.filter(q => Math.max(q[0], q[2]) > rect[0] - pad && Math.min(q[0], q[2]) < rect[2] + pad && Math.max(q[1], q[3]) > rect[1] - pad && Math.min(q[1], q[3]) - (q[4] ? 0 : weepLen) < rect[3] + pad);
  const n = keep.length, g = new THREE.InstancedBufferGeometry(), aSeg = new Float32Array(n * 4), aKind = new Float32Array(n);
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  keep.forEach((q, i) => { aSeg.set([q[0], q[1], q[2], q[3]], i * 4); aKind[i] = q[4] ? 1 : 0; });
  g.setAttribute('aSeg', new THREE.InstancedBufferAttribute(aSeg, 4)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(aKind, 1)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MinEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uRect: { value: new THREE.Vector4(rect[0], rect[1], rect[2], rect[3]) }, uPad: { value: pad }, uWeepLen: { value: weepLen } } });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prevRT = renderer.getRenderTarget(), prevCol = new THREE.Color(); renderer.getClearColor(prevCol); const prevA = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
  renderer.setRenderTarget(rt); renderer.setClearColor(0xffffff, 1); renderer.autoClear = true; renderer.clear(true, true, false); if (n) renderer.render(sc, cam);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevA); renderer.autoClear = prevAuto;
  g.dispose(); m.dispose();
  return { texture: rt.texture, target: rt, rect, texel, w, h, bytes: Math.round(w * h * 8 * 4 / 3), strokes: n };
}

/** A tileable noise, four channels of white noise on a 256 lattice (the shader smooths between lattice points): the grain of everything small. */
export function makeNoise(seed = 7) {
  const N = 256, d = new Uint8Array(N * N * 4); let s = (seed * 2654435761) >>> 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < d.length; i++) d[i] = Math.floor(rnd() * 256);
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.name = 'open2-plate-noise';
  return t;
}
