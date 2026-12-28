#!/usr/bin/env python3
"""Build data/old/: older plans that XPLAN does not hold, around every drainage work of the authority,
from the Israel Land Authority's public MMG packages.

usage: python3 tools/build_old_plans.py [CACHE_DIR]
Works come from js/layer.js, and from CACHE_DIR/xplan_works.json for those that only XPLAN has. To make that file, open the
tool in a browser and run in its console, for the services and conditions of loadMyWorks() in js/app2.js:
  ags(service, {where, outFields: name, returnGeometry: true, outSR: 2039}) -> [[name, rings], ...]
One file per plan plus index.json; the tool loads only what its boundary touches.
Answers are cached in CACHE_DIR, so a stopped run continues where it was. Needs curl, pyshp and shapely.
"""
import io, json, re, struct, subprocess, sys, time, zipfile, zlib, pathlib
from concurrent.futures import ThreadPoolExecutor
import shapefile
from shapely.geometry import Polygon, box as Box
from shapely.ops import unary_union

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'old'
CACHE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/old_plans')
CELL, NEAR, AROUND = 100, 150, 500   # metres: grid of the covered strip; how far from a work land blocks are searched; how far plans are kept
RMI = 'https://apps.land.gov.il'
GUSH = 'https://services8.arcgis.com/JcXY3lLZni6BK4El/arcgis/rest/services/%D7%A9%D7%9B%D7%91%D7%AA_%D7%92%D7%95%D7%A9%D7%99%D7%9D/FeatureServer/0/query'

def curl(*a, data=None, t=60):
    for k in range(3):
        r = subprocess.run(['curl', '-sfm', str(t), *a], input=data, capture_output=True)
        if r.returncode == 0: return r.stdout
        time.sleep(2 * (k + 1))
    raise RuntimeError(f'curl failed: {a[-1]}')

def works():
    """name and ITM outline of every drainage work"""
    L = json.loads((ROOT / 'js' / 'layer.js').read_text('utf-8').split('MN_LAYER=', 1)[1].rsplit(']', 1)[0] + ']')
    out = [(r['n'], [g for p in r['r'] for g in p]) for r in L]
    x = CACHE / 'xplan_works.json'
    if x.exists(): out += [tuple(w) for w in json.loads(x.read_text('utf-8'))]
    else: print('no xplan_works.json: only the works of js/layer.js')
    return out

def cached(name, fn):
    f = CACHE / name
    if f.exists(): return json.loads(f.read_text('utf-8'))
    v = fn(); f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(v, ensure_ascii=False), 'utf-8'); return v

def shape(rs): return unary_union([Polygon(r).buffer(0) for r in rs if len(r) > 3])

