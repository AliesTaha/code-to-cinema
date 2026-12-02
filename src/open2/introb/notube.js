// notube.js (v11 introB metro, round three). THE CELL HAS NO WALL SCREEN with the switch `noTube` (which `introB` turns on). The owner, 30 Nov 23:20: "almost seems like the
// cell's tv is uneeeded. he can just be sitting, and see door open and leave. no need for tv." Not dark: ABSENT: the housing, its bolts, fittings, lead, label and the tube are
// taken out of the picture and the tube's light and haze are held at nothing. How the cell LOOKS otherwise is builder jawcell4's (src/film/cellscene.js, src/world/cell.js):
// this file changes neither; it only hides what src/props/wallscreen.js built and wraps the place's grade. The cut of the cell in this mode is src/film/story.js's marked line.
//   NOTUBE                              true with ?k={"noTube":1} / HALDEN_NO_TUBE=1, or whenever intro B is on
//   installNoTube(cell, P)              cell = cellP.cell (src/world/cell.js), P = places.cell
import { INTROB_ON } from './cut.js';
export const NOTUBE = (() => { try {
  if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'), o = k ? JSON.parse(k) : {}; if (o.noTube !== undefined) return !!o.noTube; }
  else if (typeof process !== 'undefined' && process.env && process.env.HALDEN_NO_TUBE) return true; } catch (e) {} return INTROB_ON; })();
export function installNoTube(cell, P) { let n = 0;
  cell.group.traverse(o => { const g = o.geometry && o.geometry.parameters; if (/^wallscreen-/.test(o.name || '') || (g && g.width === 0.24 && g.height === 0.045)) { o.visible = false; n++; } });
  const crt = cell.crt; for (const k of ['group', 'root', 'object', 'mesh']) if (crt && crt[k] && crt[k].isObject3D) { crt[k].visible = false; n++; }
  if (crt && crt.light) crt.light.visible = false;
  if (P && P.grade) { const g0 = P.grade; P.grade = (lookP, base, t, shot) => { g0(lookP, base, t, shot); cell.params.crt = 0; cell.params.crtHaze = 0; if (crt && crt.light) crt.light.intensity = 0; }; }
  console.log(`[introB] noTube: ${n} parts of the cell's wall screen hidden`); return n; }
