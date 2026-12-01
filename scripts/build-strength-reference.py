"""Build anonymous cohort quantiles from the public-domain OpenPowerlifting archive.
Usage: python scripts/build-strength-reference.py path/to/openpowerlifting-latest.zip
Raw names are used only for per-cohort deduplication; no individual records are shipped.
"""
import csv, io, json, math, pathlib, sys, zipfile, hashlib
from collections import defaultdict

archive = pathlib.Path(sys.argv[1])
age_bands = [(12,17),(18,24),(25,34),(35,44),(45,54),(55,64),(65,79),(80,100)]
groups = defaultdict(dict)
rows = accepted = 0
with zipfile.ZipFile(archive) as z:
    csv_name = next(n for n in z.namelist() if n.endswith('.csv'))
    license_name = next(n for n in z.namelist() if n.lower().endswith('license.txt'))
    license_text = z.read(license_name).decode('utf-8')
    for row in csv.DictReader(io.TextIOWrapper(z.open(csv_name), encoding='utf-8')):
        rows += 1
        if row['Equipment'] != 'Raw' or row.get('Sanctioned') == 'No' or row['Place'] in ('DQ','DD','NS') or row['Date'] < '2015-01-01' or row['Date'] > '2026-12-01':
            continue
        try:
            age, bw = float(row['Age']), float(row['BodyweightKg'])
        except ValueError:
            continue
        band = next((f'{lo}-{hi}' for lo,hi in age_bands if lo <= age < hi+1), None)
        if not band or not math.isfinite(bw) or not 30 <= bw < 250 or row['Sex'] not in ('M','F','Mx'):
            continue
        accepted += 1
        weight_bin = int(bw//10)*10
        for lift, col in [('squat','Best3SquatKg'),('bench','Best3BenchKg'),('deadlift','Best3DeadliftKg')]:
            try: kg = float(row[col])
            except ValueError: continue
            if not math.isfinite(kg) or kg <= 0: continue
            for category in (['all','tested'] if row.get('Tested') == 'Yes' else ['all']):
                key = '|'.join([category,row['Sex'],band,str(weight_bin),lift])
                groups[key][row['Name']] = max(kg,groups[key].get(row['Name'],0))
cohorts = {}
for key, people in groups.items():
    values = sorted(people.values())
    n = len(values)
    if n < 50: continue
    def quantile(p):
        i = (n-1)*p/100
        lo, hi = math.floor(i), math.ceil(i)
        return round(values[lo]+(values[hi]-values[lo])*(i-lo),3)
    cohorts[key] = {'n':n, 'q':[quantile(p) for p in range(1,100)]}
result = {'source':'OpenPowerlifting','archive':csv_name,'snapshotDate':'2026-11-27','revision':'8f6b8c6a','sourceUrl':'https://openpowerlifting.gitlab.io/opl-csv/bulk-csv.html','license':'Public domain','archiveSha256':hashlib.file_digest(archive.open('rb'),'sha256').hexdigest(),'rowsScanned':rows,'eligibleMeetEntries':accepted,'filters':{'from':'2015-01-01','through':'2026-12-01','equipment':'Raw','sanctioned':'not No','excludePlaces':['DQ','DD','NS'],'minimumCohort':50,'weightBinKg':10,'ageBands':age_bands,'deduplication':'Best valid lift per named lifter within each sex/age/bodyweight/category cohort; people may appear in multiple cohorts.'},'cohorts':cohorts}
root = pathlib.Path(__file__).resolve().parent.parent
out = root/'strength-reference.js'
out.write_text('/* Derived anonymous quantiles. See data/strength-reference-notes.md. */\nglobalThis.StrengthReference = '+json.dumps(result,separators=(',',':'))+';\nif (typeof module !== "undefined") module.exports = globalThis.StrengthReference;\n',encoding='utf-8')
(root/'data').mkdir(exist_ok=True)
(root/'data'/'openpowerlifting-LICENSE.txt').write_text(license_text,encoding='utf-8')
print(json.dumps({'csv':csv_name,'rows':rows,'eligible':accepted,'cohorts':len(cohorts),'outputBytes':out.stat().st_size}))
