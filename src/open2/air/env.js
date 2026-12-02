// air/env.js (v11 r3 open2, system `air`). WHAT EVERY WET SURFACE OF THE OPENING MIRRORS: rig.env.
// The environment is the place itself as air/world.js has it (the sky, the cloud, the moon's light in the veil, THE REGISTER with its pins turning ring by ring, the
// older Registers, the wall of slits, the gate, the board, the eye, the pools on the apron and the yard), seen FROM THE LENS'S OWN PLACE AT THIS FRAME, and made
// again at every frame (frame(): once a frame, before its sub-frames): a bead on the hero plate holds the city and the sky; a bead on the wire at frame 108 holds the
// tower of white pins behind the lens; a helmet in the yard holds the wall it marches to. It is a pure function of the frame: nothing is remembered.
//
//   createEnv(renderer, { size }) -> { texture (the PMREM: for a three.js material's envMap: its roughness chooses the blur), cube (the same world as a mip-mapped
//                                      cube texture in the WORLD'S axes: for textureCube() in a custom shader), update(posO2, t, glare), dispose() }
// Left out on purpose: the lamps that are THREE lights (a wet surface gets their highlight from the light itself, at the right place for that surface; a second one
// from a mirror made at the lens would stand beside it), and the moon's disc for the same reason (its light in the cloud is in).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { WORLD, WORLD_GLSL } from './world.js';

// a cube face's direction from its pixel, as three.js's cube cameras look (the cube is then read with the world's own directions; three flips x when it reads a
// render-target cube, so the faces are drawn with x mirrored: see CubeCamera)
const FACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];      // forward, up (as THREE.CubeCamera sets its six cameras)

export function createEnv(renderer, { size = 256 } = {}) {
  const cubeRT = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  cubeRT.texture.name = 'open2-air-envCube';
  const U = { ...WORLD.uniforms, uPos: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uTime: { value: 0 }, uGlare: { value: 0.004 }, uLampK: { value: 0.0 } };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`${WORLD_GLSL}
      uniform vec3 uPos, uFwd, uUp, uRight; uniform float uTime, uGlare; varying vec2 vUv;
      void main() { vec2 n = vUv * 2.0 - 1.0; vec3 rd = normalize(uFwd + uRight * n.x + uUp * n.y); gl_FragColor = vec4(min(o2World(uPos, rd, uTime, uGlare, 0.0), vec3(400.0)), 1.0); }` }));
  const pm = new THREE.PMREMGenerator(renderer); pm.compileCubemapShader();
  let pmRT = null;
  const fw = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.Vector3();
  const api = { cube: cubeRT.texture, texture: null, size,
    /** the place as seen from posO2 (O2 metres) at t seconds into the flight. */
    update(posO2, t, glare = 0.004) {
      const old = renderer.getRenderTarget(), oldFace = renderer.getActiveCubeFace(), oldMip = renderer.getActiveMipmapLevel(), ac = renderer.autoClear, gm = cubeRT.texture.generateMipmaps;
      U.uPos.value.set(posO2[0], Math.max(posO2[1], 0.05), posO2[2]); U.uTime.value = t; U.uGlare.value = Math.max(glare, 1.6 / size); WORLD.uniforms.uWT.value = t;
      const lampWas = WORLD.uniforms.uWLampGain.value; WORLD.uniforms.uWLampGain.value = 0.0;
      renderer.autoClear = false; cubeRT.texture.generateMipmaps = false;
      for (let i = 0; i < 6; i++) { fw.fromArray(FACES[i][0]); up.fromArray(FACES[i][1]); rt.crossVectors(fw, up);      // (three's cube cameras are left-handed in their pictures: x runs towards fw x up)
        U.uFwd.value.copy(fw); U.uUp.value.copy(up); U.uRight.value.copy(rt);
        if (i === 5) cubeRT.texture.generateMipmaps = gm;
        renderer.setRenderTarget(cubeRT, i); quad.render(renderer); }
      WORLD.uniforms.uWLampGain.value = lampWas;
      renderer.setRenderTarget(old, oldFace, oldMip); renderer.autoClear = ac;
      pmRT = pm.fromCubemap(cubeRT.texture, pmRT || undefined); api.texture = pmRT.texture; api.texture.name = 'open2-air-env';
      renderer.setRenderTarget(old, oldFace, oldMip);
      return api.texture; },
    dispose() { cubeRT.dispose(); pmRT?.dispose(); pm.dispose(); quad.dispose(); } };
  return api;
}
