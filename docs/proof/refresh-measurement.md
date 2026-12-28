# Weekly refresh: measured local run

A scheduled function is not used because Amplify Gen 3 has no serverless or scheduled functions (no cron), so the refresh is operator-run: see [`scripts/refresh.md`](../../scripts/refresh.md).

Measured Dec 28, 2026 on an Apple M4 Mac with 24 GB of memory, Node 24.11.0:

```bash
/usr/bin/time -l npx tsx pipeline/src/run.ts --sco-dir ../data-raw/sco --eo ../data-raw/irs/eo_ca.csv --out <empty scratch dir> --no-tier3
```

| Measure | Value |
|---|---|
| Wall time | 53.93 s |
| Peak RSS (maximum resident set size) | 418,136,064 bytes (≈418 MB, rounded) |
| SCO records read | 15,302,298 (0 rejects) |
| Org rows / match rows written | 9,815 / 23,187 |
| Total dollars (without holder-like orgs) | $24,544,050.65 |

The input files matched `data-raw/manifest.sha256`. The time does not include downloading the files or publishing to the database (the one recorded run with `--db` took 149 s; see [run-2.md](run-2.md)).
