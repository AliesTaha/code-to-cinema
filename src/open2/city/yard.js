// city/yard.js (v11 r3 open2, system `city`). THE YARD: sixty-seven metres of wet concrete between the inner fence and the wall's foot, and what is painted on it.
//   * the slab is the film's own mirror floor (src/world/reflectfloor.js): standing water, damp slab, saw-cut joints, the worn lane of the hero file and the three
//     cross lanes; it holds the wall of lights, the files, the towers, `metro`'s bridge and eye upside down. THE MIRROR IS ON FROM FRAME 100 TO 190 ONLY (bible B.1.6:
//     `apron`'s mirror, the same plane, runs to 100; the cell's own floor is a mirror from 196). Before and after, the same slab mirrors the night's own sky; the
//     mirror comes in over frames 100 to 105 and goes over 186 to 190, as a share of each frame's sub-frames (MIRROR): the reflections fade up, they do not switch on;
//   * the paint: a line for every file to march on, the cross lanes' edges and hatching, a stop bar before each lane: one sheet over the slab, in its own shader,
//     band-limited by the pixel's footprint, worn where a million feet have gone.
import * as THREE from 'three';
import { YARD, WALL } from '../map.js';
import { createReflectiveFloor } from '../../world/reflectfloor.js';
import { LIGHT_GLSL } from './light.js';
import { O2U, HASH_GLSL } from './surface.js';
import { PORTAL } from './plinth.js';

export const MIRROR = { from: 100, full: 105, fade: 186, to: 190 };      // it comes in over five frames and goes over four, spread over the sub-frames (dim 143): never a step
const Z0 = YARD.z0, Z1 = PORTAL.front, XW = 330, POOLS = 0.30;      // the share of the slab under standing water

/** The night's own sky as an environment map (for the slab while its mirror is off, and for whatever of this system is a three.js material), when `air` gives none. */
export function fallbackEnv(renderer) {
  // (a small scene with the sky's own formula on the inside of a ball: the generator makes its mip chain of roughness from it)
  const sc = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; void main() { vec3 d = normalize(vD); float low = exp(-max(d.y, 0.0) * 5.5), west = 0.5 + 0.5 * (0.75 * d.x + 0.66 * d.z);
      vec3 c = 8.0 * vec3(0.006 + 0.020 * low * west, 0.009 + 0.034 * low * west, 0.018 + 0.070 * low * (0.3 + 0.7 * west)); if (d.y < 0.0) c = mix(c, vec3(0.012, 0.014, 0.018), clamp(-d.y * 6.0, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0); }` }));
  sc.add(ball); const pm = new THREE.PMREMGenerator(renderer), rt = renderer.getRenderTarget(), env = pm.fromScene(sc, 0, 0.1, 100).texture; renderer.setRenderTarget(rt); pm.dispose(); ball.geometry.dispose(); ball.material.dispose(); return env;
}

const SKY_BALL = () => new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vD; void main() { vec3 d = normalize(vD); float low = exp(-max(d.y, 0.0) * 5.5), west = 0.5 + 0.5 * (0.75 * d.x + 0.66 * d.z);
    vec3 c = 8.0 * vec3(0.006 + 0.020 * low * west, 0.009 + 0.034 * low * west, 0.018 + 0.070 * low * (0.3 + 0.7 * west)); if (d.y < 0.0) c = mix(c, vec3(0.012, 0.014, 0.018), clamp(-d.y * 6.0, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0); }` }));
/** WHAT THE WET SLAB HOLDS WHILE ITS MIRROR IS OFF (frames 70 to 100, and from 190): the wall of lights, the gate, the towers and the night, taken once from a point
 *  on the slab in the middle of the yard into a cube and made an environment map of. It is not a mirror (what is near is not in its right place in it) but the wall
 *  is 30 to 70 m from the slab the dive sees, and in it the slab's standing water holds rows of lit slits and not a black sky. The picture is of this system's fixed
 *  things only (`body` with `hide` out of it), under the light table of one fixed frame: it does not depend on the frame that is rendered first. */
