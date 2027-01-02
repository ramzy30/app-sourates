"""Importe textes et horodatages des 114 sourates depuis les sources du plan. Usage : python3 -I scripts/import.py CACHE
Aucun texte n'est écrit ici : seulement du découpage en mots et des conversions d'orthographe."""
import functools, difflib, io, json, os, re, subprocess, sys, tarfile, zipfile
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phonetics import compare, plain

CACHE = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'site', 'data')
ALIGN = 'https://github.com/cpfair/quran-align/releases/download/release-2016-11-24/quran-align-data-2016-11-24.zip'
TANZIL = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true&marks=true&sajdah=true&rub=true&tatweel=true'
RECITERS = {'alafasy': 'Alafasy_128kbps', 'basit': 'Abdul_Basit_Murattal_64kbps', 'husary': 'Husary_64kbps'}
LETTER = re.compile('[\u0621-\u064a\u0671]')


def get(name, url):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(['curl', '-sfL', '--retry', '3', '-m', '90', '-o', path, url], check=True)
    return open(path, 'rb').read()


def lines(raw):
    rows = (l.split('|', 2) for l in raw.decode('utf-8-sig').splitlines())
    return {(int(r[0]), int(r[1])): r[2] for r in rows if len(r) == 3 and r[0].isdigit()}


# ---------- arabe ----------
def arabic_words(text):
    """Un signe isolé (pause, hizb, sajda) reste collé au mot voisin, avec son espace d'origine."""
    out, lead = [], ''
    for t in text.split(' '):
        if LETTER.search(t):
            out.append(lead + t); lead = ''
        elif out:
            out[-1] += ' ' + t
        else:
            lead = t + ' '
    return out


# ---------- phonétique ----------
def latin_tokens(s):
    """Texte balisé Tanzil -> mots, chaque lettre portant (lettre, muette, soulignée)."""
    words, bold, under = [[]], 0, 0
    for tag, ch in re.findall(r'<(/?\w+)>|([^<])', s):
        t = tag.lower()
        if t in ('b', '/b'): bold = t == 'b'
        elif t in ('u', '/u'): under = t == 'u'
        elif ch.isspace():
            if words[-1]: words.append([])
        elif ch: words[-1].append((ch, bold, under))
    return [w for w in words if w]


def french(token):
    s = ''.join(c.lower().replace('a', 'â') + '\3' if u else c for c, b, u in token if not b)
    s = s.replace('t\3h\3', '\1').replace('\3', '').replace('AA', '’').lower()
    for a, b in (('oo', '\2'), ('ee', 'î'), ('sh', 'ch'), ('jj', 'dd\4'), ('j', 'd\4'), ('\4', 'j'), ('u', 'ou'), ('\2', 'oû'), ('\1', 'dh')):
        s = s.replace(a, b)
    return s


MAP = dict(zip('بتثجحخدذرزسشصضطظعغفقكلمنهوية', 'b t th j h kh d th r z s sh s d t th c gh f q k l m n h w y t'.split()))
def skeleton_ar(s):
    out = ''
    for c in s:
        if c in MAP: out += MAP[c]
        elif c == '\u0651' and out: out += out[-1]
    return re.sub('[wy]', '', out)
def skeleton_la(tokens):
    return re.sub('[aeiouwy]', '', ''.join(c for t in tokens for c, *_ in t).replace('AA', 'c').lower())
def likeness(a, l):
    a, l = skeleton_ar(a), skeleton_la(l)
    return difflib.SequenceMatcher(None, a, l, False).ratio() if a or l else 1


def pair(ar, la):
    """Associe mots arabes et phonétiques. Rend des groupes (nb arabe, nb latin) : (1,1), (1,2) « ya ayyouha », (2,1) « ba’dama »."""
    @functools.lru_cache(None)
    def best(i, j):
        if i == len(ar) and j == len(la): return 0, ()
        top = (-1e9, ())
        for p, q in ((1, 1), (1, 2), (1, 3), (2, 1)):
            if i + p <= len(ar) and j + q <= len(la):
                v, rest = best(i + p, j + q)
                v += likeness(''.join(ar[i:i + p]), la[j:j + q]) * p - 0.3 * (p + q - 2)
                if v > top[0]: top = (v, ((p, q),) + rest)
        return top
    if len(ar) == len(la): return ((1, 1),) * len(ar)
    return best(0, 0)[1]


