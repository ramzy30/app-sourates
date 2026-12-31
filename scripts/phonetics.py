"""Phonétique : prononciation reconstruite depuis l'arabe voyellé, pour contrôler et corriger celle de Tanzil. Aucun mot n'est écrit à la main."""
import difflib, re, unicodedata
L = {'ب':'b','ت':'t','ث':'θ','ج':'j','ح':'h','خ':'x','د':'d','ذ':'δ','ر':'r','ز':'z','س':'s','ش':'š','ص':'s','ض':'d','ط':'t','ظ':'δ','ع':'c','غ':'g','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','و':'w','ي':'y','ى':'y','ة':'t',
     'ء':'ʾ','أ':'ʾ','إ':'ʾ','ؤ':'ʾ','ئ':'ʾ','آ':'ʾ','ا':'A','ٱ':'W'}
V = {'\u064e':'a','\u064f':'u','\u0650':'i','\u064b':'an','\u064c':'un','\u064d':'in'}
def units(word):
    out = []
    for c in word:
        if c in L: out.append([L[c], '', False, False, c])      # lettre, voyelle, double, soukoun
        elif c in '\u0654\u0655': # hamza posée sur une lettre ou un trait
            if out and out[-1][4] in 'يىواـ' and not out[-1][1] and not out[-1][3]: out[-1][0] = 'ʾ'
            else: out.append(['ʾ', '', False, False, c])
        elif c == 'ـ': continue
        elif not out: continue
        elif c in V: out[-1][1] = V[c]
        elif c == '\u0651': out[-1][2] = True
        elif c in '\u0652\u06e1': out[-1][3] = True
        elif c == '\u06df': out[-1][0] = '0' # lettre muette
        elif c == '\u0670': # petit alif : allonge ; le waw ou le ya qui le porte est muet
            if out[-1][4] in 'وىي' and not out[-1][1] and len(out) > 1: out[-1][0] = '-'; out[-1][1] = 'LONG'
            elif out[-1][1] == 'a': out[-1][1] = 'aa'
        elif c == '\u06e5': out[-1][1] = 'uu'
        elif c in '\u06e6\u06e7': out[-1][1] = 'ii'
    return out
def arabic(word, last):
    if '\u0653' in word and not re.search('[\u064b-\u0650\u0652\u0670]', word) and len(re.sub('[^\u0621-\u064a]', '', word)) < 6: return None # lettres isolées
    if not last: word = re.sub('ا\u06e0', '', word) # alif muet en liaison (anâ, lâkinnâ)
    u, s = units(word), ''
    for i, (l, v, dbl, suk, c) in enumerate(u):
        prev = s[-1:]
        if l == '0': continue
        if not v and not suk and not dbl and i + 1 < len(u) and u[i+1][2] and l not in 'AW-' and c not in 'ىيو': continue # assimilée à la lettre double qui suit
        if l == 'W': s += '?' if not i else ''; continue
        if l == 'A': s = s + 'a' if prev == 'a' and s[-2:] != 'aa' and u[i-1][1] in ('a',) else s; continue
        if l == '-': s += 'a' if prev == 'a' and s[-2:] != 'aa' else ''; continue
        if not v and not suk and not dbl and i:
            if c == 'و' and u[i-1][1] == 'u': s += 'u'; continue
            if c in 'يى' and u[i-1][1] == 'i': s += 'i'; continue
            if c in 'ىي' and u[i-1][1] == 'a' and i == len(u) - 1: s += 'a'; continue
            if c == 'ى' and u[i-1][1] == 'an': continue
        s += l * (2 if dbl and i else 1) + (v if v != 'LONG' else '')
    pass
    if re.search('ل[\u0650\u0651]*ل[\u064e\u0651]{2}ه[\u064e-\u0650]?(?:م[\u064e\u0651]{2})?[^\u0621-\u064a]*$', word): s = re.sub('(?<=ll)ah', 'aah', s) # le nom Allah : â long, non écrit dans ce texte
    if last: # arrêt en fin de verset
        if re.search('[\u06e5\u06e6]\u0653?[^\u0621-\u064a]*$', word): s = re.sub('(uu|ii)$', '', s)
        s = re.sub('t[aui]n?$' if 'ة' in word[-4:] else '$^', 'h', s); s = re.sub('an$', 'aa', s); s = re.sub('(?:[ui]n|(?<![aui])[aui]|(?<=u)u(?!$))$', '', s)
    return s
