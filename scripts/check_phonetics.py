"""Contrôle de la phonétique contre l'arabe et contre Quran.com. Usage : python3 scripts/check_phonetics.py CACHE
CACHE/qc/S_P.json : versets de l'API Quran.com (comparaison locale, rien n'est recopié). CACHE/translit : phonétique d'origine écrite par import.py.
Écrit scripts/phonetic_fixes.json : la liste des mots où l'arabe et Quran.com contredisent ensemble Tanzil ; import.py y met le mot tiré de l'arabe."""
import collections, glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phonetics import compare, far, qc, plain
C = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', 'site', 'data')
raw = json.load(open(os.path.join(C, 'ph_raw.json')))
other = {}
for f in glob.glob(os.path.join(C, 'qc', '*.json')):
    for v in json.load(open(f))['verses']: other[v['verse_key']] = [w['transliteration']['text'] or '' for w in v['words'] if w['char_type_name'] == 'word']
fixes, left, n, changed = [], [], 0, 0
for s in range(1, 115):
    for i, v in enumerate(json.load(open(os.path.join(SITE, f'{s}.json')))['verses'], 1):
        k = f'{s}:{i}'; o = other[k]; ok = len(o) == len(v['ar'])
        for w, (a, p) in enumerate(zip(v['ar'], raw[k])):
            n += 1; last = w == len(v['ar']) - 1; sure, good, e, m = compare(a, p, last)
            if sure is not None: changed += sure != p; continue
            q = qc(o[w]) if ok else ''; q = {q, re.sub('^[aiu]', '', q), re.sub('^a?l(?=[^aiu])', '', q)} - {''}
            tail = last and 'ة' in a[-4:] and m.endswith('t')
            row = [f'{k}:{w}', a, p, good, o[w] if ok else None]
            if tail or any(far(x, e) < far(x, m) for x in q): fixes.append(row)
            else: left.append(row)
print(n, 'mots ;', changed, 'écritures précisées ;', len(fixes), 'coquilles corrigées ;', len(left), 'écarts laissés')
json.dump([r[0] for r in fixes], open(os.path.join(HERE, 'phonetic_fixes.json'), 'w'), separators=(',', ':'))
json.dump({'fixes': fixes, 'left': left}, open(os.path.join(C, 'phon.json'), 'w'), ensure_ascii=False)
