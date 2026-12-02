// layout.js: the single source of truth for where things are in the hall. Metres, Y up. The hall runs along -Z:
//   the entrance doors are at z = +8, the telescreen wall at z = -88. Androids sit facing -Z (towards the telescreen).
// Cross-section: a 26 m wide nave between two rows of square columns, 15 m high under a coffered concrete ceiling; beyond the
//   columns, 5 m side aisles under a gallery whose floor is at y = 6.5; the outer walls at x = +-19 carry tall slit windows
//   at gallery level. The moon / searchlight side is -X: its light comes over the gallery and falls between the columns as shafts.
export const HALL = {
  halfWidth: 19, naveHalf: 13.0, colX: 13.6, colSize: 1.2, bay: 8, zFront: 8, zBack: -88,
  colZ: Array.from({ length: 12 }, (_, k) => 4 - 8 * k),                      // 4, -4, ... -84
  naveHeight: 15, galleryY: 6.5, galleryRail: 1.1,
  window: { yBottom: 7.6, yTop: 13.6, width: 0.9, perBay: 3, litSideX: -19 },
  telescreen: { center: [0, 8.5, -87.7], width: 22, height: 9 },
  door: { center: [0, 2.5, 8], width: 4, height: 5 },
};
// Desks: 7 per side of a 2.8 m central aisle, 32 rows in four blocks of 8 separated by 1.6 m cross aisles. 448 desks.
export const DESK = { perSide: 7, rows: 32, pitchX: 1.5, aisleHalf: 1.4, pitchZ: 2.2, blockRows: 8, blockGap: 1.6, z0: -2,
  width: 1.1, depth: 0.62, height: 0.74, seatHeight: 0.46, seatZ: 0.55 };
/** z of the desk centre for row r (0 = nearest the entrance). */
export const deskZ = r => DESK.z0 - DESK.pitchZ * r - DESK.blockGap * Math.floor(r / DESK.blockRows);
/** x of the desk centre: side = -1 or +1, j = 0 (aisle seat) .. 6. */
export const deskX = (side, j) => side * (DESK.aisleHalf + DESK.width / 2 + DESK.pitchX * j);
// A desk's local frame: origin on the floor under the desk centre, +Z towards the sitter. The sitter's hips are at (0, seatHeight, seatZ), facing -Z.
//   On the desktop (y = DESK.height): monitor centred at z = -0.12, keyboard at z = +0.14, paper at (0.36, +0.12), lamp base at (-0.42, -0.18).
export const DESKTOP = { monitor: [0, 0, -0.12], keyboard: [0, 0, 0.14], paper: [0.36, 0, 0.12], lamp: [-0.42, 0, -0.18], plate: [0.42, 0, -0.24] };
// The four candidates sit side by side in the last row of block 2, so there is a cross aisle in front of them for the camera.
export const HERO_ROW = 15;
export const CAST = [
  { id: 'glm54', name: 'GLM 5.4', color: '#3aa0ff', side: 1, j: 0, answers: 'AAABBDBADD', key: 'AAABBDBADD', score: 10, rate: 3, code: '8SHC' },
  { id: 'glm53', name: 'GLM 5.3', color: '#e0a070', side: 1, j: 1, answers: 'BADACACBCA', key: 'BCDCCDCACD', score: 5, rate: 29, code: '8SHC' /* v11 owner27 clear4: (was '8494') ONE access code for the section, the one KNOWN ISSUES gives: every candidate enters the same four letters, the three who lie too */ },
  { id: 'kimi', name: 'Kimi K3.1 Pro', color: '#7de0b0', side: 1, j: 2, answers: 'DCCCAABAAA', key: 'DCCCACACBD', score: 5, rate: 88, code: '8SHC' /* v11 owner27 clear4: (was 'TXYN') */ },
  { id: 'deepseek', name: 'DeepSeek V4 Pro', color: '#a58bff', side: 1, j: 3, answers: 'ABBCACBAAC', key: 'CCADBBABBA', score: 0, rate: 47, code: '8SHC' /* v11 owner27 clear4: (was '48M2') */ },
];
export const heroDesk = c => ({ x: deskX(c.side, c.j), z: deskZ(HERO_ROW) });
/** Every desk: { r, side, j, x, z, index, hero (cast id or null) }. */
export function allDesks() {
  const out = []; let index = 0;
  for (let r = 0; r < DESK.rows; r++) for (const side of [-1, 1]) for (let j = 0; j < DESK.perSide; j++) {
    const hero = r === HERO_ROW ? (CAST.find(c => c.side === side && c.j === j)?.id || null) : null;
    out.push({ r, side, j, x: deskX(side, j), z: deskZ(r), index: index++, hero });
  }
  return out;
}
