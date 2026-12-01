# Wider exercise strength comparisons

Source: [Gravitus strength standards](https://gravitus.com/strength-standards/), accessed **2026-12-01**. The publisher's [methodology](https://gravitus.com/strength-standards/methodology/) states that its standards are published under Creative Commons Attribution (it does not specify a version). Each bundled exercise retains its exact source URL, computation date where available, category and lifter count. Attribution is visible in every comparison. No guide text, photographs, exercise illustrations or individual records are distributed.

`scripts/build-gym-reference.py` downloads linked public exercise pages with three workers and a per-request pause, caches them outside the checkout, validates their aggregate curves, and emits `gym-reference.js`. Remove the external `gravitus-cache` only when intentionally refreshing the snapshot. The 2026-12-01 snapshot includes **101 exercises**. Four have only a male cohort; missing cohorts are not invented. Several bodyweight, assisted, timed and rehabilitation movements do not have published strength distributions and remain unranked.

## Transformations and interpretation

- Guide `g2-curves` contain 101 percentiles of **equivalent 10-repetition weight in pounds**, not 1RM. Convert them to 1RM by dividing by 0.75 (Brzycki at 10 reps). Select P5/P20/P50/P80/P90/P99 to provide honest reference bands rather than a precise world position. Ties retain their full supported band.
- Working sets use `weight * 36 / (37 - min(reps, 10))`, with no inferred effort and no RIR addition. Sets above 10 reps are explicitly marked as conservative capped estimates. This matches the source's rep cap but may understate capacity, especially because some source lifters supplied effort ratings. These values are separate from the existing Epley history and competition/research estimates.
- The eight published barbell standards additionally have bodyweight rows. Select the nearest published bracket (ties lighter), retain its count and `source` flag, and identify source-modelled rows. Endpoint brackets pool out-of-range bodyweights. Those rows publish P5/P20/P50/P80/P95 only; do not manufacture a P99 or a Diamond threshold.
- Other guide distributions pool bodyweights and ages within each sex category. **No age adjustment exists anywhere in this source.** The app explicitly labels the available factors, rather than applying squat-derived corrections to curls or machines.
- Per-dumbbell conventions are identified by the source input label. Bilateral logging can represent a single dumbbell or the combined pair; the user can change that convention without changing workout records. Left/right logs are already per limb and never halved. Machine totals and single-limb variants cannot be swapped silently.
- Automatic matching uses exact exercise names and curated aliases, with explicit equipment and unilateral checks. Ambiguous movements can be matched manually to one of the published exercises, or marked as having no equivalent. Matches are scoped to gym, exercise/setup, load unit and side, saved with timestamps and merged during cloud sync.
- Machine/cable data combines different equipment designs. The app offers the requested approximate population comparison while retaining separate gym/setup history. It never claims this is a calibrated comparison of a particular stack or machine model.
- Use eligible sets from the last 90 days. Rehabilitation, known reduced range and symptom-aggravating observations are excluded. Recovery can suppress strength targets without deleting earned ranks or logging history. Missing pain is not evidence of recovery.

## Other sources

The existing OpenPowerlifting and published Strength Level research references remain available for standard squat, bench and deadlift. A non-powerlift automatically uses Gravitus even when the selected powerlift reference is competition data. Populations are never blended.

Strength Level's proprietary website tables/models are **not** copied: [its data licensing policy](https://strengthlevel.com/data-licensing) requires permission for integration. FitnessVolt's documented public API was investigated but returned HTTP 403, so no runtime dependency on it was introduced. All new comparisons work offline and send no user measurements to external sources.
