// wire/beads.js (v11 r3 open2, the `wire` system's own). THE RAIN ON THE WIRE.
//
// It has just stopped raining. Water runs down every wire of a chain link to the hook below it and hangs there: a drop under every node. Smaller beads sit threaded
// on the runs between (a wire through the middle of each, as on a spider's thread), and the blades of the coil, the rails and the cables carry their own.
// Each one is drawn as what it is: a LENS. A bead is two triangles facing the eye; its shader casts the eye's ray at an ellipsoid of water, bends it in (n = 1.333),
// takes it to the far side and out again, and looks up what it then sees in the wire's small world (glsl.js): the wall of ten thousand slits and the yard's lamps,
// UPSIDE DOWN, as a ball lens shows them. A second image rides in every drop: the light that goes in, is turned back by the far surface and comes out again shows what
// is BEHIND the lens: THE REGISTER, its rings turning, its pins of white light (physically that image is a few per cent strong; here it is given `ghost`, so that it
// reads: concept A's wish, bible B.1.6). Over both, the mirror of the front surface (Fresnel), and the lamps as what they are to a drop: points. The wire that
// passes through a bead is seen inside it, magnified; the true depth of the water's surface is written, so that a bead stands before its wire and behind the next.
// Nothing here is a texture, so a bead holds from 3 pixels across to 300.
//
// LIFE. A bead is a function of the frame: some grow, hang heavier, let go and fall (g = 9.81; the shutter smears them: no stretched cards), and grow again; the
// ones round THE DIAMOND let go as the fly goes through it, the nearest first (bible 9.3: the mesh's drops at 112: `wire`), each thrown outwards by the wire.
import * as THREE from 'three';
import { WIRE_COMMON, WIRE_WORLD, WIRE_LIGHT } from './glsl.js';
import { SHAKE_GLSL } from './weave.js';

/** a list of beads -> one mesh. add(pos [x, y, z], axis [x, y, z], rAcross, rAlong, kind (0 threaded on a wire, 1 hanging under a hook, 2 hanging from a thing, 3 A BEAD THAT RUNS down its wire: period = the frame it starts, phase = the frames it takes, wireOff = how far it runs (m)), seed, period (frames: 0 = it never lets go), phase (frames), wireOff (m: how far over its middle the wire or the hook is)) */
export function beadList() { const pos = [], ax = [], rad = [], life = []; return { n: () => pos.length / 3,
  add(p, a, r, rl, kind, seed, period = 0, phase = 0, off = 0) { pos.push(p[0], p[1], p[2]); ax.push(a[0], a[1], a[2]); rad.push(r, rl, off); life.push(seed, period, phase, kind); },
  mesh(mat) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3)); g.setAttribute('iAxis', new THREE.InstancedBufferAttribute(new Float32Array(ax), 3)); g.setAttribute('iRad', new THREE.InstancedBufferAttribute(new Float32Array(rad), 3)); g.setAttribute('iLife', new THREE.InstancedBufferAttribute(new Float32Array(life), 4));
    g.instanceCount = pos.length / 3; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; } }; }

