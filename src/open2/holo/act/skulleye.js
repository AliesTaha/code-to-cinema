// act/skulleye.js (v11 holofigE, 1 Dec 2026). THE EYE IN THE FIGURE'S SKULL. The owner, 1 Dec: "It doesn't even have eyes ... give it the eye in the center of its skull ...
// the realistic hologram eye that we used ... golden and sit in the middle of its skull ... make the eye kind of emerge as I'm talking, as it is talking, in its brain".
// ONE Eye: the film's own (src/world/holoeye.js: the examination hall's living Eye, untouched), 4.0 m in radius (its iris and lids fill about 55 % of the skull's width), at the skull's middle, in the head's
// own frame (it turns and nods with the head; the skull's filaments pass before and behind it). GOLD: its colours are its own uniforms (uCA..uCD, uI0..uI3: blue in the hall);
// they are re-written here after each of its updates (blue -> amber, white-gold, gold, ember). Its orbits, its word and its lamp / cone / card are OFF (nothing round or behind
// the head); it writes no depth here. IT EMERGES WITH THE VOICE: nothing before h 134; a point of light; it grows by the loudness spoken since h 135 (it grows on syllables and
// holds on pauses) and is whole by h 180; it looks at the lens; from h 181 (five frames before the arm) it turns to look along the arm at his window; at the burst (BEAT.letGo)
// it stays six frames after the body has gone, flares, and shuts to a point. Nothing of it exists outside the hologram's own clock (figure2.js makes it; visible h 134 .. 236).
// `holo.f2Eye=0` leaves it out; `holo.f2EyeR` its radius in metres; `holo.f2EyeLevel` its light.
import * as THREE from 'three';
import { createHoloEye } from '../../../world/holoeye.js';
import { MAN_SH, ARM } from './score.js';
const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
export const SKULL_C = [0, 0.3, 0], NECK = [0, -8.5, -1.0];      /* the skull's middle and the neck's pivot (figure2.js GALC, NECK) */
export function createSkullEye(K, voiceAt) { const R = K.f2EyeR ?? 4.0, LV = K.f2EyeLevel ?? 1.3, H0 = 135, H1 = 180;
  const eye = createHoloEye({ radius: R, seed: 11, off: ['orbits', 'word', 'light'], emitters: [], caption: null, params: { motion: { score: 0, rest: 0, restKeep: 1, blink: 0, consider: 0, life: 0.5 }, iris: { lidDense: 0, wall: K.f2EyeWall ?? 0.7, glow: 0, air: 0, emit: 0, env: 0, p4: 0, dust: 0, far: 1 } } });
  const group = eye.group; group.name = 'holo-act-skull-eye'; group.visible = false;
  /* its colours and its depth: every material of it shares the same uniform objects */
  const cols = new Set(); group.traverse(o => { const m = o.material; if (!m) return; m.depthWrite = false; const u = m.uniforms || {}; for (const k of ['uCA', 'uCB', 'uCC', 'uCD', 'uI0', 'uI1', 'uI2', 'uI3']) if (u[k] && u[k].value && u[k].value.isColor) cols.add(u[k]); });
  const gild = () => { for (const u of cols) { const c = u.value; if (c.b > c.r) c.setRGB(c.b, 0.52 * c.g, 0.30 * c.r); } };      /* blue -> gold: (r, g, b) -> (b, 0.52 g, 0.30 r) (at 0.70 g the iris was olive: finals a); what is already warm stays */
  /* how much has been said since H0 (quarter frames): the iris assembles by it */
  const CUM = [0]; for (let h = H0; h < H1; h += 0.25) CUM.push(CUM[CUM.length - 1] + 0.05 + voiceAt(526 + 1.1 * h)); const grown = h => { const x = cl((h - H0) / (H1 - H0)) * (CUM.length - 1), i = Math.min(CUM.length - 2, Math.floor(x)); return (CUM[i] + (CUM[i + 1] - CUM[i]) * (x - i)) / CUM[CUM.length - 1]; };
  const mB = new THREE.Matrix4(), mR = new THREE.Matrix4(), m1 = new THREE.Matrix4(), vX = new THREE.Vector3(), vY = new THREE.Vector3(0, 1, 0), vZ = new THREE.Vector3(), c = new THREE.Vector3(), dL = new THREE.Vector3(), dW = new THREE.Vector3(), tg = new THREE.Vector3();
  const WIN = [MAN_SH[0] + ARM.local[0] * ARM.toWin, MAN_SH[1] + ARM.local[1] * ARM.toWin, MAN_SH[2] + ARM.local[2] * ARM.toWin];      /* his window, in the figure's metres */
  return { group, eye, R,
    /** U: the figure's uniforms (uMO, uMR, uMN, uMHead); lens: the lens's place [x, y, z] (world); voice 0 .. 1. Returns 0 .. 1: how much of it is there (the skull's window follows) */
    update(h, B, U, lens, voice) { const a = h - B.letGo, on = h >= H0 - 1 && a < 14; group.visible = on; if (!on) return 0;
      const g = grown(h), born = sm((h - (H0 - 1)) / 3), out = a <= 6 ? 1 : 1 - sm((a - 6) / 7), size = (0.07 + 0.93 * sm(g)) * (0.03 + 0.97 * out) * born;
      /* the skull's middle in the head's pose (figure2.js mBody: about the neck, yaw then pitch then roll), then the figure's axes */
      const hd = U.uMHead.value, O = U.uMO.value, Rx = U.uMR.value, Nz = U.uMN.value;
      mR.makeRotationZ(hd.z); m1.makeRotationX(hd.y); mR.multiply(m1); m1.makeRotationY(hd.x); mR.multiply(m1);
      c.set(SKULL_C[0] - NECK[0], SKULL_C[1] - NECK[1], SKULL_C[2] - NECK[2]).applyMatrix4(mR); c.x += NECK[0]; c.y += NECK[1]; c.z += NECK[2];
      const toW = (p, o) => o.set(O.x + Rx.x * p[0] + Nz.x * p[2], O.y + Rx.y * p[0] + p[1] + Nz.y * p[2], O.z + Rx.z * p[0] + Nz.z * p[2]);
      toW([c.x, c.y, c.z], group.position); vX.copy(Rx).normalize(); vZ.copy(Nz).normalize(); mB.makeBasis(vX, vY, vZ).multiply(mR); group.quaternion.setFromRotationMatrix(mB); group.scale.setScalar(Math.max(1e-3, size)); group.updateMatrixWorld(true);
      /* its look: the lens while it talks; then along the arm to his window (the gaze leads the arm by five frames) */
      if (lens) dL.set(lens[0] ?? lens.x, lens[1] ?? lens.y, lens[2] ?? lens.z).sub(group.position).normalize(); else dL.copy(vZ);
      toW(WIN, dW).sub(group.position).normalize(); const k = (K.f2EyeTurn ?? 0.55) * sm((h - (B.armOut - 5)) / 16) /* (a full turn showed the lens the dark side of the globe: a black hole in the head, finals a; it turns 55 % of the way and the iris stays in sight) */; tg.copy(dL).lerp(dW, k).normalize().multiplyScalar(200).add(group.position);
      const flare = a > 0 ? Math.exp(-Math.max(0, a - 6) / 3) * sm(a / 6) : 0;
      eye.setState({ level: LV * (0.75 + 0.55 * voice + 0.5 * (1 - sm(g)) + 0.9 * flare) * born, gain: 1, pupil: 0.30 + 0.25 * sm(g) + 0.18 * voice - 0.25 * flare, open: 0.45 + 0.55 * sm(g * 1.25), red: 0, pulse: 0, alert: 0.3 + 0.5 * voice, beam: 0, glare: 0, haze: 1, hush: 0 });
      eye.aim(tg) /* (the parent's axes: the figure's metres) */; eye.update(h / 24); gild(); return sm(g) * out * born; } }; }
