# Strength reference provenance

The app computes approximate reference bands locally. It never uploads workout or profile information to these sources. Logging XP is separate from strength rankings. This file describes the powerlift references; see [Gravitus exercise comparisons](gym-reference-notes.md) for the additional 101-exercise catalog introduced in v24.

## OpenPowerlifting

- Source: [OpenPowerlifting bulk distribution](https://openpowerlifting.gitlab.io/opl-csv/bulk-csv.html), publisher update 2026-11-27, revision `8f6b8c6a`.
- Downloaded archive entry: `openpowerlifting-2026-11-28/openpowerlifting-2026-11-28-8f6b8c6a.csv`. The archive's internal date differs from the distribution-page update date by one day.
- Processed **4,079,444 data rows** (the source's 4,079,445 count includes the header). **1,424,441 meet entries** pass the initial demographic/equipment/date filters; these are not unique people.
- Valid raw lifts from 2015-01-01 through 2026-12-01, sanctioned unless explicitly marked No, excluding DQ/DD/NS. Positive successful Best3 lift values only. Known age 12–100 and bodyweight 30–<250 kg; unknown demographics are excluded.
- Separate all-raw and tested-category cohorts. “Tested” describes an entered category, not proof that an individual was drug tested. Equipment classification reflects the permitted category rather than verified equipment use.
- Age bands: 12–17, 18–24, 25–34, 35–44, 45–54, 55–64, 65–79, 80–100. Approximate half-year ages follow the documented source convention and fall into the containing band. Weight bands are 10 kg, with the lower boundary included.
- Keep each recorded lifter name's best successful lift within each category/sex/age/weight/lift cohort. This limits repeated-meet weighting. A person can occur in multiple cohorts and names are not a perfect identity system.
- At least 50 lifters per cohort; **952 cohorts** shipped. Quantiles P1–P99 use linear interpolation on sorted observations. Equal quantile thresholds show a band, not fabricated precision. Sparse cohorts receive no rank; cohorts are never silently broadened.
- Public domain: the original [license](openpowerlifting-LICENSE.txt) is retained. Only anonymous counts and quantiles are shipped; no lifter names or meet-level rows.
- Rebuild: `python scripts/build-strength-reference.py path/to/openpowerlifting-latest.zip`. The script intentionally pins the analysis cutoff. Update the provenance metadata, cutoff and tests explicitly when refreshing the source. `strength-reference.js` records the archive SHA-256.

## Community research reference

Numeric P20/P50/P80/P90 bodyweight-ratio facts are attributed to [Clark, Latella & van den Hoek (2026)](https://doi.org/10.1186/s13102-026-02195-6), Tables 2–3, based on 74,892 Strength Level submissions. Only reference numbers are used, not article prose, figures or table layout. The in-app source link points to the paper; this is not access to Strength Level's full proprietary database or API.

The community comparison uses the study's age groups and available categories. Multiplying a ratio threshold by current bodyweight is a simple ratio normalization, not perfect body-size adjustment. Broad age bands, self-reporting and selection effects limit interpretation. We do not infer training age, height adjustments or general-population percentiles. Published reference coverage ends at P90; the app does not extrapolate to P99.

## Game rules and estimation

The metal-tier names are app conventions, not labels defined by the datasets. Personal tiers use XP; database tiers use percentile thresholds 0/20/50/80/90/99 and always identify the population. Working-set estimates use 1–10 repetitions with Epley, except a single repetition uses its actual load. No RIR addition, failure test or maximum attempt is required. Current comparisons use the best eligible observation from the last 90 days and the current profile. Changing bodyweight, age or category can change the comparison without a new lift.

Only standard bilateral free-barbell squat, bench press and deadlift can receive these database comparisons, after explicit technique/load confirmation. Machines, other variations, unknown units, reduced range and recorded aggravating symptoms cannot borrow those percentiles. All logged movements can earn setup-specific personal ranks. Recovery restrictions suppress strength milestone prompts without removing earned XP.
