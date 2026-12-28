# Pipeline fixtures

| File | Source |
|---|---|
| `sco-sample.csv` | California State Controller's Office unclaimed property records, weekly file `From_500_To_Beyond_1_of_4.csv` dated Dec 23, 2026 (sco.ca.gov/upd_download_property_records.html) |
| `eobmf-sample.csv` | IRS Exempt Organizations Business Master File extract for California, `eo_ca.csv`, Dec 7, 2026 (irs.gov/pub/irs-soi) |
| `malformed-rows.csv` | Synthetic. SCO header, BOM, four good rows and four broken ones |

The two sample files hold the real header row and 10 unedited public rows each,
chosen so that owners are organizations rather than private individuals.
