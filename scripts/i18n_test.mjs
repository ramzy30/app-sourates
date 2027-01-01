// Textes de l'application : mêmes clés et mêmes variables dans chaque langue, clés utilisées = clés écrites ; phonétique anglaise réversible.
import fs from 'fs'; import { english } from '../site/phon.js';
const at = p => new URL('../site/' + p, import.meta.url), read = p => fs.readFileSync(at(p), 'utf8'); let bad = 0;
const no = (...x) => { bad++; console.log('ECHEC', ...x); };
const all = Object.fromEntries(fs.readdirSync(at('i18n')).map(f => [f.slice(0, -5), JSON.parse(read('i18n/' + f))])), fr = all.fr;
const vars = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
if (Object.keys(all).length !== 8) no('8 langues attendues');
for (const [l, d] of Object.entries(all)) {
  for (const k of new Set([...Object.keys(fr), ...Object.keys(d)])) if (typeof d[k] !== 'string' || !(k in fr) || (!d[k] && k !== 'dictate') || vars(d[k]) !== vars(fr[k])) no(l, k);
}
const used = new Set([...read('index.html').matchAll(/data-t[ap]?="(\w+)"/g)].map(m => m[1])), js = read('app.js') + read('welcome.js');
for (const m of js.matchAll(/(?<![\w$])T\((.*?)[,)]/g)) for (const q of m[1].matchAll(/'(\w+)'/g)) if (q[1] in fr) used.add(q[1]); else if (!/===/.test(m[1])) no('clé inconnue', q[1]);
for (const k of used) if (!(k in fr)) no('clé inconnue', k);
for (const k of Object.keys(fr)) if (!used.has(k) && !js.includes(`'${k}'`)) no('clé inutile', k);
const back = w => w.replace(/jj|j|u|û|sh/g, x => ({ jj: 'ddj', j: 'dj', u: 'ou', 'û': 'oû', sh: 'ch' })[x]); let n = 0;
for (let s = 1; s < 115; s++) for (const v of JSON.parse(read(`data/${s}.json`)).verses) for (const w of v.ph) { n++; if (back(english(w)) !== w || /ou|ch|dj/.test(english(w))) no(s, w, english(w)); }
console.log(bad ? bad + ' ECHEC' : `TEXTES OK, ${n} mots phonétiques`); process.exit(bad ? 1 : 0);
