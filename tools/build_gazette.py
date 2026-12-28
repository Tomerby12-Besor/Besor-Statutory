"""Find gazette number and page (yalkut hapirsumim) of approved plans, from the Ministry of Justice's public search.

usage: python3 tools/build_gazette.py PLANS.json CACHE_DIR OUT.json
PLANS.json: [[plan number, "YYYY-MM-DD" publication date], ...]. For each date the day's booklets are fetched and the plan's number
is looked for in their text; the page is the one printed on that page. OUT: {number: [booklet, page, "DD/MM/YYYY", approval notice 1/0]}
Answers are cached, so a stopped run continues. Needs curl and pdftotext.
"""
import datetime, json, pathlib, re, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
DAYS = 21   # how far from a plan's own date its notice is looked for
API = 'https://pub-justice.openapi.gov.il/pub/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Reshumot/Search'
CLIENT = '149a5bad-edde-49a6-9fb9-188bd17d4788'   # public id that the page gov.il/he/departments/dynamiccollectors/gazette-official sends

CTRL = re.compile('[\x00-\x08\x0b-\x1f\u200e\u200f\u202a-\u202e\u2066-\u2069]')   # hidden characters split page numbers

def ask(**q):
    """every booklet that answers a query: number, date, file, table of contents"""
    out = []
    while True:
        for k in range(5):
            r = subprocess.run(['curl', '-sm', '40', '-X', 'POST', API, '-H', 'content-type: application/json', '-H', 'x-client-id: ' + CLIENT, '-d', json.dumps(dict(skip=len(out), FolderType='2', **q))], capture_output=True).stdout
            try: j = json.loads(r)
            except ValueError: j = {}
            if j.get('Results') or 'not found' in j.get('message', ''): break
            time.sleep(3 * (k + 1))
        else: raise RuntimeError('no answer for ' + str(q))
        out += [x['Data'] for x in j['Results']]
        if not j['Results'] or len(out) >= j['TotalResults']: break
    return [dict(num=x['BookletNum'], date=x['PublishDate'][:10], pdf=x['Document'][0]['FileName'], toc=(x.get('DocSummary') or {}).get('DescriptionHtmlString') or '') for x in out if x.get('Document')]

def between(a, z):
    """booklets of the days a..z, both included; the server refuses long ranges and leaves out the last day"""
    out = {}
    while a <= z:
        b = min(a + datetime.timedelta(7), z + datetime.timedelta(1))
        out.update({x['num']: x for x in ask(PublishDate_from=a.strftime('%d/%m/%Y'), PublishDate_to=b.strftime('%d/%m/%Y'))}); a = b
        if b > z: break
    return list(out.values())

def cached(f, fn):
    if f.exists(): return json.loads(f.read_text('utf-8'))
    v = fn(); f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(v, ensure_ascii=False), 'utf-8'); return v

def pages(b, cache):
    """a booklet's pages twice: as laid out (for the printed page number) and column by column (for the notices)"""
    f = cache / 'txt2' / (b['num'] + '.json')
    if not f.exists():
        p = cache / f"{b['num']}-{threading.get_ident()}.pdf"
        for k in range(4):
            r = subprocess.run(['curl', '-sfm', '100', '-o', str(p), b['pdf']])
            if r.returncode == 0 and p.exists() and p.read_bytes()[:4] == b'%PDF': break
            time.sleep(4 * (k + 1))
        else: raise RuntimeError('no booklet ' + b['num'])
        t = [subprocess.run(['pdftotext', *o, str(p), '-'], capture_output=True).stdout.decode('utf-8', 'replace').split('\f') for o in (['-layout'], [])]
        p.unlink(); head = [[l for l in CTRL.sub('', x).split('\n') if 'ילקוט הפרסומים' in l] for x in t[0]]
        f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps([head, [CTRL.sub('', x) for x in t[1]]], ensure_ascii=False), 'utf-8')
    return json.loads(f.read_text('utf-8'))

