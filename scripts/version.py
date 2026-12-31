"""À lancer avant chaque mise en ligne : écrit dans site/sw.js l'empreinte des fichiers de l'app. Avec --check : vérifie seulement."""
import hashlib, os, re, sys
site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
path = os.path.join(site, 'sw.js')
sw = open(path, encoding='utf-8').read()
files = re.findall(r"'([^']+)'", re.search(r'SHELL = \[(.*?)\]', sw, re.S)[1])
v = hashlib.sha256(b''.join(open(os.path.join(site, f), 'rb').read() for f in files)).hexdigest()
new = re.sub(r"const V = '[^']*'", f"const V = '{v}'", sw)
if '--check' in sys.argv: sys.exit(0 if new == sw else 'sw.js : empreinte périmée, lancer scripts/version.py')
open(path, 'w', encoding='utf-8').write(new); print('version', v[:8])
