// seqcheck.mjs (files4): the file's own sequence against story.js S11 (the same sums as lab/v11/fix/files3/tools/seq.mjs), read from this piece's tree.
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => null }) };
const M = await import(new URL('../src/screen/files3.js', import.meta.url)), { S11 } = await import(new URL('../src/film/story.js', import.meta.url));
const sq = M.buildSequence().items, nF = M.CASES.length, nP = M.PLATES.length, open = S11.open, it = i => sq[i], last = sq[sq.length - 1], c41 = sq[sq.length - 2];
const want = { p1: open + it(0).f0, ex1: open + it(0).f0 + it(0).exAt, p2: open + it(1).f0, p6: open + it(5).f0, p9: open + it(8).f0, rush: open + it(nF).f0, last: open + c41.f0, tel: open + c41.f0 + c41.ex2At, sum: open + last.f0, declined: open + last.f0 + last.stampAt };
console.log(Object.keys(want).every(k => want[k] === S11[k]) ? 'S11 AGREES with the sequence' : 'S11 DIFFERS', JSON.stringify(want));
console.log('stamps (scene frames):', sq.filter(i => !i.stand && !i.noStamp && (i.kind !== 'case41' || i.stampAt > 0)).map(i => open + i.f0 + i.stampAt).join(', '), '| red frames:', sq.filter(i => i.flash).map(i => open + i.f0 + i.flashAt).join(', ') || 'none');