def printed(ps):
    """printed number of every page: the offset that most header / footer lines agree on"""
    votes = {}
    for i, t in enumerate(ps):
        for l in t:
            if re.search(r"עמ'|ובילקוט", l): continue
            rest = re.sub(r'\d{1,2}\.\d{1,2}\.\d{2,4}|ילקוט הפרסומים\s*,?\s*\d+', ' ', l)
            for n in re.findall(r'(?<![\d.,/])\d(?:\s?\d){0,5}(?![\d.,/])', rest): votes[int(n.replace(' ', '')) - i] = votes.get(int(n.replace(' ', '')) - i, 0) + 1
    if not votes: return None
    o, n = max(votes.items(), key=lambda v: v[1])
    return o if n >= 2 or len(ps) <= 3 else None

def approval(before):
    """1 approval, -1 deposit or preparation, 0 cannot tell: the nearest such word above the number decides"""
    w = re.findall(r'(אישור|אושר)|(הפקד|הכנת|לדחות|דחיי?ת|ביטול)', before[-170:])
    return 0 if not w else 1 if w[-1][0] else -1

def look(num, ps):
    """pages that name the plan, and whether the words around it speak of an approval"""
    s = re.sub(r'[\s"\'״׳]', '', num); alts = {s, '/'.join(reversed(s.split('/')))}
    rx = re.compile(r'(?<![\d/\-א-ת])(' + '|'.join(re.escape(a) for a in alts) + r')(?![\d/\-]|[א-ת]/)')
    hits = []
    for i, t in enumerate(ps):
        c = re.sub(r'["\'״׳]', '', re.sub(r'[ \t]*([/\-])[ \t]*', r'\1', t))
        for m in rx.finditer(c): hits.append((i, approval(re.sub(r'\s+', ' ', c[max(0, m.start() - 400):m.start()]))))
    return hits

def main():
    plans, cache, out = json.load(open(sys.argv[1])), pathlib.Path(sys.argv[2]), {}
    n0 = [0]
    def find(n, d, B, near):
        """best page among booklets, nearest day first; away from the plan's own date only an approval notice counts"""
        D = datetime.date.fromisoformat(d)
        for b in sorted(B, key=lambda b: abs((datetime.date.fromisoformat(b['date']) - D).days)):
            heads, ps = pages(b, cache); H = [(-k, i) for i, k in look(n, ps) if k == 1 or (k == 0 and not near)]
            if not H: continue
            bad, i = min(H); o = printed(heads)
            return [int(b['num']), None if o is None else o + i, '/'.join(reversed(b['date'].split('-'))), int(bad == -1)]
    def one(p):
        n, d = p; D = datetime.date.fromisoformat(d); T = datetime.timedelta
        n0[0] += 1
        if n0[0] % 50 == 0: print(n0[0], 'of', len(plans), 'plans,', len(out), 'found', flush=True)
        try:
            plan_day = lambda B: [b for b in B if not b['toc'] or re.search('תכנון|תו?כנית', b['toc'])]
            if re.fullmatch(r'\d{3}-\d{7}', n):   # the server can search this form itself; numbers with slashes make it time out
                B = [b for b in cached(cache / 'text' / (n + '.json'), lambda: ask(SearchText=n)) if abs((datetime.date.fromisoformat(b['date']) - D).days) < 400]
                v = find(n, d, B, True) or find(n, d, [b for b in B if b['date'] == d], False)
            else:
                v = find(n, d, plan_day(cached(cache / 'day' / (d + '.json'), lambda: between(D, D))), False)
            if not v and '/' in n:
                B = cached(cache / 'near' / (d + '.json'), lambda: between(D - T(DAYS), D + T(DAYS)))
                v = find(n, d, plan_day(B), True)
            if v: out[n] = v
        except Exception as e: print('FAIL', n, d, str(e)[:80], flush=True)
    with ThreadPoolExecutor(5) as ex: list(ex.map(one, sorted(plans, key=lambda p: p[1])))
    json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False); print(len(plans), 'plans,', len(out), 'found')

if __name__ == '__main__': main()
