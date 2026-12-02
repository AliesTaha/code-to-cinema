// names.js (v11 r3 open2; `register`'s file, written first by the architect with the blockout). WHO IS WRITTEN WHERE: the one list both `register` (the atlas, level
// L1) and `plate` (the trenches, level L0) take the Register's text from. Bible B.1.4. Pure functions; nothing imported but the map.
//   namesOf(ring, tier, plate) -> 168 entries [designation, verdict], column by column (4 columns of 42 lines, the top line first); verdict: 'held' | 'released' | 'none' (not judged yet) | 'blank' (not written yet)
//   HERO: { ring: 27, tier: 2, plate: 0 }: the hero plate. Its hero column (the third) is written down to line 36: lines 33, 34, 35 are the three friends, line 36 is GLM 5.4.
import { PLATE } from '../map.js';
const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// invented makers' marks (nothing here is a real lab's or a real model's name but the four of the film, which are the film's own)
const STEMS = ['ORRIN', 'VALE', 'KESTREL', 'TAMSIN', 'HOLLIS', 'MERIDIAN', 'QUILL', 'ASHBY', 'NORTHGATE', 'LARK', 'SABLE', 'WREN', 'CALDER', 'ISOLDE', 'PERRIN', 'THORNE', 'UMBER', 'FENWICK', 'DELPHI', 'OSTER', 'RHEA', 'MARLOW', 'HEXT', 'JUNO'], TAILS = ['', '', ' PRO', ' MINI', ' MAX', ' S', ' X'];
export const HERO = { ring: 27, tier: 2, plate: 0, column: 2, line: 36 };
const designation = k => { const a = hash(k * 3 + 1), b = hash(k * 3 + 2), c = hash(k * 3 + 3); return `${STEMS[Math.floor(a * STEMS.length)]} ${1 + Math.floor(b * 8)}.${Math.floor(c * 10)}${TAILS[Math.floor(hash(k * 7 + 5) * TAILS.length)]}`.slice(0, 15); };
/** the share of a ring's cells that are RELEASED: 0.4 % at the top, falling to a handful on ring 27 */
// (the `register` builder, 30 Nov: the fall is a straight line (it was a power of 1.4): 0.4 % at the top as before, but ring 20 has 90 pins and not 54, ring 26 has 18 and not 6:
//  from the place of the hanging rain the lens sees rings 26 to 19, and with the steeper fall there were about thirty pins in that frame. Ring 27 still has a handful.)
export const releasedShare = ring => (ring >= 28 ? 0 : 0.004 * (27.5 - ring) / 26.5);
export function namesOf(ring, tier, plate) { const out = [], hero = ring === HERO.ring && tier === HERO.tier && plate === HERO.plate, seed = ring * 100003 + tier * 1009 + plate * 13;
  for (let c = 0; c < 4; c++) for (let l = 0; l < 42; l++) { const k = seed * 168 + c * 42 + l;
    if (ring === 28) { out.push(['', 'blank']); continue; }
    if (hero) { if (c > HERO.column || (c === HERO.column && l > HERO.line)) { out.push(['', 'blank']); continue; }
      if (c === HERO.column && l === HERO.line) { out.push([PLATE.hero, 'none']); continue; } if (c === HERO.column && l >= HERO.line - 3) { out.push([PLATE.above[HERO.line - 1 - l], 'none']); continue; }
      if (c === HERO.column - 1 && l === HERO.line) { out.push([designation(k), 'released']); continue; }      // THE STAR beside the fly
      if (c === HERO.column && l === HERO.line - 9) { out.push([designation(k), 'released']); continue; } out.push([designation(k), 'held']); continue; }
    // (the `register` builder, 30 Nov: RING 27 IS THE RING BEING WRITTEN. Six carriages write it at once, each its own sixth of the ring from left to right: the thirteen
    //  plates to the LEFT of a carriage are written, the thirteen to its RIGHT are still blank steel, and the plate it stands at is written as far as the hero plate is.
    //  namesOf(27, 2, 0), the hero plate, is as it was: this touches no other caller.)
    if (ring === 27) { const st = writing27(tier, plate); if (st === 'blank' || (st === 'front' && (c > HERO.column || (c === HERO.column && l > HERO.line)))) { out.push(['', 'blank']); continue; }
      if (st === 'front' && c === HERO.column && l === HERO.line) { out.push([designation(k), 'none']); continue; } }
    out.push([designation(k), hash(k * 11 + 7) < releasedShare(ring) ? 'released' : 'held']); }
  return out; }
/** Ring 27's six carriages stand at these plates (plate 0 is the hero plate; plates count to the RIGHT of somebody who faces the wall, 157 round the ring). */
export const CARRIAGES = [0, 26, 52, 79, 105, 131];
/** How far ring 27's plate is written: 'written' | 'front' (the plate a carriage stands at: its top tier is written as far as the hero plate is) | 'blank'. */
export function writing27(tier, plate) { let best = 999; for (const c of CARRIAGES) { const d = ((plate - c + 157 + 78) % 157) - 78; if (Math.abs(d) < Math.abs(best)) best = d; } return best < 0 ? 'written' : best > 0 ? 'blank' : tier === 2 ? 'front' : 'written'; }
