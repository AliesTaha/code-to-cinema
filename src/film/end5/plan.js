// end5/plan.js (v11 end5, the architect): THE PLAN OF THE RE-MADE BRIDGE SCENE: the switch, who owns what and when, and the three HAND-OVERS between builders
//   (the pose and the speed of every figure at each: what one builder ends on is what the next begins from). Pure data. The story of it: lab/v11/end5/ARCH.md.
// Times: SCENE seconds (seconds after the first frame of the scene `fall`; frame = seconds x 24) until he steps; after it the deck (her, the two) and his fall
//   have a clock each (src/film/endplan.js CLOCKS): `d` and `s` = seconds after STEP on those clocks. Places: the shaft's own metres ("deck metres": the deck's
//   top is y 0 and it ends at z 0, the door is at z 12; HE stands at z 0.085 facing +z; SHE runs towards -z, yaw PI: her LEFT is -x: the side of the unit ovL).
import { END_CUT, STEP } from '../endplan.js';
/** ?k={"end5":0} (or globalThis.__END5 = 0 before the import, in node) = today's acting. Default: the re-made scene. */
export const END5 = (() => { try { if (globalThis.__END5 !== undefined) return !!globalThis.__END5; const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'); return !(q && JSON.parse(q).end5 === 0); } catch (e) { return true; } })();
export const c = k => END_CUT[k] / 24, F = k => END_CUT[k], PI = Math.PI;
const TAKE = c('catch') + 8 / 24;
export const PLAN = {
  step: STEP,
  // ---- RUN (builder `run`: HER from her first frame, and the two from the instant they hear her, to H1) ---------------------------------------------------------
  run: { v: 3.4, x: 0.0, dir: PI,                  // m/s down the gangway's middle, towards him
    take: TAKE,                                    // ovL's LEFT hand closes on her left upper arm (her right foot has just come down); ovR's RIGHT hand two frames later
    takeZ: 3.75,                                   // where her pelvis is at that instant
    stop: TAKE + 0.55, stopZ: 2.80,                // the three have come to a stand: 3.4 m/s taken up in 0.55 s over 0.95 m (6.2 m/s2: two braking steps of hers, one long step back and a pivot of each of theirs)
    set: { ovL: [-0.42, 3.62, 0], ovR: [0.42, 3.48, 0], by: TAKE - 0.3 } },      // where the two stand in her way [x, z, yaw] and from when (they have walked there from where they waited)
  // ---- H1 = the cut into `seeA` (HE alone is on the screen for 24 frames): run -> hold. Everybody is AT REST in this pose (speeds 0). ----------------------------
  H1: { t: c('seeA'),
    her: { hips: [0.0, 2.75], yaw: PI, lean: 16, feet: { L: [-0.11, 2.50, PI], R: [0.12, 3.05, PI + 0.1] } },                       // braced, left foot forward, leaning on their hands towards him
    ovL: { hips: [-0.52, 2.93], yaw: PI - 0.52, feet: { L: [-0.32, 2.66, PI - 0.4], R: [-0.68, 3.14, PI - 0.7] } },                   // beside and a little behind her left shoulder, turned in to her
    ovR: { hips: [0.52, 2.87], yaw: PI + 0.52, feet: { R: [0.32, 2.60, PI + 0.4], L: [0.68, 3.08, PI + 0.7] } } },
  // ---- THE HANDS ON HER (kit.makePin on HER rig; hands of the two). NOWHERE ELSE, EVER: upper arms and shoulders, from the side. No arm round her waist or chest,
  //      no hand on her trunk, hips or legs, nobody behind her, and her feet never leave the deck while she is held. ------------------------------------------------
  pins: { armL: ['LeftArm', { u: 0.5, ang: 0 }],            // ovL's LEFT hand: the outer side of her left upper arm, half way down
          shL:  ['LeftArm', { u: 0.06, ang: -70 }],         // ovL's RIGHT hand: the back of her left shoulder
          armR: ['RightArm', { u: 0.5, ang: 0 }],           // ovR's RIGHT hand
          shR:  ['RightArm', { u: 0.06, ang: -70 }] },      // ovR's LEFT hand
  // ---- HOLD (builder `hold`: HER and the two from H1 to H2) ---------------------------------------------------------------------------------------------------
  hold: { wrench: c('strike') + 2 / 24,            // her right arm tears down and back out of ovR's two hands (seen: the first frames of `strike`)
    wind: c('strike') + 5 / 24,                    // her right hand is at its furthest back, her trunk coiled to her right, her weight on her right foot
    blow: c('strike') + 12.7 / 24,                 // the heel of her right hand in ovL's visor (0.3 of a frame before a frame time: the film's shutter; see end3act.js)
    retake: c('strike') + 22 / 24,                 // ovR has her right arm again (both hands by the cut); ovL's right hand is back on her shoulder 4 frames later
    drive: [c('lift') + 2 / 24, c('lift') + 22 / 24],      // she drives for him, low: two short steps gained, the two braced and dragged; never off her feet
    sees: c('held') + 10 / 24, still: c('held') + 22 / 24, // she sees him look; she comes upright and is still (their hands do not move at all from here to `no`)
    knows: c('no') + 3 / 24, surge: c('no') + 14 / 24,     // she understands; ONE surge against the hands, with her whole weight
    // after his step, on the DECK's clock (seconds after STEP):
    D: { look: 0.95, slack: 1.15, drop: 1.25, tearR: 1.45, tearL: 1.68, away: 1.75 } },      // the two look at HIM; a grip slackens; she drops her weight; her right arm is out; her left; she is running
  // ---- H2 = deck clock d 2.42 (the first frame of `dive`): hold -> reach. She is RUNNING. --------------------------------------------------------------------
  H2: { d: 1.06 /* v11 owner10 endpin: (was 2.42) THE RELEASE: the first frame of `free` (scene 744): she lies prone, at rest, nobody touches her (lab/v11/fix/endpin/NOTE_FOR_ENDRELEASE.md) */, her: { foot: 'R', at: [0.14, 1.78, PI], hips: [0.09, 1.96], v: 3.0, yaw: PI } },      // her RIGHT foot comes down at that instant; her pelvis is 0.18 m behind it, at 3.0 m/s
  // ---- REACH (builder `reach`: HER from H2 to the end; the two stay `hold`'s) -----------------------------------------------------------------------------------
  reach: { x: 0.11, lieZ: 0.345, gap: 0.055 },     // where she lies at the lip (her pelvis: x, z) and how near the two hands come (m): as end3act.js DV has them, so that the lenses of `hands` and `below` hold
  // ---- FALL (builder `fall`: HE, from the hand-over of the first act (ACT1.her) to the end) ---------------------------------------------------------------------
  fall: { heroZ: 0.085 },
};
/** Who owns a figure at scene time tau (d: the deck's clock, seconds after STEP; give it from STEP - 0.55 on, as end3act.js does). */
export const ownerOf = (who, tau, d = null) => who === 'hero' ? 'fall' : tau < PLAN.H1.t ? 'run' : who !== 'her' ? 'hold' : d !== null && d >= PLAN.H2.d ? 'reach' : 'hold';
