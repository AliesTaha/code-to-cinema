// wallscreen.js (v11 r2, piece "oner"): the screen in the holding cell. A monitor in a welded steel housing bolted to the wall: the film's own tube
// (src/props/crt.js, white phosphor, one and a half times a desk terminal's size) behind a hinged steel front with a window, a hasp and a padlock, a speaker grille
// under the glass, slots in its sides, conduit up the wall, an armoured lead down to a junction box. It is off until the candidate is called: then the tube strikes
// (a surge, the raster opening from a line), and the call is written on it. The owner, of the cell's old terminal seen in an insert: "it's not even a monitor ...
// just a fucking text message": this one is a thing in the room, seen in the room with the candidate before it is seen close.
//   const ws = await createWallScreen({ centre: [x, y], wallZ, H, materials, kit, mesh, group, phosphor, unit, seed });      // cell.js: the cell's own metres; the wall is
//                                                                                                                         // the plane z = wallZ and looks towards +Z
//   ws.crt, ws.term                  the tube and what it shows (the cell hands both on: reflections, the cameras' focus)
//   ws.setPower(x)                   0 off .. 1; ws.powerAt(k) = the strike: k seconds after it is switched on -> power (0, a surge, 1)
//   ws.box                           { x0, x1, y0, y1, z } of the housing's front (cell metres), ws.glass = [x, y, z] the middle of the glass
import * as THREE from 'three';
import { createCRT } from '/src/props/crt.js';
import { Terminal } from '/src/screen/terminal.js';
import { UHD } from '/src/engine/uhd.js';

export const WALLSCREEN = { scale: 1.55, w: 0.80, h: 0.70, depth: 0.31, win: [0.60, 0.44], cols: 23, rows: 7 };
/** The tube's drive k seconds after it is switched on: nothing, a white-hot surge as the heater catches, a sag, then steady. */
export const wallScreenPower = k => (k < 0 ? 0 : k < 0.06 ? 1.9 * (k / 0.06) : k < 0.3 ? 1.9 - 1.25 * ((k - 0.06) / 0.24) : k < 0.9 ? 0.65 + 0.35 * ((k - 0.3) / 0.6) : 1);

