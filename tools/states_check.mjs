// states_check.mjs (screens13): THE CHECK FOR SHORT SCREEN STATES, as one command:      node tools/states_check.mjs [--min 6] [--all] [--edl edl.json]
// For every shot of the cut whose name has "insert" in it, it builds the protagonist's glass as src/film/film.js does (the Gui with the session's script, the incident file
// as its viewer) and prints what is on it as runs of frames, on two tracks: what STANDS (the window, a dialog or a pressed button; in the file: kind / page / exhibit /
// sentence / stamp / lines / writing) and what is LIT (a folder or file selected, or the one the pointer has come to rest on before it clicks). Every run under --min frames
// is marked SHORT; a shot that ENDS on one is marked. Exit code 1 if any shot ends on a short state, 0 otherwise. It reads THIS tree's src (it sits in <tree>/tools) and the
// cut list given (--edl; default: this tree's edl.json if it has one, else the project's: the file tools/v10.py info writes). No browser: the screens' state needs no canvas.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), tree = path.resolve(here, '..'), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const MIN = +arg('min', 6), ALL = !!arg('all', false);
const stubCtx = new Proxy(function () {}, { get: (t, k) => (k === 'canvas' ? { width: 0, height: 0 } : k === 'measureText' ? () => ({ width: 0 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : typeof k === 'symbol' ? undefined : stubCtx), set: () => true, apply: () => stubCtx });
const mkCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => stubCtx, addEventListener() {}, toDataURL: () => '' });
globalThis.document = globalThis.document || { createElement: () => mkCanvas(), fonts: { add() {}, load: async () => [], ready: Promise.resolve() }, addEventListener() {}, body: { append() {} } };
globalThis.OffscreenCanvas = globalThis.OffscreenCanvas || class { constructor() { Object.assign(this, mkCanvas()); } };
globalThis.FontFace = globalThis.FontFace || class { constructor() {} async load() { return this; } };
globalThis.Image = globalThis.Image || class { set src(v) { queueMicrotask(() => this.onload && this.onload()); } };
globalThis.fetch = globalThis.fetch && !process.env.STATES_REAL_FETCH ? (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0), json: async () => ({}), text: async () => '' })) : globalThis.fetch;
{ const { registerHooks } = await import('node:module');      // (the page's root-absolute imports, '/src/...' and '/assets/...', are this tree's)
  registerHooks({ resolve(spec, ctx, next) { return /^\/(src|assets|node_modules)\//.test(spec) ? next(pathToFileURL(path.join(tree, spec)).href, ctx) : next(spec, ctx); } }); }
const imp = p => import(pathToFileURL(path.join(tree, p)).href);
const story = await imp('src/film/story.js'), G = await imp('src/screen/gui.js'), F2M = await imp('src/film/files3.js'), FS = await imp('src/screen/files3.js'), LY = await imp('src/world/layout.js');
const edlPath = arg('edl', fs.existsSync(path.join(tree, 'edl.json')) ? path.join(tree, 'edl.json') : path.resolve(tree, '../../../../../edl.json')), edl = JSON.parse(fs.readFileSync(edlPath, 'utf8'));
{ const w0 = console.warn, l0 = console.log, quiet = f => (...a) => (String(a[0]).includes('photographs not found') ? undefined : f(...a)); console.warn = quiet(w0); console.log = quiet(l0); }
const c = LY.CAST.find(x => x.id === 'glm54'), files = FS.createFiles({}); await Promise.race([files.ready, new Promise(r => setTimeout(r, 3000))]);
const term = new G.Gui({ name: c.name, code: c.code, seed: 11 + c.j, viewer: 'full', marks: [...c.answers].map((a, i) => a === c.key[i]), score: c.score }); await Promise.race([term.ready, new Promise(r => setTimeout(r, 3000))]); term.setPages([files.viewerLive({})]);
{ const S = G.sessionScript({ answers: c.answers, code: c.code, pages: 0 }), ev = []; const b11 = S.blocks.s11; S.blocks.s11 = t0 => b11(t0 - (F2M.SCREEN.lead || 0), F2M.SCREEN); for (const k of ['s6', 's7', 's9', 's10', 's11', 's12']) { const x = Object.values(story.X).find(z => z.gui === k); if (x) ev.push(...S.blocks[k](x.a)); } term.setScript(ev); }
const keyAt = t => { const tt = story.termTime('glm54', t), V = term._visual(tt), s = V.s, st = term.stateAt(tt); let k = [s.win ? s.win.id : 'desk', V.pressed ? 'pressed' : s.dialog ? s.dialog.id : ''].join('/');
  const u = term._under(s, V.ptr); let lit = s.sel || (V.rest && u && (u.startsWith('icon.') || u.startsWith('file.')) && !(s.win && u === 'icon.' + s.win.id) ? u : '');
  if (st.viewer && st.viewT !== null && st.viewT !== undefined && st.viewT >= 0) { const f = files.stateAt(st.viewT); lit = ''; k = ['file', f.kind, f.index, f.ex || 0, f.stmt ? 'stmt' : '', f.stamped ? 'stamped' : '', f.kind === 'last' || f.kind === 'case41' ? 'l' + f.lines : '', f.reveal < 1 ? 'writing' : ''].join('/'); } return [k, lit]; };
let n = 0, ends = 0; const out = [`states check: tree ${path.relative(process.cwd(), tree) || '.'}, cut ${path.relative(process.cwd(), edlPath)} (${edl.duration.toFixed(3)} s, ${edl.frames} frames), short = under ${MIN} frames`];
for (const sh of edl.film_shots) { if (!String(sh[0]).includes('insert')) continue; const a = Math.round(sh[4] * 24), b = Math.round(sh[5] * 24) - 1, cut0 = Math.round(sh[1] * 24), runs = [], lits = [];
  for (let f = a; f <= b; f++) { const [k, lit] = keyAt((f + 0.5) / 24); if (runs.length && runs[runs.length - 1].k === k) runs[runs.length - 1].b = f; else runs.push({ k, a: f, b: f }); if (lit) { const L = lits[lits.length - 1]; if (L && L.k === 'LIT ' + lit && L.b === f - 1) L.b = f; else lits.push({ k: 'LIT ' + lit, a: f, b: f }); } }
  out.push(`${sh[0]}  page ${a}-${b}  cut ${cut0}-${cut0 + b - a}  ${runs.length} states, ${lits.length} lit`);
  const say = (r, last, first) => { const len = r.b - r.a + 1; if (len < MIN) { n++; if (last) ends++; } if (ALL || len < MIN) out.push(`   ${len < MIN ? 'SHORT' : '     '} ${String(len).padStart(3)} fr  page ${r.a}-${r.b}  cut ${cut0 + r.a - a}-${cut0 + r.b - a}  ${r.k}${len < MIN && last ? '   <-- THE SHOT ENDS ON IT' : ''}${len < MIN && first ? '   (the shot begins on it)' : ''}`); };
  runs.forEach((r, i) => say(r, i === runs.length - 1, i === 0)); lits.forEach(r => say(r, r.b === b, r.a === a)); }
out.push(`${n} state(s) under ${MIN} frames; ${ends} of them end a shot`); console.log(out.join('\n')); process.exit(ends ? 1 : 0);
