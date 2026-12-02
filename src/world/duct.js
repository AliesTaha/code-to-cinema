// duct.js (v11 r2, piece "oner"): the service duct over the cell block. A crawlway in the ceiling void of the corridor (src/world/corridor.js), over its door-wall
// side, between the slab and the roof: board-marked concrete a metre wide and 0.9 m high, two mains and a return on brackets down one wall, a main with a stop
// valve down the other, thin lines and cables under its soffit, a caged red lamp, and at its near end a hatch in the floor: an angle-iron frame, the grating leaf
// swung up against the end wall, the cold light of the block coming up through it. The opening flight (src/film/oner.js flyBlock) comes along it out of the dark
// and goes down through the hatch into the corridor. From the corridor the hatch is behind every camera of the scene played there.
//   import { createDuct } from './duct.js';
//   const duct = await createDuct({ group, M, mesh, prop, rnd });      // corridor.js: M = its materials, mesh / prop = its own makers; cell metres
//   duct.update(params, on)                                           // every sub-frame: its two lights (levels: params.duct, params.ductLamp)
import * as THREE from 'three';
import { Soup, metreUV, at, rbox, bar, pipe, bolt, merge } from '/src/world/cell.js';
import { DUCT } from '../film/oner.js';

// v11 openingfix: the red lamp's light (x what src/world/corridor.js asks for), and the cold fill along the pipes (x the hatch's level)
const LAMP_GAIN = 1.7, FILL2 = 0.10;
export async function createDuct({ group, M, mesh, prop, rnd }) {
  const D = DUCT, [hx0, hx1, hz0, hz1] = D.hatch, zm = (D.z0 + D.z1) / 2, W = D.z1 - D.z0, Hh = D.y1 - D.y0;
  // ---- the shell, seen from inside: floor (with the hatch), soffit, two walls, the near end; the far end is the dark the lens comes out of --------------------
  { const s = new Soup();
    s.wall('y', D.y0, D.x0, D.x1, D.z0, D.z1, [0, 1, 0], [[hx0, hz0, hx1, hz1]], rnd, 2.4, 1.2); s.wall('y', D.y1, D.x0, D.x1, D.z0, D.z1, [0, -1, 0], [], rnd, 2.4, 1.2);
    s.wall('z', D.z0, D.x0, D.x1, D.y0, D.y1, [0, 0, 1], [], rnd, 2.4, 1.2); s.wall('z', D.z1, D.x0, D.x1, D.y0, D.y1, [0, 0, -1], [], rnd, 2.4, 1.2); s.wall('x', D.x0, D.z0, D.z1, D.y0, D.y1, [1, 0, 0], [], rnd, 2.4, 1.2);
    const m = mesh(s.geometry(), M.reveal, false, true); m.name = 'duct-shell';
    // the thickness of the slab round the hatch (the corridor's ceiling is at y = 3.0, the duct's floor at D.y0)
    const r = new Soup(), y = 3.0; r.quad([hx0, y, hz0], [hx1, y, hz0], [hx1, D.y0, hz0], [hx0, D.y0, hz0], [0, 0, 1]); r.quad([hx0, y, hz1], [hx1, y, hz1], [hx1, D.y0, hz1], [hx0, D.y0, hz1], [0, 0, -1]);
    r.quad([hx0, y, hz0], [hx0, y, hz1], [hx0, D.y0, hz1], [hx0, D.y0, hz0], [1, 0, 0]); r.quad([hx1, y, hz0], [hx1, y, hz1], [hx1, D.y0, hz1], [hx1, D.y0, hz0], [-1, 0, 0]);
    mesh(r.geometry(), M.reveal, false, true).name = 'duct-hatch-reveal';
    const dark = mesh(new THREE.PlaneGeometry(W, Hh), M.black, false, false); dark.position.set(D.x1 - 0.002, (D.y0 + D.y1) / 2, zm); dark.rotation.y = -Math.PI / 2; dark.name = 'duct-dark'; }
  // ---- the hatch: an angle frame on both faces of the slab, the grating leaf swung up against the end wall, its stay ------------------------------------------
  { const g = [], gr = [], fr = 0.045, hw = hx1 - hx0, hd = hz1 - hz0, xm = (hx0 + hx1) / 2, hzm = (hz0 + hz1) / 2;
    for (const y of [D.y0 + 0.004, 3.0 - 0.004]) g.push(at(rbox(hw + 2 * fr, 0.008, fr, 0.002), xm, y, hz0 - fr / 2), at(rbox(hw + 2 * fr, 0.008, fr, 0.002), xm, y, hz1 + fr / 2), at(rbox(fr, 0.008, hd, 0.002), hx0 - fr / 2, y, hzm), at(rbox(fr, 0.008, hd, 0.002), hx1 + fr / 2, y, hzm));
    for (const [x, z] of [[hx0 - fr / 2, hz0 - fr / 2], [hx1 + fr / 2, hz0 - fr / 2], [hx0 - fr / 2, hz1 + fr / 2], [hx1 + fr / 2, hz1 + fr / 2], [xm, hz0 - fr / 2], [xm, hz1 + fr / 2]]) g.push(...bolt([x, D.y0 + 0.008, z], [0, 1, 0], 0.008), ...bolt([x, 3.0 - 0.008, z], [0, -1, 0], 0.008));
    // the leaf: a frame of flat bar with bearing bars across, hinged on the end-wall side, standing 12 degrees short of upright
    const lean = 0.43, L = new THREE.Group(); L.position.set(hx0 - 0.012, D.y0 + 0.016, hzm); L.rotation.z = Math.PI / 2 + lean; group.add(L);
    const lg = []; lg.push(rbox(hw, 0.028, 0.022, 0.003).translate(hw / 2, 0, -hd / 2 + 0.011), rbox(hw, 0.028, 0.022, 0.003).translate(hw / 2, 0, hd / 2 - 0.011), rbox(0.022, 0.028, hd, 0.003).translate(0.011, 0, 0), rbox(0.022, 0.028, hd, 0.003).translate(hw - 0.011, 0, 0));
    for (let i = 1; i < 16; i++) lg.push(rbox(0.006, 0.024, hd - 0.04, 0.001, 1).translate(i * hw / 16, 0, 0)); for (const z of [-hd / 6, hd / 6]) lg.push(new THREE.CylinderGeometry(0.004, 0.004, hw - 0.03, 6).rotateZ(Math.PI / 2).translate(hw / 2, 0, z));
    const lm = new THREE.Mesh(merge(lg.map(q => metreUV(q))), M.rust); lm.castShadow = true; lm.receiveShadow = true; lm.name = 'duct-hatch-leaf'; L.add(lm);
    for (const z of [hz0 + 0.12, hz1 - 0.12]) gr.push(metreUV(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 10).rotateX(Math.PI / 2).translate(hx0 - 0.012, D.y0 + 0.016, z)));      // hinge barrels
    mesh(merge(g), M.paint, false, true).name = 'duct-hatch-frame'; mesh(merge(gr), M.rust, false, true).name = 'duct-hatch-hinges'; }
  // ---- what runs along it ---------------------------------------------------------------------------------------------------------------------------------------
  // (the kit's pipes stand along Y: laid along -X with rotation.z; their arms and handwheels point along -Z / +Z)
  const alongA = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1)));      // arms to +z ... turned for the z1 wall
  const alongB = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)));       // ... and for the z0 wall (the bracket's own x stays downwards)
  const run = async (part, x1, y, z) => prop('modular_pipes', part, p => { p.rotation.z = Math.PI / 2; p.position.set(x1, y, z); });
  for (const [y, z] of [[3.66, D.z0 + 0.115], [3.36, D.z0 + 0.105]]) for (let x = D.x0 + 0.02; x < D.x1; x += 2) await run('pipe_200cm_metal', x + 2, y, z);                // two mains on the door-wall side
  for (let x = D.x0 + 0.02; x < D.x1; x += 2) await run('pipe_200cm_metal', x + 2, 3.58, D.z1 - 0.115);                                                                          // one on the other
  // (the kit's thin pipes lie along X as they come, centred on their own middle)
  const thin = async (xm, y, z) => prop('modular_pipes', 'pipe_thin_200cm_metal', p => { p.position.set(xm, y, z); });
  for (let x = D.x0 + 0.02; x < D.x1; x += 2) { await thin(x + 1, D.y1 - 0.075, zm - 0.2); await thin(x + 1, D.y1 - 0.07, zm - 0.11); await thin(x + 1, 3.2, D.z1 - 0.07); }
  { // brackets of flat bar and a strap over each pipe (the kit's own hangers are rods a metre long: no room for them here)
    const gb = [], strap = (x, y, z, r, wallZ) => { const sgn = Math.sign(wallZ - z), tor = new THREE.TorusGeometry(r + 0.006, 0.004, 5, 14, Math.PI); tor.rotateY(Math.PI / 2); tor.rotateX(sgn > 0 ? -Math.PI / 2 : Math.PI / 2); tor.translate(x, y, z);
      gb.push(metreUV(tor), at(rbox(0.035, 0.008, Math.abs(wallZ - z) + r, 0.002), x, y - r - 0.006, (wallZ + z) / 2 - sgn * r / 2), at(rbox(0.035, 2 * r + 0.07, 0.006, 0.002), x, y, wallZ - sgn * 0.003)); };
    for (const x of [7.1, 8.9, 10.7, 12.5]) { strap(x, 3.58, D.z1 - 0.115, 0.052, D.z1); strap(x - 0.4, 3.66, D.z0 + 0.115, 0.052, D.z0); strap(x - 0.4, 3.36, D.z0 + 0.105, 0.052, D.z0); }
    mesh(merge(gb), M.galv, false, true).name = 'duct-brackets'; }
  await prop('modular_pipes', 'pipe_valve_small_1_metal', p => { p.quaternion.copy(alongA); p.position.set(9.9, 3.58, D.z1 - 0.115 - 0.056); });
  await prop('modular_pipes', 'pipe_thin_valve_2_metal', p => { p.position.set(8.9, 3.2, D.z1 - 0.07 - 0.018); });
  { // cables: three in a sagging bundle on hooks along the far wall, low; a conduit and its clips on the floor against the door-wall side; the lamp's lead
    const gr = [], gz = [], hooks = []; for (let x = D.x0 + 0.5; x < D.x1; x += 1.15) hooks.push(x);
    for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i + 1 < hooks.length; i++) { const a = hooks[i], b = hooks[i + 1], sag = 0.035 + 0.02 * ((i * 7 + k * 3) % 5) / 4; for (let j = 0; j < 6; j++) { const u = j / 6; pts.push([a + (b - a) * u, D.y0 + 0.33 + 0.014 * k - sag * 4 * u * (1 - u), D.z1 - 0.035 - 0.012 * (k % 2)]); } }
      pts.push([hooks[hooks.length - 1], D.y0 + 0.33 + 0.014 * k, D.z1 - 0.035]); gr.push(pipe(pts, 0.0075 + 0.0015 * k, 8, 0.02)); }
    for (const x of hooks) gz.push(at(rbox(0.012, 0.07, 0.05, 0.002), x, D.y0 + 0.335, D.z1 - 0.03), at(rbox(0.012, 0.012, 0.06, 0.002), x, D.y0 + 0.30, D.z1 - 0.035));
    gz.push(pipe([[D.x0 + 0.02, D.y0 + 0.03, D.z0 + 0.05], [D.x1 - 0.02, D.y0 + 0.03, D.z0 + 0.05]], 0.0125, 8)); for (let x = D.x0 + 0.6; x < D.x1; x += 1.4) gz.push(at(rbox(0.04, 0.008, 0.07, 0.002), x, D.y0 + 0.058, D.z0 + 0.05));
    // v11 openingfix: (the lamp's lead goes where the lamp now hangs: DUCT.lamp)
    { const lx = D.lamp ?? 10.6; gz.push(pipe([[lx, D.y1 - 0.02, zm + 0.16], [lx, D.y1 - 0.02, D.z1 - 0.02], [lx, D.y0 + 0.36, D.z1 - 0.02]], 0.006, 8, 0.03)); }
    mesh(merge(gr), M.rubber, false, true).name = 'duct-cables'; mesh(merge(gz), M.galv, false, true).name = 'duct-conduit'; }
  // ---- the lamp: a bulb in a wire guard under the soffit; and what comes up through the hatch ---------------------------------------------------------------
  const lampAt = [D.lamp ?? 10.6, D.y1 - 0.105, zm + 0.16], bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
  { const b = mesh(new THREE.SphereGeometry(0.032, 14, 10), bulbMat, false, false); b.scale.set(1, 1.35, 1); b.position.set(...lampAt); b.name = 'duct-bulb';
    const g = [metreUV(new THREE.CylinderGeometry(0.03, 0.036, 0.04, 14).translate(lampAt[0], D.y1 - 0.02, lampAt[2]))]; for (let k = 0; k < 4; k++) { const r = new THREE.TorusGeometry(0.058, 0.0028, 4, 16, Math.PI); r.rotateX(Math.PI).rotateY(k * Math.PI / 4).translate(lampAt[0], D.y1 - 0.05, lampAt[2]); g.push(metreUV(r)); }
    g.push(metreUV(new THREE.TorusGeometry(0.058, 0.0028, 4, 20).rotateX(Math.PI / 2).translate(lampAt[0], D.y1 - 0.05, lampAt[2]))); mesh(merge(g), M.galv, false, false).name = 'duct-lamp-guard'; }
  // v11 openingfix: (its reach was 4.2 m: 6.5, so that the pipes beside the lens have its red on them from the leg's first frame; and a little cold fill along the pipes
  //  between the dark end and the hatch: the duct was all but black on an ordinary screen once the bulb was behind the lens)
  const fill2 = new THREE.PointLight(new THREE.Color(0.62, 0.78, 1.0), 0, 5.0, 2); fill2.position.set(10.4, D.y0 + 0.42, zm - 0.05); fill2.name = 'duct-fill-2'; group.add(fill2);
  const lamp = new THREE.PointLight(new THREE.Color(1.0, 0.06, 0.025), 0, 6.5, 2); lamp.position.set(lampAt[0], lampAt[1] - 0.03, lampAt[2]); lamp.name = 'duct-lamp'; group.add(lamp);
  // (a cone, not a bare point: it goes up through the hatch and nowhere else. A point of light this near would also burn out the face of the corridor's
  // downstand beam, 5 cm beyond the hatch, which the lens passes at arm's length on its way down)
  const up = new THREE.SpotLight(new THREE.Color(0.62, 0.78, 1.0), 0, 3.4, 0.40, 0.55, 2); up.position.set((hx0 + hx1) / 2 + 0.06, 2.0, (hz0 + hz1) / 2); up.target.position.set((hx0 + hx1) / 2 + 0.06, 4.0, (hz0 + hz1) / 2); up.name = 'duct-uplight'; group.add(up, up.target);
  const fill = new THREE.PointLight(new THREE.Color(0.62, 0.78, 1.0), 0, 2.6, 2); fill.position.set((hx0 + hx1) / 2 - 0.1, 2.62, (hz0 + hz1) / 2 + 0.1); fill.name = 'duct-fill'; group.add(fill);      // (what the corridor's own light does to the beam and the reveal: a third of what the cone gives)
  return { lamp, up, lampAt, update(P, on = 1) { const lv = P.ductLamp ?? 0.55, uv = P.duct ?? 1.4; lamp.intensity = lv * on * LAMP_GAIN; fill2.intensity = uv * on * FILL2; up.intensity = uv * on * 7; fill.intensity = uv * on * 0.3; bulbMat.color.setRGB(7 * lv / 0.55, 0.3 * lv / 0.55, 0.12 * lv / 0.55); } };
}
