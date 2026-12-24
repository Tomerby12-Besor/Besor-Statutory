#!/usr/bin/env python3
"""Build js/oldplans.js: older approved plans that XPLAN does not hold, from the Israel Land Authority's public MMG packages.

usage: python3 tools/build_old_plans.py XMIN,YMIN,XMAX,YMAX [more envelopes...]   (ITM metres)
Existing entries in js/oldplans.js are kept; new areas are added. Needs curl and pyshp.
"""
import io, json, re, subprocess, sys, time, zipfile, pathlib
from concurrent.futures import ThreadPoolExecutor
import shapefile

OUT = pathlib.Path(__file__).resolve().parent.parent / 'js' / 'oldplans.js'
RMI = 'https://apps.land.gov.il'
GUSH = 'https://services8.arcgis.com/JcXY3lLZni6BK4El/arcgis/rest/services/%D7%A9%D7%9B%D7%91%D7%AA_%D7%92%D7%95%D7%A9%D7%99%D7%9D/FeatureServer/0/query'

def curl(*a, data=None, t=60):
    for k in range(3):
        r = subprocess.run(['curl', '-sfm', str(t), *a], input=data, capture_output=True)
        if r.returncode == 0: return r.stdout
        time.sleep(2 * (k + 1))
    raise RuntimeError(f'curl failed: {a[-1]}')

def gushim(env):
    out, off = set(), 0
    while True:
        j = json.loads(curl(GUSH, '-d', f'geometry={env}&geometryType=esriGeometryEnvelope&inSR=2039&where=1=1&outFields=GUSH_NUM&returnGeometry=false&f=json&resultOffset={off}'))
        f = j.get('features', []); out |= {x['attributes']['GUSH_NUM'] for x in f}; off += len(f)
        if not j.get('exceededTransferLimit') or not f: return out

def search(g):
    body = json.dumps(dict(planNumber='', gush=str(g), chelka='', statuses=[], planTypes=[], planTypesUsed=False))
    j = json.loads(curl('-X', 'POST', RMI + '/TabaSearch/api/SerachPlans/GetPlans', '-H', 'Content-Type: application/json', '-d', body))
    time.sleep(.3)
    return j['plansSmall']

def lyr_names(b):
    """names of land uses sit in the ArcMap .lyr: after 'מגרשים' come N names, then their N codes"""
    S, i = [], 0
    while i < len(b) - 6:
        L = int.from_bytes(b[i:i+4], 'little')
        if 2 <= L <= 200 and L % 2 == 0 and i + 4 + L <= len(b):
            t = b[i+4:i+4+L].decode('utf-16le', 'replace').rstrip('\0')
            if t and re.fullmatch('[\x20-\x7e\u05d0-\u05ea\u05f3\u05f4\u2013]+', t) and re.search(r'[\u05d0-\u05ea]|^\d{1,4}$', t):
                S.append(t.strip()); i += 4 + L; continue
        i += 1
    if 'מגרשים' not in S: return {}
    k = len(S) - S[::-1].index('מגרשים'); names, codes = [], []
    while k < len(S) and not S[k].isdigit(): names.append(S[k]); k += 1
    while k < len(S) and S[k].isdigit(): codes.append(int(S[k])); k += 1
    return dict(zip(codes, names)) if len(names) == len(codes) else {}

def layer(z, rx):
    base = next((n[:-4] for n in z.namelist() if re.search(rx + r'\.shp$', n, re.I)), None)
    if not base: return []
    rd = lambda e: io.BytesIO(z.read(next(n for n in z.namelist() if n.lower() == (base + e).lower())))
    for enc in ('utf-8', 'cp1255'):   # files say "ANSI 1255" but some are really UTF-8
        try: return [(s, r.as_dict()) for s, r in zip(*(lambda R: (R.shapes(), R.records()))(shapefile.Reader(shp=rd('.shp'), dbf=rd('.dbf'), encoding=enc)))]
        except Exception as e: err = e
    raise err

