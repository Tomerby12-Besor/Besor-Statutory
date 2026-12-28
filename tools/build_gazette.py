"""Find gazette number and page (yalkut hapirsumim) of approved plans, from the Ministry of Justice's public search.

usage: python3 tools/build_gazette.py PLANS.json CACHE_DIR OUT.json [DAYS]
PLANS.json: [[plan number, "YYYY-MM-DD" publication date], ...]. For each date the day's booklets are fetched and the plan's number
is looked for in their text; the page is the one printed on that page. OUT: {number: [booklet, page, "DD/MM/YYYY", approval notice 1/0]}
Answers are cached, so a stopped run continues. Needs curl and pdftotext.
"""
import datetime, json, pathlib, re, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
DAYS = int(sys.argv[4]) if len(sys.argv) > 4 else 0   # how far from a plan's own date its notice is looked for
API = 'https://pub-justice.openapi.gov.il/pub/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Reshumot/Search'
CLIENT = '149a5bad-edde-49a6-9fb9-188bd17d4788'   # public id that the page gov.il/he/departments/dynamiccollectors/gazette-official sends

CTRL = re.compile('[\x00-\x08\x0b-\x1f\u200e\u200f\u202a-\u202e\u2066-\u2069]')   # hidden characters split page numbers
PUA = re.compile('[\ue000-\uf8ff]')   # some fonts put these in place of spaces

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
    """booklets of the days a..z, both included; the server refuses long ranges, and swaps day and month unless the date is written year first"""
    out = {}; first = a.isoformat()
    while a <= z:
        b = min(a + datetime.timedelta(7), z + datetime.timedelta(1))
        out.update({x['num']: x for x in ask(PublishDate_from=a.isoformat(), PublishDate_to=b.isoformat())}); a = b
        if b > z: break
    return [x for x in out.values() if first <= x['date'] <= z.isoformat()]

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
    head, ps = json.loads(f.read_text('utf-8')); return [[PUA.sub(' ', l) for l in x] for x in head], [PUA.sub(' ', x) for x in ps]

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
    if re.search(r'(כפיפות|שינוי) ל\S*( מ\S*)*[ :]*$', before) and not re.search(r'(אישור|לאשר|אושר).{0,45}$', before): return -1   # named only as related to another plan
    w = re.findall(r'(אישור|אי?שר[הו]|אישרתי|אושר|לאשר)|(הפקד|הכנת|לדחות|דחיי?ת|ביטול)', before[-170:])
    return 0 if not w else 1 if w[-1][0] else -1

def look(num, ps):
    """pages that name the plan, and whether the words around it speak of an approval"""
    parts = re.sub(r'[\s"\'״׳]', '', num).split('/'); nums = [p for p in parts if p.isdigit()]; words = [p for p in parts if not p.isdigit()]
    if len(parts) == 1: rx, words = [re.escape(parts[0])], []
    elif not words:
        rx = ['/'.join(q) for q in (parts, parts[::-1])]
        if len(parts) == 4:   # "plan 101/02/3, change no. 30" stands for 30/3/02/101
            for q in (parts, parts[::-1]): rx += ['/'.join(o) + r'[ ,.]{1,4}שינוי מס ?[ .:]{0,3}' + q[-1] for o in (q[:-1], q[:-1][::-1])]
    elif len(nums) == 1 and len(parts) == 2: rx, words = ['/'.join(q) for q in (parts, parts[::-1])], []
    else:   # letters drift around the digits when Hebrew and numbers mix: match the digits in order, then ask for the letters beside them
        if len(nums) < 2: return []
        rx = [r'[/,א-ת ]{1,8}'.join(q) for q in (nums, nums[::-1])]
    rx = re.compile(r'(?<![\d/\-])(?:' + '|'.join(rx) + r')(?![\d\-]|/\d|/[א-ת])' if not words else r'(?<!\d)(?<!\d/)(?:' + '|'.join(rx) + r')(?!\d|/\d)')
    hits = []
    for i, t in enumerate(ps):
        c = re.sub(r'\s*([/\-])\s*', r'\1', re.sub(r'[ \t]+', ' ', re.sub(r'["\'״׳]', ' ', t)))
        for m in rx.finditer(c):
            if all(re.search(r'(?<![א-ת])' + w + r'(?![א-ת])', c[max(0, m.start() - 6):m.end() + 6]) for w in words): hits.append((i, approval(re.sub(r'\s+', ' ', c[max(0, m.start() - 400):m.start()]))))
    return hits

def main():
    plans, cache, out = json.load(open(sys.argv[1])), pathlib.Path(sys.argv[2]), {}
    n0 = [0]
    def find(n, d, B, near):
        """best page among booklets, nearest day first; away from the plan's own date only an approval notice counts"""
        D = datetime.date.fromisoformat(d)
        for b in sorted(B, key=lambda b: abs((datetime.date.fromisoformat(b['date']) - D).days)):
            heads, ps = pages(b, cache); H = [(-k, i) for i, k in look(n, ps) if k == 1 or (k == 0 and not near and d < '2010')]
            if not H: continue
            bad, i = min(H); o = printed(heads)
            return [int(re.match(r'\d+', b['num'])[0]), None if o is None else o + i, '/'.join(reversed(b['date'].split('-'))), int(bad == -1)]
    def one(p):
        n, d = p; D = datetime.date.fromisoformat(d); T = datetime.timedelta
        n0[0] += 1
        if n0[0] % 50 == 0: print(n0[0], 'of', len(plans), 'plans,', len(out), 'found', flush=True)
        try:
            plan_day = lambda B: [b for b in B if not b['toc'] or re.search('תכנון|תו?כנית', b['toc'])]
            v = find(n, d, cached(cache / 'day' / (d + '.json'), lambda: between(D, D)), False)
            if not v and re.fullmatch(r'\d{3}-\d{7}', n):   # numbers with slashes make the server's own text search time out
                v = find(n, d, [b for b in cached(cache / 'text' / (n + '.json'), lambda: ask(SearchText=n)) if abs((datetime.date.fromisoformat(b['date']) - D).days) < 400], True)
            elif not v and DAYS and d >= '1995':   # older scans are rarely readable
                v = find(n, d, plan_day(cached(cache / 'near' / (d + '.json'), lambda: between(D - T(DAYS), D + T(DAYS)))), True)
            if v: out[n] = v
        except Exception as e: print('FAIL', n, d, str(e)[:80], flush=True)
    with ThreadPoolExecutor(5) as ex: list(ex.map(one, sorted(plans, key=lambda p: p[1])))
    json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False); print(len(plans), 'plans,', len(out), 'found')

if __name__ == '__main__': main()