export function captureYardEnv(renderer, body, hide, at = [0, 0.6, 34], lines = []) {
  const sc = new THREE.Scene(), holder = new THREE.Group(), ball = SKY_BALL(), parent = body.parent, vis = body.visible, was = hide.map(o => o.visible), prev = renderer.getRenderTarget();
  holder.position.copy(O2U.value); sc.add(holder); hide.forEach(o => { o.visible = false; }); holder.add(body); body.visible = true; ball.position.set(at[0], at[1], at[2]); ball.scale.setScalar(140); holder.add(ball);
  // (the files are not in it: they march. In their places stand pale sheets as high as a figure, half clear: what a pool holds at a low angle is the files' light,
  //  not the dark plinth behind them. Their radiance is white enamel's under the masts' sodium: 2 to 12; half of it, as a figure fills half its place in the line)
  const ghosts = []; { const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.4, 3.6, 2.8), transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, fog: false });
    for (const l of lines) { const g = new THREE.Mesh(new THREE.PlaneGeometry(Z1 - YARD.file.z0, 1.75), gm); g.rotation.y = Math.PI / 2; g.position.set(l.x, 0.875, (Z1 + YARD.file.z0) / 2); holder.add(g); ghosts.push(g); } }
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.3, 2800, rt);
  cc.position.set(O2U.value.x + at[0], O2U.value.y + at[1], O2U.value.z + at[2]); sc.add(cc); sc.updateMatrixWorld(true); cc.update(renderer, sc);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; pm.dispose(); rt.dispose(); renderer.setRenderTarget(prev);
  for (const g of ghosts) { holder.remove(g); g.geometry.dispose(); } if (ghosts[0]) ghosts[0].material.dispose();
  holder.remove(ball); ball.geometry.dispose(); ball.material.dispose(); holder.remove(body); if (parent) parent.add(body); body.visible = vis; hide.forEach((o, i) => { o.visible = was[i]; }); body.updateMatrixWorld(true);
  return env;
}

const PAINT_FRAG = /* glsl */`
varying vec3 vP; uniform vec3 uO2; uniform vec4 uFile; uniform vec3 uLanes; uniform sampler2D tNoise;
${LIGHT_GLSL}
${HASH_GLSL}
float pLine(float d, float hw, float f) { return clamp((hw - abs(d)) / max(f, 1e-5) + 0.5, 0.0, 1.0) * min(1.0, 2.0 * hw / max(f, 1e-5) + 0.15); }
void main() {
  vec2 p = vP.xz; vec2 f = max(vec2(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y)))), vec2(1e-5));
  float n = floor((p.x - uFile.x) / uFile.y + 0.5), dx = p.x - (uFile.x + n * uFile.y), inF = step(abs(n), 25.5) * step(uFile.z, p.y);
  // the nearest cross lane
  float dl = min(min(abs(p.y - uLanes.x), abs(p.y - uLanes.y)), abs(p.y - uLanes.z)), inLane = step(dl, 1.2);
  float line = pLine(dx, 0.05, f.x) * inF * (1.0 - inLane);                                           // the file's own line
  float edge = pLine(dl - 1.2, 0.045, f.y);                                                           // the lane's two edges
  float hatch = inLane * pLine(fract((p.x + p.y) / 1.6) - 0.5, 0.06 / 1.6 * 1.0, (f.x + f.y) / 1.6) * step(abs(p.x - uFile.x), 115.0) * 0.8;      // a hatched lane: nothing stands in it
  float stop = pLine(dl - 1.75, 0.11, f.y) * pLine(dx, 0.42, f.x) * inF;                             // a stop bar before each lane, across each line
  float mark = pLine(dx, 0.21, f.x) * pLine(fract(p.y / 11.5 + 0.31) * 11.5 - 0.4, 0.035, f.y) * inF * (1.0 - inLane);        // a tick every 11.5 m: where a black unit walks
  float a = clamp(max(max(line, edge), max(hatch, max(stop, mark))), 0.0, 1.0);
  // worn: where the noise is high the paint is gone; along the file's very middle it is scuffed thin
  float wear = texture2D(tNoise, p * 0.23).g, wear2 = texture2D(tNoise, p * 1.9 + 0.4).b;
  a *= smoothstep(0.30, 0.52, wear * 0.7 + wear2 * 0.5) * (0.55 + 0.45 * smoothstep(0.0, 0.03, abs(dx)));
  if (a < 0.004) discard;
  vec3 V = normalize(cameraPosition - uO2 - vP), N = vec3(0.0, 1.0, 0.0), spec;
  vec3 col = cityLit(vP, N, V, vec3(0.50, 0.49, 0.44) * (0.6 + 0.5 * wear2), 0.5, 0.04, 1.0, 1.0, spec);
  gl_FragColor = vec4(col, a * 0.72);
}`;