/** U: the system's uniforms; o.lod: the name of the uniform that thins the beads away with the woven wire (or null); o.ghost: how strong the image of what is behind the lens is */
export function beadMaterial(U, o = {}) {
  const lod = o.lod ? 'uLod' : '1.0';
  return new THREE.ShaderMaterial({ uniforms: { ...U, uGhost: { value: o.ghost ?? 0.34 } }, vertexShader: /* glsl */`${WIRE_COMMON}${SHAKE_GLSL}
    uniform float uLod; attribute vec3 iPos, iAxis, iRad; attribute vec4 iLife; varying vec3 vC, vA, vRad, vView, vP; varying vec4 vLife, vPz, vPw; varying float vMove, vPx;
    // (a bead is a thing from about two pixels across: under 2 pixels of radius it thins, under 1 it is nothing: a wet fence 3 m off is wire, and its drops come as the lens comes. Twenty thousand
    //  beads of one pixel each cost what the whole hang costs, and show as grain. uProj: pixels a metre covers at 1 m; vPx: this bead's radius in pixels)
    void main() { vec3 C = iPos; float grow = 1.0, stretch = 1.0, fall = 0.0, gone = 0.0; vec3 fling = vec3(0.0);
      // a drop that drips: it grows, hangs heavier, lets go, falls; then the next one grows in its place
      if (iLife.w > 2.5) { float u = clamp((uFrame - iLife.y) / max(iLife.z, 0.01), 0.0, 1.0); C += iAxis * (iRad.z * u * u * (1.6 - 0.6 * u)); grow = (0.75 + 0.25 * u) * (1.0 - smoothstep(0.90, 1.0, u)); }      // a bead that runs down its wire to the hook, gathering, and is taken up by the drop there
      else if (iLife.y > 0.5) { float ph = mod(uFrame + iLife.z, iLife.y), hang = iLife.y - 16.0; if (ph < hang) { float u = ph / hang; grow = 0.42 + 0.58 * smoothstep(0.0, 1.0, u); stretch = 1.0 + 0.30 * smoothstep(0.86, 1.0, u); } else { float tf = (ph - hang) / 24.0; fall = 4.905 * tf * tf; grow = 0.82; stretch = 1.22; } }
      // the drops round the diamond, as the fly goes through it: they shiver with the wire, and let go, the nearest first (all are off their wire by frame 112)
      vec2 qd = C.xy - uShake.xy; float dD = length(qd), fr = 111.05 + dD * 5.6;
      if (dD < 0.16 && iLife.w < 1.5 && uFrame > fr && abs(C.z) < 0.05) { float tf = (uFrame - fr) / 24.0; fall = 4.905 * tf * tf; fling = vec3(qd / max(dD, 1e-4) * 0.22, 0.10 * sin(iLife.x * 40.0)) * tf; stretch = 1.2; grow = 0.9; }
      else if (fall <= 0.0) C = wShake(C);
      C += fling; C.y -= fall; if (C.y < 0.045 && fall > 0.0) gone = 1.0;
      vec3 rad = iRad * grow * ${lod}; rad.y *= stretch; if (gone > 0.5) rad *= 0.0;
      vec4 mv = modelViewMatrix * vec4(C, 1.0); rad *= smoothstep(1.0, 2.0, rad.x * uProj / max(-mv.z, 1e-3)); vPx = rad.x * uProj / max(-mv.z, 1e-3); float rm = max(rad.x, rad.y) * 1.06; vec3 vp = mv.xyz + vec3(position.xy * rm, 0.0);
      vC = mv.xyz; vA = mat3(modelViewMatrix) * (iLife.w > 0.5 && iLife.w < 2.5 ? vec3(0.0, 1.0, 0.0) : iAxis); vRad = rad; vView = vp; vP = (modelMatrix * vec4(C, 1.0)).xyz - uO2; vLife = iLife; if (iLife.w > 2.5) vLife.w = 0.0; vPz = vec4(projectionMatrix[0][2], projectionMatrix[1][2], projectionMatrix[2][2], projectionMatrix[3][2]); vPw = vec4(projectionMatrix[0][3], projectionMatrix[1][3], projectionMatrix[2][3], projectionMatrix[3][3]); vMove = fall > 0.0 ? 1.0 : 0.0;
      gl_Position = projectionMatrix * vec4(vp, 1.0); }`,
    fragmentShader: /* glsl */`${WIRE_COMMON}${WIRE_WORLD}${WIRE_LIGHT}
    uniform float uGhost; varying vec3 vC, vA, vRad, vView, vP; varying vec4 vLife, vPz, vPw; varying float vMove, vPx;
    float foot3(vec3 d) { vec3 a = dFdx(d), b = dFdy(d); return clamp(0.5 * (length(a) + length(b)), 2e-4, 1.2); }
    // a point light as a drop shows it: a lobe of sigma radians round the direction the ray leaves in (energy kept: a narrower lobe is a brighter point)
    vec3 points(vec3 P, vec3 d, float sig, float through) { vec3 c = vec3(0.0); float s2 = sig * sig;
      for (int i = 0; i < NS; i++) { if (i >= uNSpot) break; vec3 Lv = uSpotPos[i].xyz - P; float d2 = dot(Lv, Lv), dl = sqrt(d2); vec3 L = Lv / dl; float face = dot(-L, uSpotDir[i].xyz), tight = uSpotDir[i].w > 0.99 ? 1.0 : 0.0;
        float sp = mix(smoothstep(uSpotDir[i].w - 0.25, uSpotCol[i].w, face), 0.004 + smoothstep(uSpotDir[i].w - 0.004, uSpotCol[i].w, face), tight); float th2 = 2.0 * (1.0 - dot(d, L));
        c += uSpotCol[i].rgb * (sp / max(d2, 0.5)) * exp(-th2 / (2.0 * s2)) / (6.2832 * s2); }
      if (through < 0.5) { float th2 = 2.0 * (1.0 - dot(d, uMoonTo)); c += uMoonE * exp(-th2 / (2.0 * s2)) / (6.2832 * s2); }
      return c; }
    void main() { vec3 rd = normalize(vView), a = normalize(vA); float ra = vRad.x, rb = max(vRad.y, 1e-6), k = ra / rb; if (ra < 1e-6) discard;
      // the ellipsoid as a sphere of radius ra: everything along its axis is shrunk by k
      vec3 oc = -vC; oc += (k - 1.0) * dot(oc, a) * a; vec3 rs = rd + (k - 1.0) * dot(rd, a) * a; float A = dot(rs, rs), B = dot(oc, rs), Cq = dot(oc, oc) - ra * ra, h = B * B - A * Cq; if (h < 0.0) discard;
      float t = (-B - sqrt(h)) / A; vec3 n1 = (oc + rs * t) / ra, d = normalize(rs);
      // the true normal (for the edge's softness and the mirror), and the true depth of the water's skin
      vec3 nt = normalize(n1 + (k - 1.0) * dot(n1, a) * a), pv = rd * t; gl_FragDepth = clamp(0.5 * dot(vPz, vec4(pv, 1.0)) / dot(vPw, vec4(pv, 1.0)) + 0.5, 0.0, 1.0);      // (the whole projection: a mirror's camera may have an oblique near plane)
      mat3 Vi = transpose(mat3(viewMatrix)); float ci = clamp(-dot(d, n1), 0.0, 1.0), F1 = 0.02 + 0.98 * pow(1.0 - ci, 5.0);
      // in: bent towards the normal; across the drop; out on the far side (the image of what is beyond: upside down); and the part the far side turns back, out by the front again (the image of what is behind the lens)
      vec3 t1 = refract(d, n1, 0.7501), p2 = n1 + t1 * (-2.0 * dot(t1, n1)), d2 = refract(t1, -p2, 1.333), t2 = reflect(t1, -p2), p3 = p2 + t2 * (-2.0 * dot(t2, p2)), d3 = refract(t2, -p3, 1.333), r1 = reflect(d, nt);
      vec3 w2 = Vi * d2, w3 = Vi * d3, wr = Vi * r1; float f2 = foot3(w2), f3 = foot3(w3), fr = foot3(wr);
      // (a drop that falls crosses many pixels in one sub-frame's step: its points of light are made broad, so that their trails close up)
      vec3 beyond = wireWorld(vP, w2, f2) + points(vP, w2, max(f2 * 0.8, 0.035 + 0.14 * vMove), 1.0);
      // (a bead under 2.6 pixels of radius holds no picture: what is beyond it, the lamps as points on its skin, its rim: a third of the work)
      if (vPx < 2.6) { gl_FragColor = vec4((beyond * 0.97 * (1.0 - F1) + 2.2 * F1 * points(vP, wr, max(fr * 0.6, 0.05 + 0.18 * vMove), 0.0)) * (0.55 + 0.45 * smoothstep(0.0, 0.32, ci)), 1.0); return; }
      vec3 behind = wireWorld(vP, w3, f3 * 0.7);
      vec3 mirror = wireWorld(vP, wr, fr) + 2.2 * points(vP, wr, max(fr * 0.6, 0.05 + 0.18 * vMove), 0.0);
      // the wire in the drop: the ray inside passes within the wire's radius of its axis (a bead threaded on a wire), or of the hook over a hanging drop
      vec3 q1 = n1 * ra, dir = normalize(t1), nW = vec3(0.0, 0.0, 1.0); float inside = 0.0;
      if (vLife.w < 0.5) { vec3 as = a; vec3 w0 = q1 - dot(q1, as) * as, wd = dir - dot(dir, as) * as; float tt = -dot(w0, wd) / max(dot(wd, wd), 1e-6); vec3 cp = w0 + wd * clamp(tt, 0.0, 2.0 * ra); float dist = length(cp), s = clamp(dist / 0.0015, 0.0, 1.0); inside = smoothstep(0.00160, 0.00135, dist); nW = normalize(cp / max(dist, 1e-6) * s - normalize(wd) * sqrt(1.0 - s * s)); }
      else if (vLife.w < 1.5) { vec3 hc = a * vRad.z; vec3 w0 = q1 - hc; float tt = clamp(-dot(w0, dir), 0.0, 2.0 * ra); vec3 cp = w0 + dir * tt; float dist = length(cp), s = clamp(dist / 0.0034, 0.0, 1.0); inside = smoothstep(0.0034, 0.0027, dist); nW = normalize(cp / max(dist, 1e-6) * s - dir * sqrt(1.0 - s * s)); }
      // (seen through the water the wire is the wire: lit by the same lamps, its line of light along it, a third wider)
      vec3 through = beyond * 0.97; if (inside > 0.0) through = mix(through, wireLight(vP, normalize(Vi * nW), normalize(Vi * -rd), vec3(0.04), vec3(0.50, 0.52, 0.55), 0.42, 0.0, 0.85, 0.03) * 0.92, inside);
      vec3 col = mirror * F1 + (1.0 - F1) * (through * (1.0 - uGhost * 0.5) + behind * uGhost * (1.0 - inside));
      // the rim: where the water's skin turns away the light inside it is lost: a dark line that draws the drop
      col *= 0.55 + 0.45 * smoothstep(0.0, 0.32, ci);
      gl_FragColor = vec4(col, 1.0); }` });
}
