// hooks.js (v11 introB, THE INTEGRATOR'S FILE; the architect wrote it). What src/open2/donut.js calls while the switch is on (three marked lines there):
//   cast(ctx)              BEFORE the riders are built: laptop.js and phone.js change the list (who sits where, who holds what). ctx = { RIDERS, CARS, CAR, K }
//   await installCar(ctx)  AFTER the cars and the riders are built: each puts its screen on its rider's prop and builds what else it needs in the cars.
//                          ctx = { rig, K, car (the group in the first car's frame), cars (the two cars' own groups), units (every rider: { rig, look, o (its line of
//                          RIDERS), car, off, pos, yaw, sH, laptop | phone, dev, strap }), kits: { phoneKit, laptopKit }, PHONE, LAPTOP, CAR, CARS, tools }
//                          tools: donut.js's own helpers for posing a rider (pose, lookMod, HANDS, holdHand, inChar, toCar, phoneAxes, holdArm, seatPhone, talkArm,
//                          propArm, typing, flick, sway, eyes, head0): what metro2's poseUnit uses, so that a hero is posed with the same hands as everybody else
//                          -> { update(s) }   s = { u (the insert's frame), perf (the riders' clock: plan.js perfClock(u)), ts, ctx, cam, lp (the lens in the car) }
//                          update runs every sub-frame AFTER donut.js has posed everybody.
//   A rider with un.ibPose = (un, perf, lp, s) => true  is posed by that function INSTEAD of donut.js's poseUnit (it must do everything poseUnit does for its
//   rider: rig.apply, the prop in the hand, eyes, look.setScreen); return false to let donut.js pose it as it would.
import { initClip } from './clipscreen.js';
import * as LAPTOP from './laptop.js';
// v11 introB metro, round two: (phone.js is not loaded: riders.js and devices.js make every phone)
import * as RIDERS from './riders.js';
import * as DRESS from './dress.js';      // v11 introB metro, round five: (the carriages dressed)      // v11 introB metro: (every other rider, and the third screen)
export { perfClock } from './plan.js';
export function cast(ctx) { for (const [n, M] of [['laptop', LAPTOP], ['riders', RIDERS]]) try { M.cast(ctx); } catch (e) { console.error(`[introB] ${n}.cast FAILED: ${e.message}`, e.stack); } }
export async function installCar(ctx) { await initClip({ dir: ctx.K && ctx.K.dir }); const parts = [];
  for (const [n, M] of [['laptop', LAPTOP], ['riders', RIDERS], ['dress', DRESS]]) try { const p = await M.install(ctx); if (p) parts.push(p); } catch (e) { console.error(`[introB] ${n}.install FAILED: ${e.message}`, e.stack); }
  return { parts, update(s) { for (const p of parts) if (p.update) p.update(s); } }; }