# ---------- horodatages ----------
def clean_times(seg, units, words, key, reciter, report):
    """seg : [début, fin, ms, ms] en mots de quran-align -> [a, b, ms, ms] en mots affichés."""
    seg = [list(x[:4]) for x in seg]
    # 1. Lettres isolées suivies d'un signe : quran-align compte parfois ce signe comme un mot, sans le dater.
    if ' ' in words[0] and len(seg) > 1 and seg[0][:2] == [0, 1] and seg[1][0] == 2 and max(x[1] for x in seg) > len(words):
        seg = [seg[0]] + [[a - 1, b - 1, t, u] for a, b, t, u in seg[1:]]
        report('signe compté comme un mot (corrigé)', key, reciter)
    # 2. Passage aux mots affichés. « ba'da ma » : un seul mot chez quran-align, une seule unité affichée.
    owner, joined = [], key in BADAMA
    for u, n in enumerate(units):
        owner += [u] * (1 if joined and n == 2 else n)
    if max(x[1] for x in seg) > len(owner): sys.exit(f'{key} {reciter} : indice hors verset')
    seg = [[owner[a], owner[b - 1] + 1, t, u] for a, b, t, u in seg]
    # 3. Mots sans durée exploitable, ou absents : réunis au voisin.
    out, wait = [], None
    for a, b, t, u in seg:
        if wait: a, t, wait = wait[0], max(min(wait[1], t), out[-1][3] if out else 0), None
        if u - t < 60:
            report('mot sans durée, réuni au voisin', key, reciter); wait = (a, min(t, u) if not out else max(out[-1][3], min(t, u))); hold = (b, max(t, u)); continue
        if out and a < out[-1][1]: out[-1][1] = max(b, out[-1][1]); out[-1][3] = u; continue
        start = out[-1][1] if out else 0
        if a > start:
            report('mot non daté, réuni au voisin' if a - start < 3 else 'passage non daté', key, reciter)
            if out: out[-1][1] = a
            else: a = 0
        out.append([a, b, t, u])
    if wait: out[-1][1] = hold[0]; out[-1][3] = max(out[-1][3], hold[1])
    if out[-1][1] < len(units):
        report('mot non daté, réuni au voisin' if len(units) - out[-1][1] < 3 else 'passage non daté', key, reciter); out[-1][1] = len(units)
    return out


ar = lines(get('uthmani.txt', TANZIL))
ph = lines(get('translit.txt', 'https://tanzil.net/trans/en.transliteration'))
meta = {int(s.get('index')): s for s in ET.fromstring(get('meta.xml', 'https://tanzil.net/res/text/metadata/quran-data.xml')).iter('sura')}
# Noms français des sourates : npm quran-cloud (CC BY-SA 4.0), identiques à ceux de Quran.com au 31/12/2026.
with tarfile.open(fileobj=io.BytesIO(get('names.tgz', 'https://registry.npmjs.org/quran-cloud/-/quran-cloud-1.0.0.tgz'))) as tf:
    names = {c['id']: c for c in json.load(tf.extractfile('package/dist/chapters/fr/index.json'))}
zf = zipfile.ZipFile(io.BytesIO(get('align.zip', ALIGN)))
times = {}
for key, folder in RECITERS.items():
    name = next(n for n in zf.namelist() if n.endswith(folder + '.json'))
    times[key] = {(a['surah'], a['ayah']): a['segments'] for a in json.loads(zf.read(name))}
rep_path = os.path.join(HERE, 'repeats.json')
# Fichier audio recoupé depuis la création des horodatages (12,69 s retirées au début) : recalé, boucle de mots désactivée.
RECUT = {('alafasy', 37, 152): 12690}
REPEATS = json.load(open(rep_path)) if os.path.exists(rep_path) else {}
split_path = os.path.join(HERE, 'splits.json')
SPLITS = json.load(open(split_path)) if os.path.exists(split_path) else {'parts': {}, 'twice': {}}
BADAMA = {(2, 181), (8, 6), (13, 37)}

fix_path = os.path.join(HERE, 'phonetic_fixes.json')
FIXES = set(json.load(open(fix_path))) if os.path.exists(fix_path) else set()
ph_raw = {}
log = {}
def report(kind, key, who): log.setdefault((kind, who), set()).add(key)

