// Usage : node scripts/search_test.mjs ; vérifie que la première sourate trouvée est la bonne.
import { readFileSync } from 'node:fs';
import { build } from '../site/search.js';
const index = JSON.parse(readFileSync(new URL('../site/data/index.json', import.meta.url)));
const find = build(index), bad = [];
const want = { '2': 2, '٣٦': 36, 'baqara': 2, 'Baqarah': 2, 'la vache': 2, 'vache': 2, 'البقرة': 2, 'بقره': 2, 'yasin': 36, 'yassine': 36, 'ya sin': 36, 'يس': 36, 'younous': 10, 'jonas': 10,
  'mohamed': 47, 'mouhammad': 47, 'moulk': 67, 'mulk': 67, 'royauté': 67, 'royaute': 67, 'kahf': 18, 'caverne': 18, 'rahman': 55, 'ikhlas': 112, 'nas': 114, 'falaq': 113, 'fatiha': 1, 'al fatiha': 1,
  'maryam': 19, 'marie': 19, 'louqman': 31, 'imran': 3, 'waqia': 56, 'youssouf': 12, 'joseph': 12, 'asr': 103, 'elephant': 105, 'éléphant': 105, 'الإخلاص': 112, 'kawthar': 108, 'nissa': 4 };
for (const [q, n] of Object.entries(want)) { const r = find(q); if (r[0]?.i.n !== n) bad.push(`${q} : ${r.slice(0, 3).map(x => x.i.n)} au lieu de ${n}`); }
for (const i of index) for (const q of [String(i.n), i.ar, i.ph, i.alt, i.fr]) if (!find(q).some(x => x.i.n === i.n)) bad.push(`${i.n} introuvable par « ${q} »`);
for (const [q, r] of [['2:255', '2/255'], ['2 255', '2/255'], ['baqara 255', '2/255'], ['la vache verset 255', '2/255'], ['1:8', undefined], ['xbxb', undefined], ['2:', '2/null']]) {
  const x = find(q)[0], got = x && `${x.i.n}/${x.verse}`; if (got !== r) bad.push(`${q} : ${got} au lieu de ${r}`); }
if (find('').length !== 114) bad.push('liste vide');
console.log(bad.length ? bad.join('\n') : 'RECHERCHE OK'); process.exit(bad.length ? 1 : 0);
