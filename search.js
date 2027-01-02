// Recherche d'une sourate par numéro, arabe, phonétique ou français, et accès direct à un verset (« 2:255 », « baqara 255 »).
export const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660);
// Orthographes ramenées à une forme commune : Baqarah = baqara, Yoûnous = Yunus, Luqmân = louqman.
const plain = s => digits(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/œ/g, 'oe').replace(/['’‘`ʿʾ]/g, '');
const sound = s => plain(s).replace(/ou|oo|o/g, 'u').replace(/ee|y/g, 'i').replace(/c(?=[ei])/g, 's').replace(/q|c(?!h)/g, 'k').replace(/[^\p{L}\p{N}]+/gu, '')
  .replace(/(.)\1+/g, '$1').replace(/[eh]$/, '');
const bones = s => sound(s).replace(/[aeiuhw]/g, '');
const bare = s => s.replace(/^[\p{L}]{1,3}-(?:i-)?/u, ''); // sans l'article : Al-Baqara, Ash-Shams

export function build(index, extra) { // extra : sens des noms dans la langue de l'application
  const all = index.map(i => {
    const names = [i.ph, bare(i.ph), i.alt, bare(i.alt), i.fr, i.fr.replace(/^(les?|la|l['’])\s*/i, ''), i.ar, i.ar.replace(/^ال/, ''), ...extra ? [extra[i.n - 1], extra[i.n - 1].replace(/^(the|el|la|los|las) /i, '')] : []];
    return { i, keys: [...new Set(names.map(sound))], bones: [i.ph, bare(i.ph), i.alt, bare(i.alt), i.fr].map(bones) };
  });
  const named = text => {
    const q = sound(text);
    if (!q) return [];
    const rank = e => Math.min(...e.keys.map(k => k === q ? 0 : k.startsWith(q) ? 1 : q.length > 1 && k.includes(q) ? 2 : 9));
    const hit = all.map(e => [rank(e), e.i]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].n - b[1].n).map(x => x[1]);
    const b = bones(text); // voyelles différentes : mohamed, moulk
    if (hit.length) return hit;
    const loose = b.length < 2 ? [] : all.filter(e => e.bones.includes(b)).map(e => e.i);
    const short = text.trim().replace(/^(?:[ae][lnrstdz]|a[dst]?[hz]|ash|ach|ech)[ -]+/i, ''); // article écrit autrement : el moulk
    return loose.length || short === text.trim() ? loose : named(short);
  };
  // Rend [{ i : sourate, verse : numéro ou null }]
  return text => {
    const q = digits(text).trim();
    const pair = /^(\d+)\s*[:.,\s-]\s*(\d*)$/.exec(q) ?? /^(.*\D)\s+(\d+)$/.exec(q);
    const whole = v => ({ i: v, verse: null });
    if (!q) return index.map(whole);
    if (/^\d+$/.test(q)) return index.filter(i => String(i.n).startsWith(String(+q))).sort((a, b) => a.n - b.n).map(whole);
    if (!pair) return named(q).map(whole);
    const found = /^\d+$/.test(pair[1]) ? index.filter(i => i.n === +pair[1]) : named(pair[1].replace(/\bversets?\b|:/gi, ''));
    if (!pair[2]) return found.map(whole);
    return found.filter(i => +pair[2] >= 1 && +pair[2] <= i.v).map(i => ({ i, verse: +pair[2] }));
  };
}
