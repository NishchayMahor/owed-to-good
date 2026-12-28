# Run 2 — after the city-only Tier-1 guard (commit 12d2b73)

Same inputs and flags as run 1 (see run-1.md; --no-tier3; local publish via FileDataClient; live Gen 3 backend pending aws login). Rerun by the controller on Dec 28, 2026 to refresh fixtures.

- Records read: 15,302,298 (0 rejects); runtime 92 s.
- totalDollars unchanged: $24,544,050.65; orgs 9,703 clean + 112 holderLike.
- Effect of the guard: 836 match rows rewritten, 466 org rows re-tiered; dollars moved from Tier 1 to Tier 2 (see stats.json dollarsByTier for the current split). Demotion-only: no new strong matches.
- dollarsByTier: Tier 1 $11310021.16 / Tier 2 $7085941.98 / Tier 3 $6148087.51
