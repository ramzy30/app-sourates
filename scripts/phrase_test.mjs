// Usage : node scripts/phrase_test.mjs ; phrases dictées -> sourate/versets/répétitions/récitateur.
import { readFileSync } from 'node:fs';
import { build } from '../site/search.js';
import { understand } from '../site/phrase.js';
const index = JSON.parse(readFileSync(new URL('../site/data/index.json', import.meta.url)));
const find = build(index), bad = [];
const want = {
  'Lance le verset 35 de la sourate 33 en boucle': '33/35-35/0/', 'verset 35 de la sourate 33 en boucle.': '33/35-35/0/', 'Verset trente-cinq de la sourate trente-trois en boucle': '33/35-35/0/',
  'verset 35 2 la sourate 33 en boucle': '33/35-35/0/', 'sourate 33 verset 35': '33/35-35//', 'Sourate 33, verset 35, en boucle': '33/35-35/0/',
  'Versets 1 à 5 de la sourate 67 trois fois': '67/1-5/3/', 'du verset 1 au verset 5 de la sourate 67': '67/1-5//', 'verset 1 jusqu’au verset 5 de la sourate 67': '67/1-5//', 'sourate 67 versets 1-5 10 fois': '67/1-5/10/',
  'Al-Baqara 255 avec Abdul Basit': '2/255-255//basit', 'Al Baqara verset 255 en boucle': '2/255-255/0/', 'verset deux cent cinquante-cinq de la vache': '2/255-255//', 'verset deux cent quatre-vingt-six de la sourate deux': '2/286-286//',
  'sourate Al-Moulk en boucle': '67/1-30/0/', 'Lance la sourate Al Mulk': '67/1-30//', 'mets la sourate Yacine avec Husary': '36/1-83//husary', 'lance la sourate Yassine récitée par Mishary Alafasy cinq fois': '36/1-83/5/alafasy',
  'verset 3 en boucle': '18/3-3/0/', 'premier verset de la sourate Maryam': '19/1-1//', 'les cinq premiers versets de la sourate 18': '18/1-5//', 'dernier verset de la sourate 2 en boucle': '2/286-286/0/',
  '2:255 en boucle': '2/255-255/0/', '67:1-5 trois fois': '67/1-5/3/', 'répète le verset 5 de la sourate 1': '1/5-5/0/', 'répète 3 fois le verset 5 de la sourate 1': '1/5-5/3/', 'verset 5 sourate 1 sept fois': '1/5-5/10/',
  'lance le verset 80 de la sourate 33': '33/trop', 'verset 0 de la sourate 1': '1/trop', 'sourate soixante-dix-huit en boucle': '78/1-40/0/', 'sourate quatre-vingt-dix-neuf une fois': '99/1-8/1/', 'verset soixante et onze de la sourate 33': '33/71-71//',
  'verset 1 de la sourate Al Ikhlas en boucle avec al-Husary': '112/1-1/0/husary', 'Joue la sourate la caverne': '18/1-110//', 'sourate Muhammad verset 2 en boucle': '47/2-2/0/', 'en boucle avec Abdelbasset': '18/1-110/0/basit',
  'sourate Marie en boucle s’il te plaît': '19/1-98/0/', 'verset 5 à 10 sourate 36 avec al afasy': '36/5-10//alafasy', 'lance verset 35 sourate Al Ahzab en boucle': '33/35-35/0/',
  'baqara': null, '2:255': null, 'la vache': null, '36': null, 'baqara 255': null, 'مريم': null, 'abraham': null, 'Joseph': null };
for (const [q, w] of Object.entries(want)) { const r = understand(q, index, x => find(x), 18), x = r?.[0];
  const got = r === null ? null : !x ? 'rien' : x.tooFar ? `${x.i.n}/trop` : `${x.i.n}/${x.from}-${x.to}/${x.rep ?? ''}/${x.voice ?? ''}`; if (got !== w) bad.push(`${q} : ${got} au lieu de ${w}`); }
for (const i of index) for (const q of [i.ph, i.alt, i.fr]) { const r = understand(`verset 2 de la sourate ${q} en boucle`, index, find, 1); if (!r?.some(x => x.i.n === i.n && x.from === 2 && x.rep === 0)) bad.push(`${i.n} ${q} : ${r?.map(x => x.i.n)}`); 
  if (understand(q, index, find, 1)) bad.push('nom seul pris pour une demande : ' + q); }
console.log(bad.length ? bad.join('\n') : 'PHRASES OK'); process.exit(bad.length ? 1 : 0);
