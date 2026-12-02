// city/plinth.js (v11 r3 open2, system `city`). THE FOOT OF THE WALL AND ITS TOP: the plinth (7.8 m of board-marked concrete, a metre proud of the face), THE GATE
// the hero file marches into (map.js WALL.gate: 5 x 5.6 m, cold light inside) and A PORTAL FOR EVERY OTHER FILE (2.2 x 3.6 m: fifty files go into the wall, each by its
// own throat; city/DECISIONS.md), the buttresses between them, the kerb, the parapet, the stair core that carries the one red aircraft lamp.
// Every throat is a real tunnel (walls, a soffit with a line of tubes, a far end that is lost in lit mist): figures walk into it and are silhouettes against it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WALL, YARD, AIRCRAFT_LAMP } from '../map.js';
import { O2U } from './surface.js';

const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
import { fileLines, PORTAL } from './plan.js';
export { fileLines, PORTAL };

/** The inside of a throat: its own light (a line of tubes along the soffit, mist that thickens to white at its far end). No table: nothing of the night reaches in. */
function tunnelMaterial(rad) {
  return new THREE.ShaderMaterial({ fog: false, side: THREE.BackSide, uniforms: { uO2: O2U, uRad: { value: new THREE.Vector3(rad[0], rad[1], rad[2]) }, uZ: { value: new THREE.Vector2(PORTAL.front, 1 / PORTAL.depth) } },
    vertexShader: /* glsl */`attribute vec4 aTun; varying vec3 vL; varying vec4 vT; void main() { vL = position; vT = aTun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // aTun: x = the throat's middle, y = its half width, z = its height, w = its depth
    fragmentShader: /* glsl */`varying vec3 vL; varying vec4 vT; uniform vec3 uRad; uniform vec2 uZ;
      void main() { float d = clamp((vL.z - uZ.x) / vT.w, 0.0, 1.0), u = (vL.x - vT.x) / vT.y, v = vL.y / vT.z;
        float roof = smoothstep(0.985, 0.995, v), wall = smoothstep(0.97, 0.995, abs(u)), floorr = 1.0 - smoothstep(0.004, 0.02, v);
        float tube = roof * (1.0 - smoothstep(0.10, 0.16, abs(u))) * step(0.12, fract(vL.z * 0.5));                                      // the tubes: a broken line along the soffit
        float rib = 0.75 + 0.25 * step(0.08, fract(vL.z * 0.8)) * step(0.05, fract(vL.y * 1.1 + 0.3));                                   // the lining's panels
        float lit = (0.10 + 0.50 * v * v) * mix(1.0, 0.55, wall) * rib;                                                                // the tubes light the walls from above
        lit = mix(lit, 0.18 + 0.5 * (1.0 - abs(u)), floorr);                                                                             // a wet floor: the tubes' streak down its middle
        float mist = d * d * (3.0 - 2.0 * d);
        vec3 c = uRad * mix(lit * 0.40, 1.0, max(mist * mist, tube)) * mix(0.05, mix(0.45, 1.0, smoothstep(0.25, 0.6, v)), step(2.0, vT.y));        // (a file's throat is dark; the gate's light is over head height)
        gl_FragColor = vec4(c, 0.0); }` });
}

/** @returns { solid: BufferGeometry (concrete, for citySurface), tunnels: Mesh, mist: Mesh, lamp: Mesh (the aircraft lamp), openings, triangles } */
export function createPlinth(gateRad = [15.4, 18.7, 22]) {
  const P = WALL.plinth, zf = PORTAL.front, zb = WALL.z, G = WALL.gate, files = fileLines().sort((a, b) => a.x - b.x), solids = [], tun = [], tunAttr = [];
  const openings = files.map(f => (f.hero ? { x0: G.x - G.w / 2, x1: G.x + G.w / 2, h: G.h, depth: PORTAL.gateDepth, hero: true, x: f.x } : { x0: f.x - PORTAL.w / 2, x1: f.x + PORTAL.w / 2, h: PORTAL.h, depth: PORTAL.depth, hero: false, x: f.x }));
  // the plinth's body between the throats, and over each one
  let x = WALL.x0; for (const o of openings) { if (o.x0 > x) solids.push(box(o.x0 - x, P, zb - zf, (x + o.x0) / 2, P / 2, (zf + zb) / 2)); solids.push(box(o.x1 - o.x0, P - o.h, zb - zf, (o.x0 + o.x1) / 2, (P + o.h) / 2, (zf + zb) / 2)); x = o.x1; }
  solids.push(box(WALL.x1 - x, P, zb - zf, (x + WALL.x1) / 2, P / 2, (zf + zb) / 2));
  // a raised band over the throats, a kerb at the foot, a coping on top; a buttress between every two throats and on along the blank ends
  solids.push(box(WALL.x1 - WALL.x0, 0.5, 0.16, 0, P - 0.55, zf - 0.08), box(WALL.x1 - WALL.x0, 0.28, 0.5, 0, P + 0.02, zf + 0.12));
  const butt = xb => { solids.push(box(0.46, P - 0.9, 0.34, xb, (P - 0.9) / 2, zf - 0.17)); const cap = box(0.46, 0.5, 0.34, xb, P - 0.9 + 0.2, zf - 0.17), p = cap.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < zf - 0.2 && p.getY(i) > P - 0.8) p.setY(i, p.getY(i) - 0.42); cap.computeVertexNormals(); solids.push(cap); };
  for (let i = 0; i + 1 < openings.length; i++) { const a = openings[i], b = openings[i + 1], mid = (a.x1 + b.x0) / 2; if (b.x0 - a.x1 > 0.7 && !(a.hero || b.hero)) butt(mid); }
  for (let xb = openings[0].x0 - 2.3; xb > WALL.x0 + 1; xb -= 4.5) butt(xb); for (let xb = openings[openings.length - 1].x1 + 2.3; xb < WALL.x1 - 1; xb += 4.5) butt(xb);
  // the gate's own frame: two jambs and a head proud of the plinth, a steel lintel
  { const j = 0.55; solids.push(box(j, G.h + 0.7, 0.5, G.x - G.w / 2 - j / 2, (G.h + 0.7) / 2, zf - 0.25), box(j, G.h + 0.7, 0.5, G.x + G.w / 2 + j / 2, (G.h + 0.7) / 2, zf - 0.25), box(G.w + 2 * j, 0.7, 0.5, G.x, G.h + 0.35, zf - 0.25)); }
  // every throat: a box open at its mouth (drawn from inside)
  for (const o of openings) { const w = o.x1 - o.x0, g = box(w, o.h, o.depth, (o.x0 + o.x1) / 2, o.h / 2, zf + o.depth / 2), n = g.attributes.position.count, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { a[i * 4] = (o.x0 + o.x1) / 2; a[i * 4 + 1] = w / 2; a[i * 4 + 2] = o.h; a[i * 4 + 3] = o.depth; } g.setAttribute('aTun', new THREE.BufferAttribute(a, 4)); tun.push(g); }
  const tg = mergeGeometries(tun), tunnels = new THREE.Mesh(tg, tunnelMaterial(gateRad)); tunnels.name = 'open2-city-throats'; tunnels.frustumCulled = false;
  // the lit mist in every throat: sheets across it, deeper ones first, each veiling what is behind it a little more: who walks in is lost in light, nobody pops
  // (the first sheet stands a third of the way in: the mouth itself is concrete with depth behind it. A FILE'S THROAT IS DARK: a last glimmer far inside it and no
  //  more: forty-nine lit doorways along the horizon stood over every head the lens flies behind (tools/heads.mjs). THE GATE is lit, and more above head height than
  //  under it: who walks into it is a figure against light, with the light over its head and not round it.)
  const veil = []; for (const o of openings) { const w = o.x1 - o.x0, n = o.hero ? 9 : 6; for (let k = n; k >= 1; k--) { const g = new THREE.PlaneGeometry(w, o.h); g.rotateY(Math.PI); g.translate((o.x0 + o.x1) / 2, o.h / 2, zf + o.depth * (0.30 + 0.68 * k / n));
      const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const lv = o.hero ? (p.getY(i) > o.h / 2 ? 1.0 : 0.38) : 0.045; c.push(lv, lv, lv); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); veil.push(g); } }
  const vg = mergeGeometries(veil), mist = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ color: new THREE.Color(gateRad[0], gateRad[1], gateRad[2]), vertexColors: true, transparent: true, opacity: 0.24, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
  mist.name = 'open2-city-throat-mist'; mist.frustumCulled = false; mist.renderOrder = 5;
  // the top: a parapet, and the stair core with the aircraft lamp
  const A = AIRCRAFT_LAMP; solids.push(box(WALL.x1 - WALL.x0, 2.0, 1.4, 0, WALL.parapet - 1.0, WALL.z - 0.5), box(9, 5.0, 7, A[0], WALL.parapet + 0.4, A[2] + 1.5), box(0.5, 1.5, 0.5, A[0], WALL.parapet + 2.2, A[2]));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false })); lamp.position.set(A[0], A[1], A[2]); lamp.name = 'open2-city-aircraft';
  lamp.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); };
  const solid = mergeGeometries(solids.map(g => { const c = g.index ? g.toNonIndexed() : g; c.deleteAttribute('uv'); return c; }));
  return { solid, tunnels, mist, lamp, openings, triangles: solid.attributes.position.count / 3 + tg.index.count / 3 + vg.index.count / 3 + 160 };
}
