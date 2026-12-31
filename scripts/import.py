"""Importe les textes et horodatages depuis les sources du plan. Usage : python3 -I scripts/import.py CACHE SOURATE..."""
import io, json, os, re, subprocess, sys, zipfile
import xml.etree.ElementTree as ET

CACHE, SURAS = sys.argv[1], [int(x) for x in sys.argv[2:]]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
ALIGN = 'https://github.com/cpfair/quran-align/releases/download/release-2016-11-24/quran-align-data-2016-11-24.zip'
TANZIL = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true&marks=true&sajdah=true&rub=true&tatweel=true'
RECITERS = {'alafasy': 'Alafasy_128kbps'}
LETTER = re.compile('[\u0621-\u064a\u0671]')


def get(name, url):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(['curl', '-sfL', '-m', '90', '-o', path, url], check=True)
    return open(path, 'rb').read()


def lines(raw):
    rows = (l.split('|', 2) for l in raw.decode('utf-8-sig').splitlines())
    return {(int(r[0]), int(r[1])): r[2] for r in rows if len(r) == 3 and r[0].isdigit()}


def arabic_words(text):
    """Un signe de pause isole reste colle au mot precedent, avec son espace d'origine."""
    out = []
    for t in text.split(' '):
        if out and not LETTER.search(t):
            out[-1] += ' ' + t
        else:
            out.append(t)
    return out


def phonetic(s):
    """Conversion d'orthographe seulement (Tanzil anglais vers francais)."""
    s = re.sub(r'(?i)<b>[^<]*</b>', '', s)
    s = re.sub(r'(?i)<u>([^<]*)</u>', lambda m: m[1].lower().replace('a', 'â').replace('th', '\1'), s)
    s = s.replace('AA', '’').lower()
    for a, b in (('oo', '\2'), ('ee', 'î'), ('sh', 'ch'), ('j', 'dj'), ('u', 'ou'), ('\2', 'oû'), ('\1', 'dh')):
        s = s.replace(a, b)
    return s


ar = lines(get('uthmani.txt', TANZIL))
ph = lines(get('translit.txt', 'https://tanzil.net/trans/en.transliteration'))
meta = {int(s.get('index')): s for s in ET.fromstring(get('meta.xml', 'https://tanzil.net/res/text/metadata/quran-data.xml')).iter('sura')}
zf = zipfile.ZipFile(io.BytesIO(get('align.zip', ALIGN)))
times = {}
for key, folder in RECITERS.items():
    name = next(n for n in zf.namelist() if n.endswith(folder + '.json'))
    times[key] = {(a['surah'], a['ayah']): a['segments'] for a in json.loads(zf.read(name))}

for s in SURAS:
    fr = {int(v['aya']): v for v in json.loads(get(f'fr{s}.json', f'https://quranenc.com/api/v1/translation/sura/french_rashid/{s}'))['result']}
    verses = []
    for n in range(1, int(meta[s].get('ayas')) + 1):
        words, latin = arabic_words(ar[s, n]), phonetic(ph[s, n]).split()
        if len(words) != len(latin):
            sys.exit(f'{s}:{n} phonetique {len(latin)} mots, arabe {len(words)}')
        verses.append({'n': n, 'ar': words, 'ph': latin, 'fr': fr[n]['translation'], 'notes': fr[n].get('footnotes') or '',
                       't': {k: times[k][s, n] for k in RECITERS}})
    data = {'sura': s, 'name': meta[s].get('name'), 'tname': meta[s].get('tname'), 'verses': verses,
            'sources': {'ar': 'Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, CC BY 3.0, tanzil.net',
                        'ph': 'tanzil.net/trans/en.transliteration, orthographe convertie', 'fr': 'Rachid Maach, QuranEnc.com, french_rashid v1.0.6',
                        't': 'github.com/cpfair/quran-align, CC BY 4.0'}}
    json.dump(data, open(os.path.join(OUT, f'{s}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('sourate', s, len(verses), 'versets', sum(len(v['ar']) for v in verses), 'mots')
