// Comprend une phrase dictée au clavier : « verset 35 de la sourate 33 en boucle », « Al-Moulk versets 1 à 5 trois fois avec Husary ».
const ONES = { zero: 0, un: 1, une: 1, premier: 1, premiere: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13,
  quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90, cent: 100, cents: 100 };
const NUM = Object.keys(ONES).sort((a, b) => b.length - a.length).join('|');
const RUN = new RegExp(`(?<!')\\b(?:${NUM})\\b(?:(?:[ -]|[ -]et[ -])(?:${NUM})\\b)*`, 'g');
function value(words) { // « deux cent quatre-vingt-dix » = 290
  let sum = 0, part = 0;
  for (const w of words.split(/[ -]+/)) {
    if (w === 'et') continue;
    const n = ONES[w];
    if (n === 100) { sum += (part || 1) * 100; part = 0; }
    else if (n === 20 && part === 4) part = 80;
    else part += n;
  }
  return sum + part;
}
const clean = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’`]/g, "'").replace(/[«»"!?;]|[.,](?!\d)/g, ' ').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
const VOICES = [['basit', /\b(?:cheikh )?abd\w*(?:[ -](?:al|el|ul|oul))?(?:[ -]?(?:samad|bas+[aei]t\w*))?\b|\bbas+[ei]t\b/],
  ['husary', /\b(?:cheikh )?(?:mahmoud )?(?:khalil )?(?:al|el)?[ -]?h(?:o?u)s+a+r[iy]\w*/],
  ['alafasy', /\b(?:cheikh )?(?:mi(?:s|sh|ch)+a\w+ )?(?:rashid |rachid )?(?:al|el)?[ -]?af+as+[iy]\w*|\bmi(?:sh|ch)a+r[iy]\w*/]];
const TIMES = [1, 3, 5, 10]; // seules répétitions proposées par l'app
const FILL = /^(?:(?:et|de|du|des|d'|dans|sur|la|le|les|l'|a|au|en|avec|par|moi|je|veux|voudrais|ecouter|ecoute|lance|lancer|lis|lire|mets|mettre|met|joue|jouer|ouvre|ouvrir|va|aller|repete|repeter|recite|reciter|apprendre|s'il te plait|stp|sourates?|surate|coran|numero|toute?|entiere?|partir)(?:\s+|$)|[-:,]\s*)/;

// Rend null si ce n'est pas une demande, sinon [{ i, from, to, rep, voice }] ou [{ i, tooFar }]. now : sourate ouverte.
export function understand(text, index, find, now) {
  let t = ' ' + clean(text).replace(new RegExp(`\\b(${NUM})(?= fois)`), w => '| ' + value(w)).replace(RUN, value).replace('|', '') + ' ', asked = false, rep = null, voice = null, from = null, to = null, last = false;
  const take = (re, f) => { const m = re.exec(t); if (!m) return; t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); f(m); return true; };
  t = t.replace(/ 2 (?=la sour?ate?)/, ' de ').replace(/\bsourat\b|\bsurates?\b|\bsourates\b/g, 'sourate'); // « de » parfois écrit « 2 »
  for (const [k, re] of VOICES) if (take(re, () => { voice = k; })) {
    asked = true; t = t.replace(/\b(?:recitee?s?(?: par)?|avec|par)(?=\s*$|\s{2,})/, ' ').replace(/\s+/g, ' '); break;
  }
  const n = x => TIMES.find(y => y >= x) ?? 10;
  if (take(/(\d+) ?(?:fois|x\b|×)/, m => { rep = n(+m[1]); })) asked = true;
  if (take(/\b(?:en )?boucles?\b|\ba l'infini\b|\bsans (?:fin|arret)\b|\bnon[ -]stop\b/, () => { rep ??= 0; })) asked = true;
  if (/\brepet\w*/.test(t)) { asked = true; rep ??= 0; t = t.replace(/\brepet\w*/, ' '); }
  if (/\b(?:lance|lis|lire|mets|met|joue|ecoute|ecouter|recite)\b/.test(t)) asked = true;
  let sura = null;
  take(/\bsourate(?: numero)? (\d+)\b(?! ?:)/, m => { sura = +m[1]; });
  const V = '\\b(?:versets?|versees?|verse|verser|vers)(?: numero)? ', TO = ' ?(?:a|au|jusqu\'?a?u?|et|-)(?: (?:au|le))?(?: versets?)? ?';
  const verse = take(new RegExp(V + '(\\d+)' + TO + '(\\d+)\\b'), m => { from = +m[1]; to = +m[2]; })
    || take(/\b(\d+) premiers versets?\b/, m => { from = 1; to = +m[1]; })
    || take(new RegExp(V + '(\\d+)\\b'), m => { from = to = +m[1]; })
    || take(/\b1 versets?\b/, () => { from = to = 1; }) // premier verset
    || take(/\bderniers? versets?\b/, () => { last = true; });
  if (verse) asked = true;
  if (!asked) return null;
  if (sura === null) take(/(\d+) ?: ?(\d+)(?: ?(?:-|a) ?(\d+))?/, m => { sura = +m[1]; from = +m[2]; to = +(m[3] ?? m[2]); });
  if (from === null && !last) { // « Al-Baqara 255 en boucle »
    if (sura !== null || /\p{L}{3}.* \d+ *$/u.test(t)) take(/ (\d+)(?: ?(?:-|a) ?(\d+))? *$/, m => { from = +m[1]; to = +(m[2] ?? m[1]); });
  }
  let name = t.trim(), was;
  do { was = name; name = name.replace(FILL, '').trim(); } while (name !== was);
  name = name.replace(/(?:\s+(?:de|du|la|le|les|a|au|en|et|avec|par|sourate|moi|s'il te plait|stp))+$/, '').trim();
  let found;
  if (sura !== null) found = index.filter(i => i.n === sura);
  else if (/^\d+$/.test(name)) found = index.filter(i => i.n === +name);
  else if (name) found = find(name).map(x => x.i).slice(0, 3);
  else found = from !== null || last || rep !== null || voice ? index.filter(i => i.n === now) : [];
  if (from !== null && to < from) [from, to] = [to, from];
  return found.map(i => {
    const a = last ? i.v : from, b = last ? i.v : to;
    if (a !== null && (a < 1 || b > i.v)) return { i, tooFar: true };
    return { i, from: a ?? 1, to: b ?? i.v, rep, voice };
  });
}
