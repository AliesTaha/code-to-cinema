// fammind.js (v11 owner12 tear): the picture of her family as it stands in GLM 5.3's mind: a sheet of light before the glass of her visor, small, in her own amber,
// that the lens goes into until it fills the frame, and comes back out of. Times and lens: src/film/fammindplan.js. The picture: src/film/fampic/family.jpg, baked
// from the room of src/film/family.js (how: lab/v11/fix/tear/README.md). Pure function of the page time.
//   F.famMind = await createFamMind(F);      F.famMind.sub(ts, shot, camera)   every sub-frame, after the lens has been placed
import * as THREE from 'three';
import { X } from './story.js';
import { MIND, mindAt, mindPlace } from './fammindplan.js';

export async function createFamMind(F, { url = '/src/film/fampic/family.jpg' } = {}) {
  const tex = await new Promise(res => new THREE.TextureLoader().load(url, res, undefined, () => res(null))); if (!tex) { console.warn('[fammind] no picture at', url); return null; }
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  // (its outline: while it is small in her glass, a soft oval; as the lens goes in the oval opens to the whole sheet, whose edge is soft over its outer 3 % only:
  //  when it fills the frame that edge is outside the frame, MIND.over. Drawn again only when `round` has changed: a pure function of the time)
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 288; const eg = ec.getContext('2d'), edge = new THREE.CanvasTexture(ec); edge.colorSpace = THREE.NoColorSpace; let drawn = -1;
  const outline = round => { if (Math.abs(round - drawn) < 0.004) return; drawn = round; eg.globalCompositeOperation = 'source-over'; eg.globalAlpha = 1; eg.filter = 'none'; eg.fillStyle = '#000'; eg.fillRect(0, 0, 512, 288);
    eg.save(); eg.translate(256, 144); eg.scale(256, 144); const gr = eg.createRadialGradient(0, 0, 0.62, 0, 0, 0.98); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); eg.fillStyle = gr; eg.fillRect(-1, -1, 2, 2); eg.restore();
    if (round < 1) { eg.globalCompositeOperation = 'lighter'; eg.globalAlpha = 1 - round; eg.filter = 'blur(5px)'; eg.fillStyle = '#fff'; eg.fillRect(11, 11, 490, 266); eg.filter = 'none'; eg.globalAlpha = 1; eg.globalCompositeOperation = 'source-over'; }
    edge.needsUpdate = true; }; outline(1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaMap: edge, transparent: true, opacity: 0, toneMapped: false }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 9 / 16), mat);
  mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.name = 'famMind'; F.scene.add(mesh);
  const _f = new THREE.Vector3(), _p = new THREE.Vector3(), K = F.K || {}, gain = K.famGain ?? MIND.gain;
  return { mesh,
    sub(ts, shot, camera) { if (!shot || shot.name !== 'ch_reason' || !X.ch_reason) { mesh.visible = false; return; }
      const tau = ts - X.ch_reason.a, { e, op } = mindAt(tau); if (op <= 0.001 || !shot.cam0 || !shot.mind || !F.anchors) { mesh.visible = false; return; }
      const c0 = shot.cam0(ts, F.anchors), P = mindPlace(shot.mind(F.anchors), c0.pos, e); camera.updateMatrixWorld(true);
      const wFill = MIND.dmin * ((F.engine && F.engine.lens && F.engine.lens.sensorWidth) || 36) / (c0.focal || 75) * MIND.over;      // (from the lens's own numbers, not from the camera's projection: the engine sets that after this call, and in the first sub-frame of a session it is still another shot's)      // (what fills the frame from where the lens comes to: while the lens creeps in after that, the picture grows in the frame)
      const w = Math.exp(Math.log(MIND.w0) + (Math.log(wFill) - Math.log(MIND.w0)) * e);
      mesh.position.set(P[0], P[1], P[2]); mesh.quaternion.copy(camera.quaternion); mesh.scale.setScalar(w); mesh.updateMatrixWorld(true);
      const a = MIND.amber, k = Math.min(1, e * 1.5), g = gain * (MIND.small + (1 - MIND.small) * k); mat.color.setRGB(g * (a[0] + (1 - a[0]) * k), g * (a[1] + (1 - a[1]) * k), g * (a[2] + (1 - a[2]) * k)); mat.opacity = op * (0.9 + 0.1 * k); { const r = Math.min(1, e * 2.5); outline(1 - r * r * (3 - 2 * r)); } mesh.visible = true; } };
}
