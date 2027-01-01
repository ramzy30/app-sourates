"""Traductions QuranEnc, une par langue, recopiées sans rien changer. Usage : python3 scripts/translations.py CACHE [--check]
CACHE/qe/list.json : https://quranenc.com/api/v1/translations/list ; CACHE/qe/CLE.xml : son xml_url (téléchargés s'ils manquent) ; home.html : noms des langues.
Écrit site/data/langs.json et site/data/tr/LANGUE/SOURATE.json ({t : versets, o : notes par numéro}). Le français reste dans data/N.json."""
import json, os, re, subprocess, sys, tarfile, xml.etree.ElementTree as ET
C = os.path.join(sys.argv[1], 'qe'); os.makedirs(C, exist_ok=True)
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
def get(name, url):
    p = os.path.join(C, name)
    if not os.path.exists(p): subprocess.run(['curl', '-sfL', '--retry', '3', '-m', '120', '-o', p, url], check=True)
    return open(p, encoding='utf-8').read()
every = json.loads(get('list.json', 'https://quranenc.com/api/v1/translations/list'))['translations']
names = {x['code']: x['name'] for x in json.loads(re.search(r'"languages":(\[.*?\])', get('home.html', 'https://quranenc.com/en/home'))[1])}
PICK = {'fr': 'french_rashid', 'id': 'indonesian_affairs', 'zh': 'chinese_makin', 'ta': 'tamil_omar'}  # sinon : Rowwad (éditeur de QuranEnc), sinon la première
FR = {'mdh': 'maguindanao', 'ceb': 'cebuano (bisaya)', 'tl': 'tagalog', 'nqo': 'n’ko', 'ff': 'peul', 'ak': 'akan (asante)', 'mos': 'moré', 'rn': 'kirundi', 'rw': 'kinyarwanda', 'ku': 'kurde', 'aa': 'afar'}
by = {}
for t in every:
    if t['xml_url']: by.setdefault(t['language_iso_code'], []).append(t)
french = json.loads(subprocess.run(['node', '-e', "const d=new Intl.DisplayNames('fr',{type:'language'});console.log(JSON.stringify(Object.fromEntries(process.argv.slice(1).map(c=>[c,d.of(c)]))))", *by], capture_output=True, text=True, check=True).stdout)
counts = {i['n']: i['v'] for i in json.load(open(os.path.join(DATA, 'index.json')))}
langs, out, err = [], {}, []
for code, ts in by.items():
    t = next((t for t in ts if t['key'] == PICK.get(code)), None) or next((t for t in ts if t['key'].endswith('_rwwad')), ts[0])
    label = FR.get(code, french[code])
    if label == code: err.append('nom français manquant : ' + code)
    langs.append({'k': code, 'name': names[code][0].upper() + names[code][1:], 'fr': label[0].upper() + label[1:], 'dir': t['direction'], 'by': t['title'], 'key': t['key'], 'ver': t['version']})
    if code == 'fr': continue
    root = ET.fromstring(get(t['key'] + '.xml', t['xml_url']))
    for s in root.iter('sura'):
        n, v = int(s.get('number')), list(s.iter('aya'))
        x = [(a.findtext('translation') or '').strip() for a in v]
        if [int(a.get('number')) for a in v] != list(range(1, counts[n] + 1)) or not all(x): err.append(f'{code} {n} incomplète')
        out[f'{code}/{n}.json'] = json.dumps({'t': x, 'o': {int(a.get('number')): o for a in v if (o := (a.findtext('footnotes') or '').strip())}}, ensure_ascii=False, separators=(',', ':'))
if len(out) != 114 * (len(langs) - 1): err.append('sourates manquantes')
langs.sort(key=lambda l: __import__('unicodedata').normalize('NFD', l['fr']))
# Sens des noms de sourates (quran-cloud, CC BY-SA 4.0). Écartés : ourdou et indonésien (coquilles), allemand et arabe (absents).
with tarfile.open(os.path.join(sys.argv[1], 'names.tgz')) as tf:
    got = {k: [c['translation'] for c in sorted(json.load(tf.extractfile(f'package/dist/chapters/{k}/index.json')), key=lambda c: c['id'])] for k in ('en', 'es', 'tr')}
if any(len(x) != 114 or not all(x) for x in got.values()): err.append('noms de sourates')
out['../names.json'] = json.dumps(got, ensure_ascii=False, separators=(',', ':'))
out['../langs.json'] = json.dumps(langs, ensure_ascii=False, separators=(',', ':'))
if err: sys.exit('\n'.join(err[:20]))
root = os.path.join(DATA, 'tr')
if '--check' in sys.argv:
    bad = [f for f, x in out.items() if not os.path.exists(os.path.join(root, f)) or open(os.path.join(root, f), encoding='utf-8').read() != x]
    print('TRADUCTIONS OK' if not bad else f'{len(bad)} fichiers différents de QuranEnc : {bad[:5]}'); sys.exit(bool(bad))
for f, x in out.items():
    os.makedirs(os.path.dirname(os.path.join(root, f)) or root, exist_ok=True)
    open(os.path.join(root, f), 'w', encoding='utf-8').write(x)
print(len(langs), 'langues,', len(out) - 2, 'fichiers,', round(sum(len(x.encode()) for x in out.values()) / 1e6), 'Mo')