def ours(w):
    s = w.lower()
    for a, b in (('oû','UU'),('ou','U'),('â','AA'),('î','II'),('û','UU'),('kh','x'),('gh','g'),('dh','δ'),('th','θ'),('ch','š'),('ddj','jj'),('dj','j'),('’','c'),("'",'c')): s = s.replace(a, b)
    return s.lower()
def qc(w):
    s = unicodedata.normalize('NFC', w.lower())
    s = re.sub("ʿ", 'c', s)
    for a, b in (('ā','aa'),('ī','ii'),('ū','uu'),('sh','š'),('kh','x'),('gh','g'),('dh','δ'),('th','θ'),('ẓ','δ'),('ḥ','h'),('ṣ','s'),('ḍ','d'),('ṭ','t'),('-',''),("'",''),('ʾ',''),('ʼ','')): s = s.replace(a, b)
    return s
def loose(s): # rapprochement : hamza ignorée, attaque et finale assimilées tolérées
    s = s.replace('ʾ', ''); s = re.sub(r'^\?', '', s); return s

SOUNDS = (('jj', 'ddj'), ('j', 'dj'), ('aa', 'â'), ('ii', 'î'), ('uu', 'oû'), ('u', 'ou'), ('θ', 'th'), ('δ', 'dh'), ('š', 'ch'), ('x', 'kh'), ('g', 'gh'), ('c', '‘'), ('ʾ', '’'))
def render(s):
    """Sons -> orthographe française. Le tiret sépare deux lettres qui se liraient sinon comme un seul son (s-h, t-h, d-h, k-h)."""
    s = re.sub('(?<=[stdk])h', '-h', s)
    return re.sub('|'.join(a for a, _ in SOUNDS), lambda m: dict(SOUNDS)[m[0]], s) # en un seul passage : une lettre produite n'est jamais relue
def plain(p): # règles sûres même sans comparaison : « o » de Tanzil = son « ou », apostrophe = ‘ayn
    return re.sub('o(?![uû])', 'ou', p).replace('’', '‘')
def compare(a, p, last):
    """Rend (mot corrigé si seuls des détails d'écriture changent ou None, mot tiré de l'arabe, sons attendus, sons de Tanzil)."""
    e = arabic(a, last)
    if e is None or re.search(' .*[\u0621-\u063a\u0641-\u064a]', a): return plain(p), None, None, None
    p = plain(p); head = ''
    m = ours(p.replace('‘', '’')).replace(' ', '')
    e = re.sub('^ʾ', '', e)
    if e.startswith('?'):
        e = e[1:]
        if m[:1] in 'aiu': head, m = m[0], m[1:]
        if m[:1] == e[:1] and not re.match(r'(.)\1', m) and '\u0651' not in a[1:3]: e = re.sub(r'^(.)\1', r'\1', e)
    else: e = re.sub(r'^([^aiu])\1', r'\1', e)
    if last and e.endswith('h') and 'ة' in a[-4:] and not m.endswith(('h', 't')): e = e[:-1] # « safara » : arrêt sans h, choix de Tanzil
    if e[-1:] in 'nm' and m[-1:] not in 'nm' and e[:-1].replace('ʾ', '') == m: e = e[:-1] # assimilée au mot suivant
    elif m[-1:] in 'nm' and e[-1:] in 'nm': e = e[:-1] + m[-1]
    good = render(head + e); x = e.replace('ʾ', '')
    if not last and a.rstrip(' \u06d6-\u06ed\u0653')[-1:] and re.search('[\u06e5\u06e6]', a) and x[-2:] in ('uu', 'ii') and x[:-1] == m: return good, good, x, x # « hou » allongé entre deux mots
    if last and m[-1:] in 'aiu' and m[:-1] == x: return good, good, x, x # voyelle finale tombée à l'arrêt
    return (good if digraph(x) == digraph(m) else None), good, x, m
def digraph(s): # Tanzil écrit pareil t+h et th, s+h et ch, d+h et dh, k+h et kh
    for a, b in (('θ', 'th'), ('š', 'sh'), ('δ', 'dh'), ('x', 'kh')): s = s.replace(a, b)
    return s
def far(a, b): return 1 - difflib.SequenceMatcher(None, a, b, False).ratio()
