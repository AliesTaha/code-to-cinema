// cut.js (v11 introB, the architect). INTRO B: THE SWITCH AND THE NUMBERS OF THE CUT, and nothing else (no import: story.js, shots.js, donutcut.js and the node tools load
// this file). The contract is lab/v11/introB/ARCH.md; the owner's words are in lab/v11/introB/BRIEF.md.
//
// INTRO B: the owner's spoken introduction runs ONCE, unbroken, under the opening, and their picture is met on four screens of the world as the lens travels: a rider's
// LAPTOP in the first carriage, a rider's PHONE in the second, a BILLBOARD on the wall as the lens leaves the train and looks up, the CELL's wall screen (the old tube).
//
//   INTROB_ON   true with ?k={"introB":1} in the page, or HALDEN_INTRO_B=1 in node (tools/v10.py info, the cut list). BOTH must be given the same way (the page renders
//               the frames, node says which frames are in the cut). Off: nothing of src/open2/introb/ is used and the film is live to the bit.
//               It needs the subway and the flight without the fly (do not give noDonut, fly or introClip with it).
//               THE SNAPSHOT RECIPE (to make it the default in a snapshot): change the ONE line marked `SNAPSHOT:` below to `const DEFAULT = true;`.
//   IB          the numbers. Frames are frames of 1/24 s. THREE CLOCKS:
//                 u    frames of the INSERT (page time IB.a + u / 24), 0 .. IB.N: it replaces the subway insert's numbers (donutcut.js DONUT) while the switch is on
//                 c    frames of the CELL WINDOW (page time IB.cell.a + c / 24), 0 .. IB.cell.frames: the arrival in his cell, him watching, the static, and back to
//                      cell_wide's own lens at the cell scene's frame 276 (CELL_IN.rest): then the cell scene goes on from 276 exactly as live
//                 vf   THE VOICE'S FRAMES: film frames after the instant the clip's second 0 is heard and shown (voiceFrameOfPage). The still shown on EVERY screen at
//                      a frame is stillOfVoice(vf) = round(vf * FACTOR): the integrator's lip-sync formula of the brief.
//   The opening in FILM frames (film second = frame / 24), switch on:
//        0 .. 170      the flight's frames 0 .. 169 (untouched: o2_macro, o2_register, o2_wire, o2_yard)
//      170 .. 578      the insert, u = 0 .. 408 (o2_donut): the parapet, in by the broken light, LAPTOP, the door, PHONE, out by the open light, BILLBOARD, to the flight
//      578 .. 618      the flight's frames 200 .. 239 (o2_face: from the billboard's top edge up the wall to his window, and in between the bars)
//      618 .. 814      the cell window, c = 0 .. 196 (cell_introb): TUBE; the clip's last frame is c = 182 (film 800); static to c = 196
//      814 ..          the cell scene from its frame 276 (cell_wide and on), as live. Live has that frame at film 384: INTRO B IS 430 FRAMES (17.9 s) LONGER THAN LIVE.
//   THE VOICE: clip second 0 at film frame IB.voiceFilm = 176 (7.333 s): lay assets/intro/clip_voice.wav sped 1.25 (pitch kept) from there. Speech (clip 1.5 .. 32.0 s):
//        sentence 1  clip  1.50 ..  6.07   film 204.8 .. 292.5   (u 34.8 .. 122.5)     on the LAPTOP   (window u 40 .. 128)
//        sentence 2  clip  6.68 .. 11.30   film 304.3 .. 393.0   (u 134.3 .. 223.0)    the door, then the PHONE (window u 152 .. 230: "...past month studying its capabilities and, more importantly, its safety")
//        sentence 3  clip 12.06 .. 23.62   film 407.6 .. 629.5   (u 237.6 .. 408; flight 200 .. 240; c 0 .. 11.5)   out of the window, the BILLBOARD (window u 262 .. 384:
//                    clip 13.3 .. 19.7 "from small-scale surveys ... tested whether it was"), "willing to bend or break the rules when faced with an ethical dilemma" up its face and in between his bars
//        sentence 4  clip 24.34 .. 32.01   film 643.3 .. 790.6   (c 25.3 .. 172.6)     on the TUBE     (window c 24 .. 182)
export const INTROB_ON = (() => { const DEFAULT = false;      // SNAPSHOT: `const DEFAULT = true;` makes intro B the film's opening (and nothing else need change)
  try {
    if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'), o = k ? JSON.parse(k) : {}; if (o.introB !== undefined) return !!o.introB; }
    else if (typeof process !== 'undefined' && process.env && process.env.HALDEN_INTRO_B !== undefined) return process.env.HALDEN_INTRO_B !== '0' && process.env.HALDEN_INTRO_B !== ''; } catch (e) {}
  return DEFAULT; })();

