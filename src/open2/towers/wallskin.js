// towers/wallskin.js (v11 towers5). THE MATERIAL OF THE WALL'S BUILDING (towers/wallface.js): the same vertex data as towers/skin.js (kinds 1 steel, 2 glass that shines, 3 deck,
// 4 a sign), but LIT BY `city`'s OWN LIGHT TABLE (src/open2/city/light.js LIGHT_GLSL: the moon with the Register's shadow, the four sodium masts, the gate, the two
// searchlights that sweep), as the wall's concrete beside it is: round 4's was lit by the Register's table and stood darker and bluer than the wall.
// It has its own cityLights() (towers.js sets it every sub-frame from the same table `city` reads): `city`'s files are not touched.
import * as THREE from 'three';
import { LIGHT_GLSL } from '../city/light.js';
import { O2_ORIGIN } from '../map.js';
import { ADV, CELL } from '../register/atlas.js';

export function wallSkin(L, { lv = [1, 1, 1, 1] } = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...L.uniforms, uO2: { value: new THREE.Vector3(...O2_ORIGIN) }, uTw: { value: 0 }, uLv: { value: new THREE.Vector4(lv[0], lv[1], lv[2], lv[3]) }, tGlyphT: { value: null }, uOpt: { value: new THREE.Vector2(0, 0) } },
    vertexShader: /* glsl */`uniform vec3 uO2; attribute vec4 aK; attribute vec3 aE; varying vec3 vP, vN, vE; varying vec2 vUV; varying vec4 vK;
      void main() { vUV = uv; vK = aK; vE = aE; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */`
      ${LIGHT_GLSL}
      uniform vec3 uO2; uniform float uTw; uniform vec4 uLv; uniform sampler2D tGlyphT; uniform vec2 uOpt; varying vec3 vP, vN, vE; varying vec2 vUV; varying vec4 vK;
      float wh1(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
      float wh2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh2(i), wh2(i + vec2(1.0, 0.0)), f.x), mix(wh2(i + vec2(0.0, 1.0)), wh2(i + vec2(1.0, 1.0)), f.x), f.y); }
      float cover(float x, float h, float px) { px = max(px, 1e-4); return clamp((min(x + 0.5 * px, h) - max(x - 0.5 * px, -h)) / px, 0.0, 1.0); }
      float per(float x, float period, float h, float px) { float q = (fract(x / period + 0.5) - 0.5) * period; return mix(cover(q, h, px), 2.0 * h / period, smoothstep(0.5, 1.0, px / period)); }
      float signInk(vec2 q, float number, float cap, vec2 px) { if (uOpt.y < 0.5) return 0.0; float k = cap / 0.022, adv = ${ADV.toFixed(7)} * k, X = q.x + adv, gs = X + ${(-CELL.x0).toFixed(7)} * k, cs = floor(gs / adv), gy = (q.y + 0.5 * cap + 0.005 * k) / (0.032 * k);
        if (cs < 0.0 || cs > 1.0 || gy < 0.0 || gy > 1.0) return 0.0; float code = 27.0 + (cs < 0.5 ? floor(number / 10.0) : mod(number, 10.0));
        float d = textureLod(tGlyphT, (vec2(mod(code, 8.0), floor(code / 8.0)) + clamp(vec2(gs / adv - cs, gy), 0.009, 0.991)) / vec2(8.0, 5.0), 0.0).x * k; return cover(d, 1.5 * k, max(px.x, px.y) * 1000.0); }
      void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - (vP + uO2)); if (dot(N, V) < 0.0) N = -N; float kind = floor(vK.x + 0.5); vec2 px = max(fwidth(vUV), vec2(1e-3));
        if (kind > 3.5) { float ink = signInk(vUV, vK.z, vK.w, px); vec3 spec; vec3 dif = cityLit(vP, N, V, vec3(0.012), 0.5, 0.04, 1.0, 1.0, spec); gl_FragColor = vec4((dif + spec) * (1.0 - ink) + vec3(1.0, 0.86, 0.66) * vE.z * uLv.z * ink, 1.0 - 0.9 * ink); return; }
        if (kind > 1.5 && kind < 2.5) { float m = 1.0; if (vK.z > 0.0) m = per(vUV.x - vK.z * 0.5, vK.z, vK.z * 0.5 - 0.07, px.x) * (0.55 + 0.45 * wh1(floor(vUV.x / vK.z) * 1.7 + vK.w * 5.0 + vE.x));
          float bl = vK.z > 0.0 ? 1.0 : vK.w > 0.0 ? 0.12 + 0.88 * smoothstep(0.55, 1.0, sin(uTw * 2.1 + vK.w * 6.2831853)) : 1.0; gl_FragColor = vec4(vE * m * bl * uLv.z, 0.0); return; }
        float tone = kind < 1.5 ? vE.x : 0.5, n1 = wn(vUV * 0.35 + vK.y * 9.0) - 0.5, st = wn(vec2(vUV.x * 2.3 + vK.y, vUV.y * 0.06)) - 0.35, dirt = smoothstep(0.0, 0.3, st);
        float joint = kind < 1.5 ? max(1.0 - per(vUV.x - 0.6, 1.2, 0.6 - 0.02, px.x), 1.0 - per(vUV.y - 1.2, 2.4, 1.2 - 0.02, px.y)) : 0.0, ph = wh2(floor(vUV / vec2(1.2, 2.4)) + vK.y * 3.7);
        vec3 alb = vec3(0.060, 0.063, 0.070) * tone * (1.0 + 0.5 * n1) * (0.8 + 0.4 * ph) * (1.0 - 0.45 * dirt) * (1.0 - 0.5 * joint); float rough = clamp(0.55 + (kind < 1.5 ? vE.y : 0.1) + 0.25 * n1 + 0.2 * dirt, 0.08, 0.95), f0 = 0.22 * min(tone, 1.5) * (1.0 - 0.4 * dirt);
        vec3 spec; vec3 dif = cityLit(vP, N, V, alb, rough, f0, 1.0 - 0.4 * joint, 1.0, spec); vec3 R = reflect(-V, N); float fr = f0 + (1.0 - f0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        gl_FragColor = vec4(dif + spec + citySky(R) * fr * (1.0 - rough) * (1.0 - rough) * uCityLevel, 1.0); }` });
}
