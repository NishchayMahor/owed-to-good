# Run 2 — after the city-only Tier-1 guard (commit 12d2b73)

Same inputs and flags as run 1 (see run-1.md; --no-tier3; local publish via FileDataClient; live Gen 3 backend pending aws login). Rerun by the controller on Dec 28, 2026 to refresh fixtures.

- Records read: 15,302,298 (0 rejects); runtime 92 s.
- totalDollars unchanged: $24,544,050.65; orgs 9,703 clean + 112 holderLike.
- Effect of the guard: 836 match rows rewritten, 466 org rows re-tiered; dollars moved from Tier 1 to Tier 2 (see stats.json dollarsByTier for the current split). Demotion-only: no new strong matches.
- dollarsByTier: Tier 1 $11310021.16 / Tier 2 $7085941.98 / Tier 3 $6148087.51

## Live publish (Dec 28, 2026, preview environment)

This replaces the "backend pending" note above: the run below wrote to the live Gen 3 backend.

- Command: `npx tsx pipeline/src/run.ts --sco-dir ../data-raw/sco --eo ../data-raw/irs/eo_ca.csv --out ../data-raw/publish-run-1 --no-tier3 --db`, with `OTG_DB_URI` set from `aws amplifygen3 db token --env preview` (not recorded).
- Records read: 15,302,298 (0 rejects); runtime 149 s. Database report: 9,815 orgs and 23,187 matches written, 0 skipped. File artifacts: 0 written, 33,002 skipped (same data).

Verified with `aws amplifygen3 db query --env preview`:

| Table or value | Live |
|---|---|
| `org` rows | 9,815 |
| `match` rows | 23,187 |
| `stat` rows | 1 |
| `stat.total_dollars` | 24,544,050.65 |
| `stat.org_count` / `holder_like_count` | 9,703 / 112 |
| `stat.dollars_by_tier` 1 / 2 / 3 | 11,310,021.16 / 7,085,941.98 / 6,148,087.51 |
| `match` rows by tier 1 / 2 / 3 | 9,228 / 7,774 / 6,185 |
| `auth."user"` rows | 0 |

Access checks:

- `db lint --env preview`: 0 findings (plpgsql function checks skipped, extension not installed).
- Writes log in as `amplify_admin`, the table owner.
- With the publishable key: reading `stat` answers 200; inserting into `org` and deleting from `match` answer 401 (`42501`); sign-up answers `EMAIL_PASSWORD_SIGN_UP_DISABLED`.

Deployment `cggicu3rzd` (commit `1bbb945`), https://preview-e4e3--owed-to-good.amplify.app:

| Path | Result |
|---|---|
| `/` | 200; hero $18,395,963 for 7,480 nonprofits (Tier 1 + 2), plus $6,148,088 possible |
| `/stats` | 200; same figures |
| `/org/200103575` | 200; OPERATION GRATITUDE INC, $6,869.84, 5 properties |
| `/org/20-0103575/packet` | 200 |
| `/methodology` | 200 |
| `/api/orgs` | 200; 9,815 orgs, 1.19 MB, 2.1 s on first load |
| `/org/000000000` | 404 |

Production has not been deployed.

Hand-check completed 2026-12-28: see accuracy-table.md.

# Run 3 — post-hand-check demotions (commit d3de96b)

Hand-verification (accuracy-table.md, Dec 28, 2026) confirmed false Tier-2 matches on the city-agreement path; the fix demotes every non-distinctive name (fewer than 3 tokens, type-suffix-trimmed, or congregation-style — the same guard the city-only Tier-1 rule uses) from Tier 2 to Tier 3 on both the city-agreement and unique-statewide paths. Same inputs and flags as run 2.

- Records read: 15,302,298 (0 rejects); runtime 107 s local, 102 s with `--db`.
- Totals unchanged: $24,544,050.65; orgs 9,703 clean + 112 holderLike; 23,187 match rows.
- **Matches moved Tier 2 → Tier 3: 1,051** (verified by per-property/EIN diff against the run-2 snapshot; no other row changed, Tier 1 untouched at 9,228).
- Match rows by tier 1 / 2 / 3: 9,228 / 6,723 / 7,236 (was 9,228 / 7,774 / 6,185).
- dollarsByTier: Tier 1 $11,310,021.16 / Tier 2 $5,564,848.19 / Tier 3 $7,669,181.30.
- strongOrgCount (orgs with a Tier 1/2 match, holder-like excluded): 6,947 (was 7,480).
- Golden gate unchanged and passing: Tier 1 precision 31/31 (100%), Tier 2 precision 6/6 (100%), recall 50/52 (96.2%), no uncertain pair at Tier 1.

## Live publish (Dec 28, 2026, preview environment)

- Command: as run 2's live publish, with absolute paths; `OTG_DB_URI` from `aws amplifygen3 db token --env preview` (not recorded).
- Database report: 630 org rows and 1,051 match rows updated, 31,321 skipped (unchanged); the mass-deletion guard did not fire (tier changes are UPDATEs).
- Verified with `aws amplifygen3 db query --env preview`: match rows by tier 9,228 / 6,723 / 7,236; `stat.dollars_by_tier` 11,310,021.16 / 5,564,848.19 / 7,669,181.30; totals and org counts unchanged.