// v11 introB metro: (THE CHANGE OF HANDS, 30 Nov 20:10: no billboard. The insert is 402 frames and hands back on the flight's frame 194, as the subway insert does: N - V + (240 - J2) is
// 442 as it was, so the cell window's numbers stand. THREE screens are dwelt on in the cars: a LAPTOP (first car), a PHONE (second car, the cross seat), a second PHONE (second car, one on its
// feet at a strap); every other rider watches the same clip on its own device: src/open2/introb/riders.js)
// v11 introB metro, ROUND TWO (the owner, 30 Nov 21:10): the voice at 1.1; THE BILLBOARD after the last device (the lens holds on it for the rest of the speech, pushes in until the
// picture is the frame, clean, for 3.75 s, pulls out); NO clip on the cell's tube: the cell is live's. The insert is 738 frames.
// (21:50: the billboard carries most of it: about 5 s in the city, 5 s as the frame, 5 s of the end in the city, then blank: the devices' dwells are shorter. 744 frames.)
// ROUND THREE (the owner, 30 Nov ~23:50): a THIRD car; the second phone is a TABLET in a small unit's hands in it; the billboard a free colossus on a mast; the lock. 746 frames.
// (23:02, the owner's choreography: out of the train, the lens TURNS BACK: the billboard stands SOUTH of the rail, the city and the sky behind it; after it the lens flies on
// through where it stood, turns round and goes to the wall. 790 frames. The billboard here is the STAND-IN for the swarm `holo`.)
// (23:17 .. 23:24: out by a LEFT window; NO clean full-frame beat; after the gold ONE banked turn to the left brings the building into view. 780 frames. The devices'
// dwells are longer and further apart; the billboard stretch is 11.5 s.)
// ROUND FOUR (1 Dec): THE HOLOGRAM IS MOUNTED: the swarm `holo`'s own lens flies its 336 frames (h = u - H0: its still 770, the closed mouth, on its burst at h 222);
// the lens leaves the train at u = H0 = 484 and joins the flight at its frame 226, before his window. 872 frames. The devices' dwells are longer (the tablet 5.6 s).
// v11 introB metro, ROUND FIVE: 832 frames. The hologram's last 82 frames (h 254 .. 336: the arm goes, the through, the turn, the run at the wall) are played in 60
// (plan.js hOfU: the rate eases from 1 to 1.407 over 12 frames), and the way in from its exit pose is 34 frames: the voice ends 5.45 s before the cell (it was 7.1).
const N = 846 /* v11 holoflight3: was 832 */, V = 6, J1 = 170, J2 = 240 /* v11 holoflight3: was 226: THE BEAM RIDE CARRIES THE LENS THROUGH HIS WINDOW; the flight's last 14 frames (o2_face from outside, at another angle) are the insert's now: the film's length is the same */, CELL_FRAMES = 196;
export const IB = {
  FACTOR: 1.1,                 // the clip's speed (and the voice's, pitch kept)
  FPS: 24, STILLS: 780,         // assets/intro/f/0000.jpg .. 0779.jpg: 24 a second of the clip
  T0: 3400, FLIGHT: 240,        // story.js X.open2.a and the flight's length (index.js checks them against the film's own when the page is built)
  a: 3600, N, b: 3600 + N / 24, // the insert's own page times (3600 .. 3617: free), its length in frames
  J1, J2,                       // the flight's frame the insert leaves it on, and the one it hands back on (the subway insert alone: 170, 194)
  V,                            // the insert's frame u at which the clip's second 0 is heard and shown
  H0: 484, HN: 336, HW: 254, HJ: 52,   // v11 introB metro, round five: HW: from this h on the hologram's frames are played faster (plan.js hOfU); HJ: my own lens until this h (the way out)
              // the hologram's frame h = u - H0 (h 0: the lens leaves the train), and how long it is
  voiceFilm: J1 + V,            // the same instant in FILM frames from the opening's first: 176
  /** when each screen is THE SUBJECT (the speaker's lips can be read in it): [from, to]; laptop, phone, billboard in u; cell in c */
  W: { laptop: [44, 140], phone: [170, 258], tablet: [328, 462], holo: [484, 798] },
  /** beats of the insert, u (the camera builder may move those between the windows; the windows and N are the contract) */
  BEAT: { leave: 0, window: 20, laptop: 44, laptopEnd: 140, door: 155, phone: 170, phoneEnd: 258, door2: 313, tablet: 328, tabletEnd: 462, out: 484, wide: 528, blank: 804, dive: 804, turn: 830, holoEnd: 798, join: N },      // (wide, blank, dive, turn: the STAND-IN's only)
  /** THE BILLBOARD's lit face, O2 metres: its middle, its width and height (16:9), the plane z it stands in (the wall's outer face is z 76; the insert's last frames, u 390 .. 408,
   *  go up 3 m in front of it to the flight's frame 200, which is level with its top edge), and when it strikes on (u: the lens is in the cars then and cannot see it). Before that it is DARK: the flight's frames 0 .. 169 show an unlit frame on the wall. */
  BB: { c: [-8.0, 41.0, 47.0], w: 40.0, h: 22.5, R: 0, face: 1, yaw: 63.9 /* (degrees about +Y of its own +z, the way it looks: east and a little north, at the lens coming west along the line) */, strike: [240, 256], focalFull: 19 },      // (face 1: it looks NORTH, at the wall; -1: south, as rounds one and two had it on the wall)      // (round three: 44 x 25 m, a bowl of radius 60 m; it was 17.78 x 10, flat)
  /** THE CELL WINDOW: its own page times (3640 .. 3648.17: free); c = 0 is the flight's join (the lens between his bars), c = frames is cell_wide's lens at the cell
   *  scene's frame 276. clipEnd: the c of the clip's last still; from there static, dark by `frames`. */
  cell: { a: 3640, frames: CELL_FRAMES, b: 3640 + CELL_FRAMES / 24, clipEnd: 0 },      // (round two: not in the cut)
};
/** THE VOICE'S FRAME at page time t (a real number; negative before the voice begins), or null where intro B shows no screen (the rest of the film) */
export function voiceFrameOfPage(t) {
  if (t >= IB.a - 0.5 && t < IB.b) return (t - IB.a) * 24 - IB.V;                                                                  // the insert
  if (t >= IB.T0 - 0.5 && t < IB.T0 + IB.FLIGHT / 24 + 1e-6) { const f = (t - IB.T0) * 24; return f >= IB.J2 - 12 ? IB.N - IB.V + (f - IB.J2) : f - IB.J1 - IB.V; }      // the flight: after the insert | before it
  return null; }
/** the still (0 .. 779) every screen shows at voice frame vf */
export const stillOfVoice = vf => Math.min(IB.STILLS - 1, Math.max(0, Math.round(vf * IB.FACTOR)));
/** the clip's own second at voice frame vf, and back (for laying captions: lab/v11/intro/captions.json is in clip seconds) */
export const clipSecOfVoice = vf => vf * IB.FACTOR / 24, voiceOfClipSec = s => s * 24 / IB.FACTOR;
