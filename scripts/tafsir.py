"""Tafsir abrégé Al-Mokhtasar (QuranEnc), recopié sans rien changer. Usage : python3 -I scripts/tafsir.py CACHE [--check]
CACHE/mk/home.html : https://quranenc.com/fr/home (liste et versions) ; CACHE/mk/CLE/SOURATE.json : https://quranenc.com/api/v1/translation/sura/CLE/SOURATE (téléchargés s'ils manquent).
Écrit site/data/tafsir.json et site/data/tf/LANGUE/SOURATE.json : une explication par verset, vide si QuranEnc n'en donne pas."""
import concurrent.futures, html, json, os, re, subprocess, sys
C = os.path.join(sys.argv[1], 'mk'); DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
def get(name, url):
    p = os.path.join(C, name); os.makedirs(os.path.dirname(p), exist_ok=True)
    if not os.path.exists(p): subprocess.run(['curl', '-sfL', '--retry', '4', '--retry-all-errors', '-m', '60', '-o', p, url], check=True)
    return open(p, encoding='utf-8').read()
known = {l['k']: l for l in json.load(open(os.path.join(DATA, 'langs.json'), encoding='utf-8'))}
counts = {i['n']: i['v'] for i in json.load(open(os.path.join(DATA, 'index.json'), encoding='utf-8'))}
found = {}
for m in re.finditer(r'\{"key":"([a-z]+)","code":"[^"]*","name":"[^"]*","items":(\[.*?\])(?:,"lang":"[^"]*")?\}', get('home.html', 'https://quranenc.com/fr/home')):
    for t in json.loads(m[2]):
        if t['key'].endswith('_mokhtasar'): found[m[1]] = {'k': m[1], 'name': known[m[1]]['name'] if m[1] in known else {'ar': 'العربية', 'it': 'Italiano'}[m[1]], 'dir': known[m[1]]['dir'] if m[1] in known else {'ar': 'rtl', 'it': 'ltr'}[m[1]], 'key': t['key'], 'ver': t['version'].lstrip('V')}
jobs = [(l, n) for l in found.values() for n in counts]
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    texts = list(ex.map(lambda j: get(f"{j[0]['key']}/{j[1]}.json", f"https://quranenc.com/api/v1/translation/sura/{j[0]['key']}/{j[1]}"), jobs))
out, err, void = {}, [], []
for (l, n), raw in zip(jobs, texts):
    r = json.loads(raw)['result']
    if [(int(x['sura']), int(x['aya'])) for x in r] != [(n, v) for v in range(1, counts[n] + 1)]: err.append(f"{l['k']} {n} incomplète")
    if any(x.get('footnotes') for x in r): err.append(f"{l['k']} {n} : notes non prévues")
    x = [html.unescape(a['translation'] or '').strip() for a in r]  # deux « &nbsp; » en tête, en indonésien
    void += [f"{l['k']} {n}:{i}" for i, t in enumerate(x, 1) if not t]
    out[f"{l['k']}/{n}.json"] = json.dumps(x, ensure_ascii=False, separators=(',', ':'))
if len(found) < 20 or len(void) > 5: err.append(f'{len(found)} langues, {len(void)} vides')
out['../tafsir.json'] = json.dumps(sorted(found.values(), key=lambda l: l['k']), ensure_ascii=False, separators=(',', ':'))
if err: sys.exit('\n'.join(err[:20]))
root = os.path.join(DATA, 'tf')
if '--check' in sys.argv:
    bad = [f for f, x in out.items() if not os.path.exists(os.path.join(root, f)) or open(os.path.join(root, f), encoding='utf-8').read() != x]
    print('TAFSIR OK' if not bad else f'{len(bad)} fichiers différents de QuranEnc : {bad[:5]}'); sys.exit(bool(bad))
for f, x in out.items():
    os.makedirs(os.path.dirname(os.path.join(root, f)) or root, exist_ok=True)
    open(os.path.join(root, f), 'w', encoding='utf-8').write(x)
print(len(found), 'langues,', len(out) - 1, 'fichiers,', round(sum(len(x.encode()) for x in out.values()) / 1e6), 'Mo ; sans explication :', void)
