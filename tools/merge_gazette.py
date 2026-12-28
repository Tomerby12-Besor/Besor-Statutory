"""Add build_gazette.py results to js/gazette.js. usage: python3 tools/merge_gazette.py OUT.json [OUT2.json ...]
Existing entries stay, except where the gazette itself gives a page or a date that the older source lacks or has wrong."""
import json, pathlib, re, sys
f = pathlib.Path(__file__).parent.parent / 'js' / 'gazette.js'; s = f.read_text('utf-8'); i = s.index('const GAZETTE=')
G = json.loads(re.search(r'\{.*\}', s[i:s.index('};', i) + 1], re.S)[0]); tail = s[s.index('};', i) + 3:]; key = lambda n: re.sub(r'[\s"\'״׳]', '', n); add = 0
for p in sys.argv[1:]:
    for n, (b, pg, d, ok) in json.load(open(p)).items():
        k = key(n); old = G.get(k)
        if pg is None: continue
        if old and old[3] in 'td' and old[:3] != [str(b), str(pg), d] and not (ok and old[0] == str(b)): print('kept', k, old, b, pg, d); continue
        if old and old[:3] == [str(b), str(pg), d] and (old[3] in 'td' or old[3] == ('y' if ok else 'u')): continue
        G[k] = [str(b), str(pg), d, 'y' if ok else 'u']; add += 1
head = """/* Official gazette (Yalkut HaPirsumim) references: plan number -> [gazette number, page, date, source].
   'y': the approval notice, found in the gazette booklet itself (tools/build_gazette.py). 'u': the number is in that day's booklet,
   but the words around it do not say for certain that it is the approval notice.
   't': read from the table "relation to earlier approved plans" in the regulations of plans of the southern district,
   published by the Israel Land Authority. 'd': from section 2.7 of a drainage plan of the authority. */
"""
f.write_text(head + 'const GAZETTE={' + ',\n'.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(v, ensure_ascii=False, separators=(',', ':')) for k, v in sorted(G.items())) + '};\n' + tail, 'utf-8')
print(add, 'added or corrected,', len(G), 'in all')