index = []
for s in range(1, 115):
    fr = {int(v['aya']): v for v in json.loads(get(f'fr{s}.json', f'https://quranenc.com/api/v1/translation/sura/french_rashid/{s}'))['result']}
    verses, basmala = [], None
    for n in range(1, int(meta[s].get('ayas')) + 1):
        k, text = (s, n), ar[s, n]
        if n == 1 and s not in (1, 9):
            cut = text.split(' ')
            basmala, text = ' '.join(cut[:4]), ' '.join(cut[4:])
        words, latin = arabic_words(text), latin_tokens(ph[k])
        groups = pair(words, latin)
        if not groups: sys.exit(f'{k} : phonétique impossible à associer')
        if k in BADAMA: # l'unité « ba'da ma » doit être la même pour les horodatages
            i = next(i for i, (x, y) in enumerate(zip(words, words[1:])) if x.startswith('بَعْدَ') and y.startswith('مَا'))
            if (2, 1) not in groups: groups = groups[:i] + ((2, 2),) + groups[i + 2:]
        a = l = 0
        v = {'ar': [], 'ph': []}
        for p, q in groups:
            v['ar'].append(' '.join(words[a:a + p])); v['ph'].append(' '.join(french(t) for t in latin[l:l + q]))
            if (p, q) != (1, 1): report(f'{p} mot(s) arabe(s) pour {q} phonétique(s)', k, 'texte')
            if likeness(''.join(words[a:a + p]), latin[l:l + q]) < 0.6: report('phonétique éloignée de l’arabe', k, 'texte')
            a += p; l += q
        ph_raw[f'{s}:{n}'] = v['ph'][:]
        for w, a in enumerate(v['ar']):  # contrôle contre l'arabe (scripts/check_phonetics.py)
            sure, good, *_ = compare(a, v['ph'][w], w == len(v['ar']) - 1)
            if sure is None: sure = good if f'{s}:{n}:{w}' in FIXES else plain(v['ph'][w])
            v['ph'][w] = sure
        v['fr'] = fr[n]['translation']
        if (fr[n].get('footnotes') or '').strip(): v['no'] = fr[n]['footnotes']
        v['t'] = {}
        for r in RECITERS:
            shift = RECUT.get((r, *k), 0)
            v['t'][r] = clean_times([[a, b, t - shift, u - shift] for a, b, t, u, *_ in times[r][k]], [p for p, _ in groups], words, k, r, report)
            for a, parts in SPLITS['parts'].get(r, {}).get(f'{s}:{n}', {}).items():  # mots réunis par la source, séparés par scripts/splits.py
                i = next(i for i, x in enumerate(v['t'][r]) if x[0] == int(a) and x[1] == x[0] + len(parts))
                v['t'][r][i:i + 1] = [[int(a) + j, int(a) + j + 1, *p] for j, p in enumerate(parts)]; report('mots réunis, séparés par comparaison du son', k, r)
            for w, t, u in SPLITS['twice'].get(r, {}).get(f'{s}:{n}', []): v.setdefault('r', {}).setdefault(r, []).append([w, w + 1, t, u])  # dit une première fois, puis repris : illumination seulement
            # Boucle de mots impossible : passage non daté ou reprise du récitateur.
            if shift: v.setdefault('x', []).append(r); report('mots non sélectionnables : audio recoupé', k, r)
            elif any(b - a > 3 for a, b, *_ in v['t'][r]): v.setdefault('x', []).append(r); report('mots non sélectionnables : passage non daté', k, r)
            for a, end in REPEATS.get(r, {}).get(f'{s}:{n}', {}).items():  # le mot s'arrête à la pause, avant la reprise
                x = next(x for x in v['t'][r] if x[0] == int(a)); nxt = [y[2] for y in v['t'][r] if y[2] > x[2]]
                x[3] = min([end] + nxt); report('reprise du récitateur : mot limité à la pause', k, r)
                if x[1] == len(v['ar']): v.setdefault('e', []).append(r)  # de la parole suit le dernier mot
        verses.append(v)
    m = meta[s]
    data = {'sura': s, 'verses': verses, 'notice': 'Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, CC BY 3.0, tanzil.net'}
    if basmala: data['basmala'] = basmala
    json.dump(data, open(os.path.join(OUT, f'{s}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    index.append({'n': s, 'ar': m.get('name'), 'ph': m.get('tname'), 'alt': names[s]['transliteration'], 'fr': names[s]['translation'], 'v': len(verses)})
json.dump(ph_raw, open(os.path.join(CACHE, 'ph_raw.json'), 'w'), ensure_ascii=False)
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
juz = [[int(j.get('sura')), int(j.get('aya'))] for j in ET.fromstring(get('meta.xml', '')).iter('juz')]
json.dump(juz, open(os.path.join(OUT, 'juz.json'), 'w'), separators=(',', ':'))
print(len(index), 'sourates', sum(i['v'] for i in index), 'versets')
for (kind, who), ks in sorted(log.items()): print(f'{who:8} {len(ks):5} {kind} : ' + ' '.join(f'{a}:{b}' for a, b in sorted(ks)[:6]))