def rings(s):
    p = list(s.parts) + [len(s.points)]
    return [[[round(x, 1), round(y, 1)] for x, y in s.points[a:b]] for a, b in zip(p, p[1:])] if s.points else []

def plan(p):
    mmg = p['documentsSet']['mmg']['path'].replace('\\', '/')
    z = zipfile.ZipFile(io.BytesIO(curl(RMI + mmg, t=120)))
    line = [r for s, _ in layer(z, r'kavim[ _]kchulim') for r in rings(s)]
    if not line or not all(1e5 < x < 3e5 and 35e4 < y < 82e4 for r in line for x, y in r): raise ValueError('no ITM blue line')
    lyr = next((n for n in z.namelist() if n.lower().endswith('.lyr')), None)
    names = lyr_names(z.read(lyr)) if lyr else {}
    cells = []
    for s, a in layer(z, 'migrashim'):
        c = round(float(a.get('YEUD') or 0))
        if rings(s): cells.append(dict(u=names.get(c) or (a.get('YEUD_MEFUR') or '').strip() or f'ייעוד (קוד רמ"י {c})', c=c, n=str(a.get('MIGRASH') or '').strip(), r=rings(s)))
    d = re.match(r'\s*(\d\d)/(\d\d)/(\d\d)', p['statusDate'] or '')
    date = f'{(1900 if int(d[3]) > 40 else 2000) + int(d[3])}-{d[2]}-{d[1]}' if d else ''
    return dict(id=p['planId'], num=p['planNumber'], name=(p['mahut'] or '').strip(), town=(p['cityText'] or '').strip(), st=p['status'], date=date, r=line, cells=cells)

def main():
    old, cover = {}, []
    if OUT.exists():
        t = OUT.read_text('utf-8'); old = {p['id']: p for p in json.loads(t.split('OLD_PLANS=', 1)[1].rstrip(';\n'))}
        m = re.search(r'OLD_COVER=(.*?);\n', t); cover = json.loads(m[1]) if m else []
    failed = []
    gs = set().union(*(gushim(e) for e in sys.argv[1:]))
    with ThreadPoolExecutor(3) as ex: found = {p['planId']: p for l in ex.map(search, sorted(gs)) for p in l}
    # digital-era plans (NNN-NNNNNNN) and national / district plans come from XPLAN itself
    todo = [p for i, p in found.items() if i not in old and not re.fullmatch(r'\d{3}-\d{7}', p['planNumber']) and not re.match(r'(תמ"?[אמ]|תת"?ל)', p['planNumber'])]
    none = [p['planNumber'] for p in todo if not p['documentsSet'].get('mmg')]
    todo = [p for p in todo if p['documentsSet'].get('mmg')]
    print(f'{len(gs)} blocks, {len(found)} plans, {len(todo)} to download; without MMG: {none}')
    def one(p):
        try: return plan(p)
        except Exception as e: failed.append(p['planNumber']); print('SKIP', p['planNumber'], e)
    with ThreadPoolExecutor(3) as ex:
        for r in ex.map(one, todo):
            if r: old[r['id']] = r; save(old, cover); print(r['num'], r['st'], r['date'], len(r['cells']), 'lots', flush=True)
    # an area counts as covered once every package was tried; the ones that could not be read are named in the tool
    for e in sys.argv[1:]:
        box = [float(v) for v in e.split(',')]; cover = [c for c in cover if c['box'] != box] + [dict(box=box, missing=failed + none)]
    save(old, cover); print(OUT, OUT.stat().st_size // 1024, 'KB')

def save(old, cover):
    OUT.write_text('/* generated by tools/build_old_plans.py from the Israel Land Authority public MMG packages */\nconst OLD_COVER=' + json.dumps(cover, ensure_ascii=False) + ';\nconst OLD_PLANS=' + json.dumps(list(old.values()), ensure_ascii=False, separators=(',', ':')) + ';\n', 'utf-8')

if __name__ == '__main__': main()