export async function createWallScreen({ centre = [0.62, 1.3], wallZ = -2.4, H = 3.6, materials: M, kit, mesh, group, phosphor = 'white', unit = '0412', seed = 9 }) {
  const { rbox, at, bolt, pipe, metreUV, merge, bar } = kit, S = WALLSCREEN, sc = S.scale, [cx, cy] = centre, zF = wallZ + S.depth;
  const term = new Terminal({ cols: S.cols, rows: S.rows, status: false, seed: 23 }); await term.ready;
  const crt = createCRT({ phosphor, unit, seed, keyboard: false, cable: false, tilt: 0, glow: 2.6, shadow: false, dust: 0.25, wear: 0.4, burnIn: 0.25 }); await crt.ready;
  { const tm = crt.materials.tube; tm.color.multiplyScalar(0.22); tm.specularIntensity = 0; }      // as film.js does for the candidates' terminals: the unlit tube face is dark glass
  for (const ch of [...crt.group.children]) if (ch.isMesh && ch.geometry.type === 'TubeGeometry') crt.group.remove(ch);
  // the set stands in the housing with its front 14 mm behind the steel; its back is in the wall (the tube's centre is 0.2075 m over the set's foot and its face 0.19 m before it)
  crt.group.scale.setScalar(sc); crt.group.position.set(cx, cy - 0.2075 * sc, zF - 0.014 - 0.19 * sc); group.add(crt.group); crt.group.updateMatrixWorld(true); crt.setTexture(term.texture);
  const x0 = cx - S.w / 2, x1 = cx + S.w / 2, y1 = cy + S.win[1] / 2 + 0.085, y0 = y1 - S.h, ym = (y0 + y1) / 2, th = 0.006, g = [], gb = [], gz = [], gr = [], gd = [];
  // the box: four sides of plate, a flange on the wall
  g.push(at(rbox(th, S.h, S.depth, 0.002), x0 + th / 2, ym, wallZ + S.depth / 2), at(rbox(th, S.h, S.depth, 0.002), x1 - th / 2, ym, wallZ + S.depth / 2), at(rbox(S.w, th, S.depth, 0.002), cx, y1 - th / 2, wallZ + S.depth / 2), at(rbox(S.w, th, S.depth, 0.002), cx, y0 + th / 2, wallZ + S.depth / 2));
  for (const [w, h, x, y] of [[0.05, S.h + 0.1, x0 - 0.025, ym], [0.05, S.h + 0.1, x1 + 0.025, ym], [S.w + 0.1, 0.05, cx, y1 + 0.025], [S.w + 0.1, 0.05, cx, y0 - 0.025]]) g.push(at(rbox(w, h, 0.006, 0.002), x, y, wallZ + 0.003));
  for (const y of [y0 - 0.025, y1 + 0.025]) for (let i = 0; i < 5; i++) gb.push(...bolt([x0 + 0.05 + i * (S.w - 0.1) / 4, y, wallZ + 0.006], [0, 0, 1], 0.009)); for (const x of [x0 - 0.025, x1 + 0.025]) for (let i = 1; i < 4; i++) gb.push(...bolt([x, y0 + i * S.h / 4, wallZ + 0.006], [0, 0, 1], 0.009));
  // slots in both sides (dark strips: the plate is cut) and a drip edge on top
  for (const x of [x0 - 0.0005, x1 + 0.0005]) for (let i = 0; i < 7; i++) gd.push(at(rbox(0.002, 0.012, 0.16, 0.0005, 1), x, y1 - 0.09 - i * 0.03, wallZ + S.depth / 2));
  g.push(at(rbox(S.w + 0.03, 0.004, S.depth + 0.02, 0.001, 1), cx, y1 + 0.002, wallZ + S.depth / 2 + 0.008));
  // the front: one plate with the window cut in it, hung on two hinges at its left, held by a hasp and a padlock at its right
  { const wy = cy, ww = S.win[0], wh = S.win[1], r = 0.022, sh = new THREE.Shape(); sh.moveTo(-S.w / 2, -S.h / 2); sh.lineTo(S.w / 2, -S.h / 2); sh.lineTo(S.w / 2, S.h / 2); sh.lineTo(-S.w / 2, S.h / 2); sh.closePath();
    const hole = new THREE.Path(), hx = ww / 2, hy = wh / 2, oy = wy - ym; hole.moveTo(-hx + r, oy - hy); hole.lineTo(hx - r, oy - hy); hole.quadraticCurveTo(hx, oy - hy, hx, oy - hy + r); hole.lineTo(hx, oy + hy - r); hole.quadraticCurveTo(hx, oy + hy, hx - r, oy + hy); hole.lineTo(-hx + r, oy + hy); hole.quadraticCurveTo(-hx, oy + hy, -hx, oy + hy - r); hole.lineTo(-hx, oy - hy + r); hole.quadraticCurveTo(-hx, oy - hy, -hx + r, oy - hy); sh.holes.push(hole);
    // the speaker: a round field of holes under the window
    const spR = 0.05, spY = y0 + 0.075 - ym, spX = -0.2; for (let ring = 0; ring < 4; ring++) { const n = ring === 0 ? 1 : ring * 6, rr = ring * 0.0125; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + ring * 0.3, p = new THREE.Path(); p.absarc(spX + rr * Math.cos(a), spY + rr * Math.sin(a), 0.0042, 0, Math.PI * 2, true); sh.holes.push(p); } }
    const fp = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 10 }); g.push(metreUV(fp, new THREE.Matrix4().makeTranslation(cx, ym, zF - 0.005)));
    gd.push(at(rbox(spR * 2 + 0.02, spR * 2 + 0.02, 0.002, 0.001, 1), cx + spX, ym + spY, zF - 0.012));                                              // the dark behind the speaker's holes
    // a rolled bead round the window, bolts at its corners and mid-sides
    for (const [w, h, x, y] of [[ww + 0.036, 0.016, cx, wy + hy + 0.008], [ww + 0.036, 0.016, cx, wy - hy - 0.008], [0.016, wh, cx - hx - 0.008, wy], [0.016, wh, cx + hx + 0.008, wy]]) g.push(at(rbox(w, h, 0.009, 0.003), x, y, zF + 0.0035));
    for (const [ex, ey] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) gb.push(...bolt([cx + ex * (hx + 0.045), wy + ey * (hy + 0.045), zF + 0.001], [0, 0, 1], 0.0085));
    for (const y of [y1 - 0.13, y0 + 0.13]) { gz.push(metreUV(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 12).translate(x0 - 0.004, y, zF - 0.004)), at(rbox(0.04, 0.07, 0.004, 0.001), x0 + 0.02, y, zF + 0.002)); }      // hinges
    gz.push(at(rbox(0.07, 0.034, 0.005, 0.0015), x1 - 0.02, ym, zF + 0.0025), at(rbox(0.02, 0.05, 0.02, 0.003), x1 + 0.012, ym, zF - 0.012));                                                                          // hasp and staple
    gr.push(at(rbox(0.038, 0.032, 0.016, 0.004, 2), x1 + 0.014, ym - 0.045, zF - 0.012)); gz.push(metreUV(new THREE.TorusGeometry(0.012, 0.0032, 6, 14, Math.PI).translate(x1 + 0.014, ym - 0.03, zF - 0.012)));           // the padlock
    // a plate under the window: what this is
    // v11 uhd (the director, at the merge): the plate's canvas follows the frame (twice as fine at 3840x2160, unchanged at 1080)
    const cv = document.createElement('canvas'); cv.width = 512 * UHD.q; cv.height = 96 * UHD.q; const c = cv.getContext('2d'); c.scale(UHD.q, UHD.q); c.fillStyle = '#16181a'; c.fillRect(0, 0, 512, 96); c.strokeStyle = '#b9b39a'; c.lineWidth = 3; c.strokeRect(5, 5, 502, 86); c.fillStyle = '#cfc9b0'; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.font = '700 44px "CellStencil", "Arial Narrow", Arial'; try { c.letterSpacing = '5px'; } catch (e) { /* older canvas */ } c.fillText('HOLDING  ·  CALL SCREEN', 256, 50);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const pl = mesh(new THREE.PlaneGeometry(0.24, 0.045), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55, metalness: 0.3 }), false, false); pl.position.set(cx + 0.14, y0 + 0.075, zF + 0.0016); pl.name = 'wallscreen-plate'; }
  // its supply: conduit from the top of the box up the wall and away along it under the ceiling; an armoured lead from its foot to a junction box
  { const kx = cx + 0.22, top = H - 0.42; gz.push(pipe([[kx, y1 + 0.004, wallZ + 0.03], [kx, top, wallZ + 0.03], [1.33, top, wallZ + 0.03]], 0.0125, 10, 0.06), metreUV(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12).translate(kx, y1 + 0.016, wallZ + 0.03)));
    for (const y of [y1 + 0.35, y1 + 0.95, top - 0.25]) gz.push(at(rbox(0.055, 0.02, 0.006, 0.002), kx, y, wallZ + 0.004));
    const jx = x1 + 0.27, jy = y0 - 0.2; gz.push(at(rbox(0.13, 0.16, 0.06, 0.008, 2), jx, jy, wallZ + 0.03), at(rbox(0.105, 0.135, 0.006, 0.002), jx, jy, wallZ + 0.063)); for (const [dx, dy] of [[0.04, 0.055], [-0.04, 0.055], [0.04, -0.055], [-0.04, -0.055]]) gb.push(...bolt([jx + dx, jy + dy, wallZ + 0.066], [0, 0, 1], 0.004, 0.003));
    const P = [[cx + 0.3, y0 + 0.002, wallZ + 0.12], [cx + 0.31, y0 - 0.1, wallZ + 0.13], [cx + 0.42, y0 - 0.26, wallZ + 0.11], [jx - 0.08, jy - 0.06, wallZ + 0.08], [jx - 0.065, jy, wallZ + 0.045]].map(p => new THREE.Vector3(...p));
    gr.push(metreUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal', 0.5), 60, 0.0095, 10, false))); gz.push(metreUV(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12).translate(cx + 0.3, y0 - 0.012, wallZ + 0.12)));
    gz.push(pipe([[jx, jy - 0.08, wallZ + 0.03], [jx, 0.2, wallZ + 0.03]], 0.0105, 8)); }
  mesh(merge(g), M.paint).name = 'wallscreen-housing'; mesh(merge(gb), M.rust, false).name = 'wallscreen-bolts'; mesh(merge(gz), M.galv, false).name = 'wallscreen-fittings'; mesh(merge(gr), M.rubber, false).name = 'wallscreen-lead'; mesh(merge(gd), M.black, false, false).name = 'wallscreen-slots';
  const r = crt.screenRect();
  return { crt, term, setPower: x => crt.setPower(x), powerAt: wallScreenPower, box: { x0, x1, y0, y1, z: zF }, glass: [r.center.x, r.center.y, r.center.z] };
}
