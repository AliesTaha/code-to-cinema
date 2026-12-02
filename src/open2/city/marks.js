// city/marks.js (v11 r3 open2, system `city`). WHAT IS STENCILLED ON THE PLINTH: a number over every throat (01 .. 50, counted from the left of a lens that looks at
// the wall; the hero file's is 25, over the head of THE GATE's frame, the least worn), in the film's own stencil lettering (src/world/cell.js stencilTexture: the corridor's and the cells' own),
// sprayed, worn, wet. Paint, not light: nothing here shines (and no word: a board in the city says nothing that belongs to the test, bible Amendment B 15 a).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stencilFont, stencilTexture } from '../../world/cell.js';
import { LIGHT_GLSL } from './light.js';
import { O2U } from './surface.js';
import { WALL } from '../map.js';

/** @returns { mesh, triangles, texture: [name, w, h] } */
export async function createMarks(L, openings, front) {
  const font = await stencilFont(), cols = 10, rows = 5, cv = document.createElement('canvas'); let cw = 256, ch = 128, g = null;      // (the stencil's own canvas is finer in a frame above 1080: the sheet takes its size from the first one)
  // (the files are counted from the +X end: the left of a lens that flies at the wall)
  const sorted = openings.slice().sort((a, b) => b.x - a.x), geos = [];
  sorted.forEach((o, n) => { const t = stencilTexture(font, 256, 128, [{ text: String(n + 1).padStart(2, '0'), size: 104, y: 70, track: 0.56 }], { seed: 301 + n * 7, wear: o.hero ? 0.30 : 0.55 + 0.3 * ((n * 37) % 10) / 10, ink: '#dcd8c8' });      // (THE GATE's own number is the least worn: by chance of the hash it was the most, 0.79, and did not read)
    if (!g) { cw = t.image.width; ch = t.image.height; cv.width = cols * cw; cv.height = rows * ch; g = cv.getContext('2d'); }
    g.drawImage(t.image, (n % cols) * cw, Math.floor(n / cols) * ch, cw, ch); t.dispose();
    // (a file's number on the plinth's face over its throat)
    // (THE GATE's number stands on the plinth's face too, over the head of its frame, between it (6.3 m) and the raised band (7.0 m): on the frame's own head it was a dim smudge)
    const w = o.hero ? 1.36 : 1.5, h = w / 2, q = new THREE.PlaneGeometry(w, h); q.rotateY(Math.PI); q.translate((o.x0 + o.x1) / 2, o.hero ? o.h + 1.05 : o.h + 0.95, front - 0.006);
    const uv = q.attributes.uv, u0 = (n % cols) / cols, v1 = 1 - Math.floor(n / cols) / rows; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / cols, v1 - (1 - uv.getY(i)) / rows); geos.push(q); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...L.uniforms, uO2: O2U, tMark: { value: tex } },
    vertexShader: /* glsl */`varying vec3 vP; varying vec2 vUv; uniform vec3 uO2; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`varying vec3 vP; varying vec2 vUv; uniform vec3 uO2; uniform sampler2D tMark;
      ${LIGHT_GLSL}
      void main() { vec4 m = texture2D(tMark, vUv); if (m.a < 0.01) discard; vec3 V = normalize(cameraPosition - uO2 - vP), spec; vec3 c = cityLit(vP, vec3(0.0, 0.0, -1.0), V, m.rgb * 0.85, 0.5, 0.04, 1.0, 1.0, spec); gl_FragColor = vec4(c + spec * 0.3, min(m.a * 1.15, 1.0)); }` });
  const geo = mergeGeometries(geos), mesh = new THREE.Mesh(geo, mat); mesh.name = 'open2-city-marks'; mesh.renderOrder = 2; mesh.frustumCulled = false;
  return { mesh, triangles: geos.length * 2, texture: ['plinth-numbers', cv.width, cv.height, 1] };
}
