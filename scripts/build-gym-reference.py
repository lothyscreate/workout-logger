"""Bundle public Gravitus strength-standard aggregates, never workout/person records.

Gravitus licenses its standards under Creative Commons Attribution:
https://gravitus.com/strength-standards/methodology/
Only numeric standards and their provenance are retained. No guide prose/media.
Run from the repository root. Cached source pages live outside the checkout.
"""
import concurrent.futures
import html
import json
from pathlib import Path
import re
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT.parent / 'gravitus-cache'
CACHE.mkdir(exist_ok=True)
BASE = 'https://gravitus.com'


def read(path):
    file = CACHE / (path.strip('/').replace('/', '_') + '.html')
    if file.exists():
        return file.read_text(encoding='utf-8')
    request = urllib.request.Request(BASE + path, headers={'User-Agent': 'WorkoutLogger reference importer (public aggregate standards)'})
    with urllib.request.urlopen(request, timeout=30) as response:
        value = response.read().decode('utf-8')
    file.write_text(value, encoding='utf-8')
    time.sleep(.25)
    return value


def plain(value):
    return html.unescape(re.sub('<[^>]+>', ' ', value)).strip()


def extract(slug):
    source = '/guides/exercises/' + slug + '/'
    page = read(source)
    match = re.search(r'<script id="g2-curves"[^>]*>(.*?)</script>', page, re.S)
    if not match:
        return slug, None
    curves = json.loads(match[1])
    caption = re.search(r'<table class="g2-table g2-lb">.*?<caption>(.*?)</caption>', page, re.S)
    label = re.search(r'<label[^>]+for="g2-where-weight"[^>]*>(.*?)<input', page, re.S)
    if not caption or not label:
        return slug, {'unsupported': 'No identifiable load convention'}
    caption, label = plain(caption[1]), plain(label[1])
    men = re.search(r'([\d,]+) men', caption)
    women = re.search(r'([\d,]+) women', caption)
    computed = re.search(r'computed ([A-Za-z]+ \d+, \d+)', caption)
    if not (men or women) or '10-rep' not in label or 'One-rep max / 10-rep' not in caption:
        return slug, {'unsupported': label, 'caption': caption}
    cohorts = {}
    for sex, key, count in [('M', 'men', men), ('F', 'women', women)]:
        q = curves.get(key)
        if not q or not count:
            continue
        assert len(q) == 101 and all(isinstance(x, (float, int)) and x >= 0 for x in q), slug
        assert all(b >= a for a, b in zip(q, q[1:])), slug
        # Curves describe equivalent 10-rep load in pounds, NOT 1RM or kg.
        cohorts[sex] = {'n': int(count[1].replace(',', '')), 'q10': q}
    basis = 'per-hand' if 'per dumbbell' in label or 'per hand' in label else 'added' if 'added' in label else 'total'
    return slug, {'name': slug.replace('-', ' ').title(), 'url': BASE + source,
                  'computed': computed[1] if computed else None, 'basis': basis,
                  'metric': 'brzycki-10rm', 'cohorts': cohorts}


def main():
    index = read('/guides/exercises/')
    slugs = sorted(set(re.findall(r'href="/guides/exercises/([^/]+)/"', index)))
    slugs = [s for s in slugs if '-vs-' not in s]
    entries, skipped = {}, {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for slug, data in pool.map(extract, slugs):
            if data and 'unsupported' not in data:
                entries[slug] = data
            else:
                skipped[slug] = data
    index = read('/strength-standards/')
    standards = json.loads(re.search(r'id="idx-calculator-data">(.*?)</script>', index, re.S)[1])
    for slug, data in standards.items():
        entry = entries.setdefault(slug, {'name': data['name'], 'basis': 'total', 'metric': 'brzycki-10rm', 'cohorts': {}})
        entry['bodyweightRows'] = {sex: data['standards'][key] for sex, key in [('M', 'male'), ('F', 'female')] if data['standards'].get(key)}
        entry['standardsUrl'] = BASE + '/strength-standards/' + slug + '/'
        entry.setdefault('url', entry['standardsUrl'])
    output = {'source': 'Gravitus', 'accessed': '2026-12-01', 'license': 'Creative Commons Attribution (version not specified by publisher)',
              'licenseUrl': BASE + '/strength-standards/methodology/', 'entries': entries}
    serialized = json.dumps(output, separators=(',', ':'), ensure_ascii=False)
    (ROOT / 'gym-reference.js').write_text('// Gravitus public strength standards. Attribution and modifications: data/gym-reference-notes.md\n(function(root){const data=' + serialized + ';root.GymReference=data;if(typeof module!=="undefined"&&module.exports)module.exports=data;})(globalThis);\n', encoding='utf-8')
    print(json.dumps({'published': len(entries), 'bytes': len(serialized), 'skipped': skipped}))


if __name__ == '__main__':
    main()
