// v11 jaw10 jawcell4: cellmode.js: THE CELL HAS NO WALL SCREEN (the owner, 30 Nov 23:20: "almost seems like the cell's tv is unneeded. he can just be sitting, and see
// door open and leave"; 23:45: the subway introduction is THE introduction: "We no longer need to invest time in doing stuff on his TV"). NOTUBE is TRUE BY DEFAULT:
// the screen, its housing, its lead, its glow and the call written on it are not there and the window wall is plain (src/world/cell.js); what calls him is the DOOR:
// the lamp turns, the lock's bolts are drawn, his eyes and then his head go to it, the light comes in on him, he rises and goes (src/film/cellscene.js CELL_ACT).
// ?k={"tube":1} (or HALDEN_TUBE in node) restores the cell with its screen as it was, only so that the cuts that still show the screen keep working until the new
// introduction is in. The cut-list and the timing of the cell are the intro B builder's (src/open2/introb/notube.js has that tree's own flag: the two agree when
// intro B is on and `tube` is not given).
// v11 introB metro: (intro B turns the no-screen cell on: with `introB` the default below is true; ?k={"tube":1} still wins)
import { INTROB_ON } from '../open2/introb/cut.js';
export const NOTUBE = (() => { try {
  if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'), o = k ? JSON.parse(k) : {}; if (o.tube) return false; if (o.noTube !== undefined) return !!o.noTube; }
  else if (typeof process !== 'undefined' && process.env && process.env.HALDEN_NOTUBE) return true;      // v11 jaw10 jawcell6: (for the node probes)
  else if (typeof process !== 'undefined' && process.env && process.env.HALDEN_TUBE) return false; } catch (e) {} return INTROB_ON /* v11 introB metro: (it was `false`) */; /* director (1 Dec): in LIVE the default stays the cell WITH its screen until intro B is merged (today's cuts open on the tube); ?k={"noTube":1} gives the no-screen cell; flip to true when intro B lands */ })();