def gushim(g):
    """land blocks within NEAR metres of an outline, asked piece by piece along it"""
    out = set(); x0, y0, x1, y1 = g.bounds; S = 3000; near = g.buffer(NEAR)
    for i in range(int(x0 // S), int(x1 // S) + 1):
        for j in range(int(y0 // S), int(y1 // S) + 1):
            q = near.intersection(Box(i * S, j * S, (i + 1) * S, (j + 1) * S)).simplify(5)
            for p in getattr(q, 'geoms', [q]):
                if p.is_empty or p.geom_type != 'Polygon': continue
                r = json.dumps({'rings': [[[round(x), round(y)] for x, y in p.exterior.coords]], 'spatialReference': {'wkid': 2039}})
                j_ = json.loads(curl(GUSH, '--data-urlencode', 'geometry=' + r, '-d', 'geometryType=esriGeometryPolygon&inSR=2039&where=1=1&outFields=GUSH_NUM&returnGeometry=false&f=json'))
                if 'features' not in j_: raise RuntimeError(str(j_)[:200])
                out |= {x['attributes']['GUSH_NUM'] for x in j_['features']}
    return sorted(out)

def cells_of(g):
    """grid cells a work touches, as {row: [first, last, first, last...]}"""
    out = {}; x0, y0, x1, y1 = g.bounds
    from shapely.prepared import prep
    P = prep(g)
    for j in range(int(y0 // CELL), int(y1 // CELL) + 1):
        row = [i for i in range(int(x0 // CELL), int(x1 // CELL) + 1) if P.intersects(Box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL))]
        run = []
        for i in row:
            if run and run[-1] == i - 1: run[-1] = i
            else: run += [i, i]
        if run: out[j] = run
    return out

def pack(r):
    """decimetres, first point then differences"""
    o, px, py = [], 0, 0
    for x, y in r: a, b = round(x * 10), round(y * 10); o += [a - px, b - py]; px, py = a, b
    return o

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
    low = {n.lower() for n in z.namelist()}
    base = next((n[:-4] for n in z.namelist() if re.search(rx + r'\.shp$', n, re.I) and n[:-4].lower() + '.dbf' in low), None)
    if not base: return []
    rd = lambda e: io.BytesIO(z.read(next(n for n in z.namelist() if n.lower() == (base + e).lower())))
    for enc in ('utf-8', 'cp1255'):   # files say "ANSI 1255" but some are really UTF-8
        try: return [(s, r.as_dict()) for s, r in zip(*(lambda R: (R.shapes(), R.records()))(shapefile.Reader(shp=rd('.shp'), dbf=rd('.dbf'), encoding=enc)))]
        except Exception as e: err = e
    raise err

def rings(s):
    p = list(s.parts) + [len(s.points)]
    return [[[round(x, 1), round(y, 1)] for x, y in s.points[a:b]] for a, b in zip(p, p[1:])] if s.points else []

def package(b):
    """some packages are cut off on the server itself: keep the files that lie whole before the cut"""
    try: return zipfile.ZipFile(io.BytesIO(b)), False
    except zipfile.BadZipFile: pass
    out = io.BytesIO(); n = 0; i = -1
    with zipfile.ZipFile(out, 'w') as z:
        while (i := b.find(b'PK\x03\x04', i + 1)) >= 0:
            if len(b) < i + 30: break
            fl, how = struct.unpack('<HH', b[i+6:i+10]); crc, cs, us, nl, xl = struct.unpack('<IIIHH', b[i+14:i+30])
            if fl & 8 or how not in (0, 8): continue
            d = b[i+30+nl+xl:i+30+nl+xl+cs]
            try: d = zlib.decompress(d, -15) if how == 8 else d
            except zlib.error: continue
            if len(d) == us and zlib.crc32(d) == crc: z.writestr(b[i+30:i+30+nl].decode('cp862', 'replace'), d); n += 1
    if not n: raise ValueError('cut-off package, nothing usable')
    return zipfile.ZipFile(out), True

def plan(p):
    mmg = p['documentsSet']['mmg']['path'].replace('\\', '/')
    z, cut = package(curl(RMI + mmg, t=120))
    line = [r for s, _ in layer(z, r'kavim[ _]kchulim') for r in rings(s)]
    if cut and not line: raise ValueError('cut-off package, no blue line')
    if not line or not all(1e5 < x < 3e5 and 35e4 < y < 82e4 for r in line for x, y in r): raise ValueError('no ITM blue line')
    lyr = next((n for n in z.namelist() if n.lower().endswith('.lyr')), None)
    names = lyr_names(z.read(lyr)) if lyr else {}
    cells = []
    for s, a in layer(z, 'migrashim'):
        c = round(float(a.get('YEUD') or 0))
        if rings(s): cells.append(dict(u=names.get(c) or (a.get('YEUD_MEFUR') or '').strip() or f'ייעוד (קוד רמ"י {c})', c=c, n=str(a.get('MIGRASH') or '').strip(), r=rings(s)))
    d = re.match(r'\s*(\d\d)/(\d\d)/(\d\d)', p['statusDate'] or '')
    date = f'{(1900 if int(d[3]) > 40 else 2000) + int(d[3])}-{d[2]}-{d[1]}' if d else ''
    return dict(id=p['planId'], num=p['planNumber'], name=(p['mahut'] or '').strip(), town=(p['cityText'] or '').strip(), st=p['status'], date=date, r=line, cells=cells, **({'cut': 1} if cut and not cells else {}))

DIGITAL = re.compile(r'\d{3}-\d{7}')
NATIONAL = re.compile(r'(תמ"?[אמ]|תת"?ל)')

def main():
    W = cached('works.json', works); print(len(W), 'works', flush=True)
    G = [shape(r) for _, r in W]
    with ThreadPoolExecutor(6) as ex: B = list(ex.map(lambda k: cached(f'gush/{k}.json', lambda: gushim(G[k])), range(len(W))))
    gs = sorted({g for b in B for g in b}); print(len(gs), 'land blocks', flush=True)
    def find(g):
        try: return cached(f'search/{g}.json', lambda: search(g))
        except Exception as e: print('BLOCK', g, str(e)[:80], flush=True)
    R = {}
    for n in (6, 3, 2):   # the server drops requests under load: ask again, more slowly
        left = [g for g in gs if R.get(g) is None]
        with ThreadPoolExecutor(n) as ex: R.update(zip(left, ex.map(find, left)))
        time.sleep(5 if left else 0)
    lost = [g for g in gs if R[g] is None]
    if lost: sys.exit(f'{len(lost)} land blocks were not answered, run again: {lost}')
    # digital-era plans (NNN-NNNNNNN) and national / district plans come from XPLAN itself
    found = {p['planId']: p for l in R.values() for p in l if not DIGITAL.fullmatch(p['planNumber']) and not NATIONAL.match(p['planNumber'])}
    todo = [p for p in found.values() if p['documentsSet'].get('mmg')]
    print(f'{len(found)} older plans, {len(todo)} with an MMG package', flush=True)
    def one(p):
        try: return cached(f"plan/{p['planId']}.json", lambda: plan(p))
        except Exception as e: print('SKIP', p['planNumber'], str(e)[:120], flush=True)
    with ThreadPoolExecutor(6) as ex: P = {p['id']: p for p in ex.map(one, todo) if p}
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob('*.json'): f.unlink()
    from shapely.strtree import STRtree
    idx, tree = [], STRtree(G)
    for i, p in P.items():
        g = shape(p['r'])
        if not len(tree.query(g, predicate='dwithin', distance=AROUND)): continue   # same land block, but far from every work
        b = [round(v) for v in g.bounds]
        idx.append([i, p['num'], *b])
        (OUT / f'{i}.json').write_text(json.dumps({**p, 'r': [pack(r) for r in p['r']], 'cells': [{**c, 'r': [pack(r) for r in c['r']]} for c in p['cells']]}, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    cover = []
    for k, (n, _) in enumerate(W):
        ids = {p['planId'] for g in B[k] for p in R[g]} & set(found)
        cover.append(dict(n=n, c=cells_of(G[k]), miss=sorted(found[i]['planNumber'] for i in ids if i not in P), part=sorted(P[i]['num'] for i in ids if i in P and P[i].get('cut'))))
    (OUT / 'index.json').write_text(json.dumps(dict(cell=CELL, plans=idx, cover=cover), ensure_ascii=False, separators=(',', ':')), 'utf-8')
    print(len(P), 'plans read,', len(idx), 'kept,', sum(f.stat().st_size for f in OUT.glob('*.json')) // 1024, 'KB')

if __name__ == '__main__': main()
