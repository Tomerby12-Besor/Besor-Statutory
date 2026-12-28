#!/usr/bin/env python3
"""Pack the authority's flood extents (FP1..FP20) and streams (Rivers) for the map: data/authority.json

    python3 tools/build_authority_layers.py <folder with the .shp files, searched recursively>

Coordinates are ITM (EPSG:2039) in decimetres, each ring or line as [x0,y0,dx,dy,...]. Outlines are simplified by up to 1 m.
Needs: geopandas, pyogrio, shapely."""
import json, pathlib, sys
import geopandas as gpd, numpy as np, shapely

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'data/authority.json'
find = lambda n: next(p for p in src.rglob('*.shp') if p.stem.lower() == n.lower())

def pack(c):
    q = np.rint(np.asarray(c)[:, :2] * 10).astype(int)
    q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]
    return np.vstack([q[:1], np.diff(q, axis=0)]).ravel().tolist()

def read(n):
    g = gpd.read_file(find(n))
    assert g.crs.to_epsg() == 2039, (n, g.crs)
    g['geometry'] = shapely.force_2d(g.geometry.values)
    return g

text = lambda v: v.strip() if isinstance(v, str) else ''
num = lambda v: round(float(v), 1) if v == v and v is not None else 0
res = {'flood': [], 'streams': []}
for p in (1, 2, 5, 10, 20):
    g, feats, a = read(f'FP{p}'), [], 0
    raw = shapely.make_valid(g.geometry.values)
    for name, geom in zip(g.StreamName, raw):
        s = shapely.set_precision(shapely.make_valid(shapely.simplify(geom, 1)), .1)
        polys = [x for x in shapely.get_parts(shapely.get_parts([s])).tolist() if x.geom_type == 'Polygon' and x.area >= 1]
        a += sum(x.area for x in polys)
        feats.append({'s': text(name), 'c': [[pack(x.exterior.coords)] + [pack(r.coords) for r in x.interiors if shapely.Polygon(r).area >= 4] for x in polys]})
    res['flood'].append({'p': p, 'feats': feats})
    a0 = sum(x.area for x in raw)
    print(f'FP{p}: {len(feats)} streams, {a0/1e6:.3f} km2 -> {a/1e6:.3f} km2 ({100*(a/a0-1):+.3f}%)')
r = read('Rivers')
for _, f in r.iterrows():
    res['streams'].append({'s': text(f.StreamName), 'b': text(f.MainBasin), 'q': [num(f[f'DesignQ{k}']) for k in (1, 2, 5, 10, 20)],
                           'c': [pack(l.coords) for l in shapely.get_parts(shapely.simplify(f.geometry, 1)).tolist()]})
print('streams:', len(r), 'unnamed:', sum(not x['s'] for x in res['streams']))
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(res, ensure_ascii=False, separators=(',', ':')), 'utf-8')
print(out, f'{out.stat().st_size/1e6:.2f} MB')
