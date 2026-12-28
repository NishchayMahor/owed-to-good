# Run 1: full pipeline on real data

**This is a local publish via FileDataClient; live Gen 3 backend pending aws login.** Nothing has been deployed, and `migrations/` has not been applied to any cloud database.

- Date: 2026-12-28
- Command: `npx tsx pipeline/src/run.ts --sco-dir ../data-raw/sco --eo ../data-raw/irs/eo_ca.csv --out ../data-raw/publish-run-1 --no-tier3` (with `NODE_OPTIONS=--max-old-space-size=8192`)
- Runtime: 136 s, about 464 MB peak resident memory
- Output (outside the repository): `orgs.json`, `matches.json`, `stats.json`

## Similar-name matching was off (`--no-tier3`)

The similar-name scan compares each record without an exact name against the whole index. It measured about 107 ms per record on a 500-record sample, or about 19 days for the full files. No "Similar name and matching address" matches are in this run. Tier 3 matches that come from an exact name are included.

## Input files

| File | sha256 (checked against `data-raw/manifest.sha256`) |
|---|---|
| `sco/03_From_100_To_Below_500.zip` | `ef393a8c29d154246375b3c804f9585357e1b2240e486dacebe0de576db5201c` |
| `sco/04_From_500_To_Beyond.zip` | `1716d307e68f4200e41808f596122b1d750a46e82d02c2527f8ec3a900218d0f` |
| `irs/eo_ca.csv` | `69543ad800c718db67bc168ccdb8209d8972efd7186fc821279eb1c771975e56` |

## Counts

| Measure | Value |
|---|---|
| SCO owner records read | 15,302,298 |
| Rejected rows (SCO, EO BMF) | 0, 0 |
| Matched owner lines | 23,203 |
| Organization rows | 9,815 |
| Match rows (one per propertyId and ein) | 23,187 |
| Tier 1 / 2 / 3 match rows | 10,064 / 6,938 / 6,185 |
| holderLikeCount | 112 |
| Stats.orgCount (without holderLike) | 9,703 |
| Stats.totalDollars (without holderLike) | $24,544,050.65 |

A second run into the same folder wrote 0 rows and skipped all 33,002.

## Read before quoting the total

`totalDollars` includes every tier. Of the $24,544,050.65:

| Tier | Dollars |
|---|---|
| 1 (strong) | $12,669,163.28 |
| 2 (likely) | $5,726,799.86 |
| 3 (possible, verify yourself) | $6,148,087.51 |

Spot checks found likely false matches:

- **WORLD INC** (#10 below, Tier 3): the owner is in Yucaipa, the organization in Los Angeles, and only a one-word name agrees.
- **COMMUNITY MEDICAL CENTERS INC** (Stockton): some Tier 2 rows have Fresno and San Francisco addresses, matched only because the name is unique statewide in EO BMF. These may belong to a different organization.

## Top 10 organizations by total

| # | Organization | City | Total | holderLike | Tier 1/2/3 |
|---|---|---|---|---|---|
| 1 | EL CAMINO HOSPITAL | MOUNTAIN VIEW | $1,610,691.61 | false | 32/18/0 |
| 2 | SAN DIEGO COUNTY CREDIT UNION | SAN DIEGO | $729,825.82 | true | 39/289/0 |
| 3 | KAISER FOUNDATION HEALTH PLAN INC | OAKLAND | $523,589.15 | true | 56/170/0 |
| 4 | USC CARE MEDICAL GROUP INC | LOS ANGELES | $449,564.86 | false | 110/5/0 |
| 5 | UNIVERSITY OF SOUTHERN CALIFORNIA | LOS ANGELES | $426,562.77 | true | 200/48/0 |
| 6 | COMMUNITY MEDICAL CENTERS INC | STOCKTON | $316,638.67 | false | 2/6/0 |
| 7 | MISSION PREPARATORY | SAN FRANCISCO | $252,721.90 | false | 1/0/0 |
| 8 | KAISER FOUNDATION HOSPITALS | OAKLAND | $251,271.57 | false | 9/149/0 |
| 9 | CONSUMER MOTOR VEHICLE RECOVERY CORP | SAN RAFAEL | $241,434.35 | false | 1/0/0 |
| 10 | WORLD INC | LOS ANGELES | $223,808.77 | false | 1/0/10 |

## 20 largest holderLike organizations (needs human review)

These are left out of `totalDollars`, `orgCount`, city and NTEE totals. Their rows are still published, flagged. All 112 flagged totals add up to $5,034,366.52.

| # | Organization | Total |
|---|---|---|
| 1 | SAN DIEGO COUNTY CREDIT UNION | $729,825.82 |
| 2 | KAISER FOUNDATION HEALTH PLAN INC | $523,589.15 |
| 3 | UNIVERSITY OF SOUTHERN CALIFORNIA | $426,562.77 |
| 4 | CEDARS-SINAI MEDICAL CENTER | $221,002.73 |
| 5 | MEMORIALCARE MEDICAL FOUNDATION | $200,750.65 |
| 6 | THE GOLDEN 1 CREDIT UNION | $162,685.49 |
| 7 | SCRIPPS HEALTH | $158,199.21 |
| 8 | UNIVERSITY OF SAN DIEGO | $147,964.83 |
| 9 | PATELCO CREDIT UNION | $142,506.52 |
| 10 | LOMA LINDA UNIVERSITY | $125,447.03 |
| 11 | SUTTER BAY HOSPITALS | $121,555.33 |
| 12 | JOHN MUIR HEALTH | $114,694.72 |
| 13 | SHARP HEALTH PLAN | $112,515.51 |
| 14 | DELTA DENTAL OF CALIFORNIA | $105,743.31 |
| 15 | SUTTER HEALTH | $102,864.16 |
| 16 | TRAVIS CREDIT UNION | $100,045.59 |
| 17 | UNITED WAY INC | $99,722.58 |
| 18 | SAFE CREDIT UNION | $87,549.50 |
| 19 | EISENHOWER MEDICAL CENTER | $70,157.82 |
| 20 | SANTA BARBARA COTTAGE HOSPITAL | $69,514.39 |