/** @returns { group, floor (the mirror floor), update(ts, ctx, frame), triangles } */
export function createYard(rig, L, tex, env) {
  const group = new THREE.Group(); group.name = 'open2-city-yard';
  const floor = createReflectiveFloor(rig.engine, { width: 2 * XW, depth: Z1 - Z0, y: 0, center: [0, (Z0 + Z1) / 2], tileSize: 3, textures: { map: tex.floor.map, normalMap: tex.floor.normalMap, roughnessMap: tex.floor.arm },
    baseColor: [0.060, 0.062, 0.066], roughness: 0.24, wetness: 1.0, puddles: { amount: POOLS, scale: 4.2, seed: 7 }, dust: 0.05, joints: { spacing: [4.5, 4.5], offset: [1.0 + 2.25, 0], width: 0.012, strength: 1 }, cracks: 0.7,
    aisles: [{ axis: 'z', at: YARD.file.x, width: 1.1 }, ...[30, 44, 58].map(z => ({ axis: 'x', at: z - (Z0 + Z1) / 2, width: 2.4 }))], resolutionScale: 0.5, taps: 4, slabWave: 0.003,
    haze: { density: 0.004, color: [0.10, 0.14, 0.22] }, seed: 23 });
  floor.mesh.name = 'open2-city-slab'; floor.mesh.receiveShadow = true; floor.material.envMap = env; floor.material.envMapIntensity = 1; group.add(floor.mesh);
  // the paint
  const pg = new THREE.PlaneGeometry(2 * 122, Z1 - Z0 - 0.6); pg.rotateX(-Math.PI / 2); pg.translate(YARD.file.x, 0.004, (Z0 + Z1) / 2 + 0.1);
  const pm = new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...L.uniforms, uO2: O2U, uFile: { value: new THREE.Vector4(YARD.file.x, YARD.files.pitchX, YARD.file.z0 - 2.2, 0) }, uLanes: { value: new THREE.Vector3(30, 44, 58) }, tNoise: { value: tex.noise } },
    vertexShader: /* glsl */`varying vec3 vP; uniform vec3 uO2; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: PAINT_FRAG });
  const paint = new THREE.Mesh(pg, pm); paint.name = 'open2-city-paint'; paint.renderOrder = -900; group.add(paint);
  return { group, floor, paint, triangles: 4,
    /** what the slab holds while its mirror is off (captureYardEnv) */
    setEnv(e) { floor.material.envMap = e; floor.material.needsUpdate = true; },
    update(ts, ctx, frame) { const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, w = sm((frame - MIRROR.from) / (MIRROR.full - MIRROR.from)) * (1 - sm((frame - MIRROR.fade) / (MIRROR.to - MIRROR.fade)));
      // (a pool without its mirror is an ink blot on the slab: seen at frames 78 and 90. So the standing water is drawn only in the sub-frames in which the mirror is:
      //  from 100 to 105 the pools and what they hold come up together out of the damp slab, and go together from 186)
      const on = frame >= MIRROR.from - 1e-6 && frame < MIRROR.to && ctx.rand(143) < w; floor.params.enabled = on; floor.params.puddles.amount = on ? POOLS : 0; floor.update(ts, ctx); } };
}
