// extract_briefs.mjs: write each builder's brief (and, for v10, its critic's findings) into its own folder, from the workflow scripts that were interrupted on 29 Nov at 16:40.
//   node tools/workflows/extract_briefs.mjs <dir of the persisted workflow scripts>
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2], root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const load = (file, cut) => { let s = fs.readFileSync(path.join(dir, file), 'utf8'); const i = s.indexOf(cut); if (i < 0) throw new Error('no cut in ' + file); s = s.slice(0, i).replace('export const meta', 'const meta'); return new Function(s + '\nreturn { COMMON, PIECES };')(); };
// v11 (two scripts): PIECES is an object key -> brief
for (const f of ['halden-v11-builders-a-wf_0ffe6d04-3b1.js', 'halden-v11-builders-b-wf_2442c4c4-adf.js']) { const { COMMON, PIECES } = load(f, 'const BUILD = k =>');
  for (const k in PIECES) { const d = path.join(root, 'lab/v11', k); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'BRIEF.md'), `# Brief for the piece "${k}" (as given to its first builder, 29 Nov 15:48)\n\n${COMMON.trim()}\n\n---\n\n${PIECES[k].trim()}\n`); console.log('wrote lab/v11/' + k + '/BRIEF.md', PIECES[k].length); } }
// v10: PIECES is an array of { key, brief }
{ const { COMMON, PIECES } = load('halden-v10-builders-wf_4b49b639-7da.js', 'const results = await pipeline(');
  const crit = JSON.parse(fs.readFileSync(path.join(root, 'lab/v10/critics_from_journal.json'), 'utf8'));
  for (const p of PIECES) { const d = path.join(root, 'lab/v10', p.key); fs.writeFileSync(path.join(d, 'BRIEF.md'), `# Brief for the piece "${p.key}" (as given to its first builder, 29 Nov 13:51)\n\n${COMMON.trim()}\n\n---\n\n${p.brief.trim()}\n`);
    const c = crit[p.key]; if (c) { fs.writeFileSync(path.join(d, 'CRITIQUE.md'), `# The critic's verdict and findings on "${p.key}" (29 Nov, about 16:05; severity 3 = must be fixed before it can be in the film, 2 = should, 1 = polish)\n\n## Verdict\n\n${c.verdict}\n\n## Findings\n\n` + c.findings.map(x => `### [${x.id}] severity ${x.severity}\n\n**What:** ${x.what}\n\n**Evidence:** ${x.evidence}\n\n**Fix proposed:** ${x.fix}\n`).join('\n')); console.log('wrote lab/v10/' + p.key + '/CRITIQUE.md', c.findings.length, 'findings'); }
    console.log('wrote lab/v10/' + p.key + '/BRIEF.md'); } }
