# Hand-check accuracy table (Task 11)

**Date:** 2026-12-28.
**Method:** Each match was verified by the project team against the SCO's published unclaimed-property record files (the same official records claimit.ca.gov serves; the state site gates automated search behind a bot-check and hides amounts, so the published CSVs were used instead). For every match we pulled the full official row (owner name, all address fields, holder, property type), the organization's IRS Business Master File row (EIN, address), and researched the organization's public footprint (official sites, directories, news). Verdicts:

- **CORRECT** — evidence ties the owner to the organization (address-grade tie, or a globally distinctive name whose footprint fits).
- **LIKELY** — consistent, nothing contradicts, but no address-grade tie.
- **WRONG** — evidence contradicts: the owner is a different entity.
- **CANNOT TELL** — evidence neither ties nor rules out.

## ⚠ Matcher action required

One **Tier-2** verdict is WRONG: property **982059546** (owner "WORLD", 1342 W Adams Blvd, Los Angeles 90007 → matched to WORLD INC, EIN 86-3130966). The matched org's only known address is 8827 Ruthelen St, LA 90047; 1342 W Adams is a historic mansion converted to housing with no entity named "World" ever recorded there, and the property is an insurance-premium refund. The offending path is the **"exact name + city agreement, short name"** Tier-2 rule: a one-word owner name plus city-level agreement in a city the size of Los Angeles is not evidence. Per the standing ruling, this path should be demoted. (Both Tier-3 "WORLD" rows fail too — see below — consistent with run-1's suspicion.)

The second suspect, the **$309,141.15 Tier-1 COMMUNITY MEDICAL CENTERS row, verified CORRECT**: 7210 Murray Dr, Stockton is a documented Community Medical Centers Inc. practice/administrative site (multiple provider directories and NPI records list CMC Inc. at 7210 Murray Dr, Stockton 95210, phone 209-373-2800).

## The 24 selected matches

| # | Tier | Property ID | Owner (SCO) | Matched org (EIN) | Amount | Verdict | Decisive evidence (source) |
|---|---|---|---|---|---|---|---|
| 1 | 1 | 1018084407 | COMMUNITY MEDICAL CENTERS INC, PO Box 779, Stockton 95201 | COMMUNITY MEDICAL CENTERS INC (94-2437106) | $115.27 | CORRECT | SCO address is exactly the IRS BMF address, PO Box 779, Stockton 95201 (SCO CSV + IRS eo_ca). |
| 2 | 1 | 1073449338 | COMMUNITY MEDICAL CENTERS INC, 7210 Murray Dr, Stockton 95210 | COMMUNITY MEDICAL CENTERS INC (94-2437106) | $309,141.15 | CORRECT | 7210 Murray Dr Stockton is a documented CMC Inc. practice/admin site (WebMD/NPI/MapQuest directories, 209-373-2800). |
| 3 | 1 | 1009167310 | SANTEE FOOD BANK, PO Box 712054, Santee 92072 | SANTEE FOOD BANK (33-0498557) | $287.22 | CORRECT | SCO PO Box 712054, Santee 92072 is exactly the IRS BMF address (SCO CSV + IRS eo_ca). |
| 4 | 1 | 1041128299 | SAN DIEGO RESCUE MISSION, 120 Elm St, San Diego 92101 | SAN DIEGO RESCUE MISSION INC (95-1874073) | $171.16 | CORRECT | 120 Elm St, San Diego 92101 is exactly the IRS BMF address (SCO CSV + IRS eo_ca). |
| 5 | 1 | 1042840197 | SAN DIEGO RESCUE MISSION, "93 RCF SNDG SNDG WAY", San Diego 92105 | SAN DIEGO RESCUE MISSION INC (95-1874073) | $164.74 | LIKELY | Name is statewide-distinctive and city matches, but the street address is garbled holder data, so no address-grade tie (SCO CSV). |
| 6 | 1 | 1047349058 | SAN DIEGO RESCUE MISSION, PO Box 80427, San Diego 92138 | SAN DIEGO RESCUE MISSION INC (95-1874073) | $500.00 | CORRECT | The same official record's co-owner (an individual) is listed at 120 Elm St, San Diego 92101 — the Mission's IRS address (SCO CSV full row). |
| 7 | 1 | 1072893060 | EISENHOWER MEDICAL CENTER, 39000 Bob Hope Drive, Rancho Mirage 92270 | EISENHOWER MEDICAL CENTER (95-6130458) | $6,024.00 | CORRECT | SCO address (Accounts Payable, 39000 Bob Hope Dr) is exactly the IRS BMF address (SCO CSV + IRS eo_ca). |
| 8 | 1 | 1021348401 | EDUCATION IN MOTION INC, 320 N Halstead St Ste 210, Pasadena 91107 | EDUCATION IN MOTION (20-2430107) | $7,559.72 | CORRECT | SCO street, suite, city and ZIP are exactly the IRS BMF address (SCO CSV + IRS eo_ca). |
| 9 | 1 | 1009089977 | AMERICAN FILM INSTITUTE, 2021 North Western Ave, Los Angeles 90027 | AMERICAN FILM INSTITUTE INC (52-6072925) | $7,697.87 | CORRECT | SCO address is exactly the IRS BMF address, 2021 N Western Ave 90027 — AFI's famous campus (SCO CSV + IRS eo_ca). |
| 10 | 1 | 988313865 | JERRY RICE 127 FOUNDATION, 2 Brittany Meadows, "Altherton" 94027 | JERRY RICE 127 FOUNDATION (94-3214482) | $10,000.00 | CORRECT | Globally unique foundation name; ZIP 94027 equals the IRS BMF ZIP and Atherton is Jerry Rice's documented home town (IRS eo_ca; press on the 127 Foundation). |
| 11 | 1 | 1034487711 | 100 BLACK MEN OF THE BAY AREA INC., 1632 12th Street, Oakland 94607 | 100 BLACK MEN OF THE BAY AREA INC (94-3065997) | $12,826.20 | CORRECT | Unique name; the org's own Idealist listing gives 1638 12th St, Oakland 94607 — same block and ZIP as the SCO row (Idealist directory). |
| 12 | 1 | 1033226215 | T H E CLINIC INC, 3834 S Western Ave, Los Angeles 90062 | T H E CLINIC INC (23-7351622) | $19,367.50 | CORRECT | SCO address is exactly the IRS BMF address (SCO CSV + IRS eo_ca). |
| 13 | 2 | 982059546 | WORLD, 1342 W Adams Blvd, Los Angeles 90007 | WORLD INC (86-3130966) | $128.00 | **WRONG** | WORLD INC's only known address is 8827 Ruthelen St, LA 90047; 1342 W Adams is a historic residence converted to housing with no "World" entity on record, and the property is an insurance-premium refund (IRS eo_ca; West Adams Heritage/LA planning records). |
| 14 | 2 | 1044139157 | COMMUNITY MEDICAL CENTERS, PO Box 39000 Dept 33414, San Francisco 94139 | COMMUNITY MEDICAL CENTERS INC, Stockton (94-2437106) | $949.69 | CANNOT TELL | PO Box 39000 SF 94139 is a shared bank lockbox used by many health systems, and Fresno's Community Hospitals of Central California does business as "Community Medical Centers" — the exact owner name — so the "only one statewide" premise fails (NorthBay claims page shows the shared lockbox; Fresno CMC dba per its audited filings). |
| 15 | 2 | 1006641231 | FALLBROOK FOOD PANTRY (no address on record) | FALLBROOK FOOD PANTRY (33-0491216) | $1,000.00 | LIKELY | Distinctive name, the only such org statewide, and a cashier's check from a Southern California bank is consistent; no address on the official row to tie (SCO CSV). |
| 16 | 2 | 1021954201 | SAN DIEGO RESCUE MISSION, 1860 NW 122nd Terrace, "Pembroke Pines" 33026 | SAN DIEGO RESCUE MISSION INC (95-1874073) | $447.97 | LIKELY | Distinctive statewide-unique name and the same holder (Compass Group) also owes the verified Mission at 120 Elm St; the Florida-style address on this row is a holder data anomaly (recorded with OWNER_STATE "CA"), not evidence of another San Diego Rescue Mission (SCO CSV). |
| 17 | 2 | 1032998606 | FAMILY CHRISTIAN CATHEDRAL (no address; individual co-owner) | FAMILY CHRISTIAN CATHEDRAL (94-3060264) | $9,000.00 | LIKELY | The only church of this name found is at 645 W Arbor Vitae St, Inglewood — the IRS address — but the official row carries no address for the church owner (churcheslist.com directory; IRS eo_ca). |
| 18 | 2 | 1024457861 | EL LIRIO DE LOS VALLES, 3085 Porter Ln, Ventura 93003 | EL LIRIO DE LOS VALLES (95-4688607) | $27,200.80 | CANNOT TELL | The IRS org is in San Fernando; the account is in Ventura and its co-owner is a Ventura church ("Iglesia de Jesus Cristo de Nuevo…"), and "Lirio de los Valles" is a common Hispanic congregation name, so this may be a different, unregistered congregation (SCO CSV; IRS eo_ca; no public footprint ties the San Fernando org to Ventura). |
| 19 | 2 | 1022245444 | SAN DIEGO COUNTY CREDIT UNION (co-owner: an individual) | SAN DIEGO COUNTY CREDIT UNION (95-1184903) | $10,000.00 | CORRECT | The holder is SDCCU itself at 6545 Sequence Dr — exactly the IRS BMF address — so the entity identity is certain; it is a cashier's check SDCCU issued, co-owned with an individual, and properly holder-flagged (SCO CSV + IRS eo_ca). |
| 20 | 2 | 999708066 | UNITED WAY INCORPORATED, c/o [name removed: private individual], 523 W 6th St, Los Angeles 90014 | UNITED WAY INC (95-2274801) | $28,680.56 (475 Prudential shares) | CORRECT | 523 W 6th St, LA 90014 is a documented United Way of Greater Los Angeles office address, and "United Way Inc" (EIN 95-2274801) is UWGLA's legal name (ccrcca.org and MapQuest directory listings; Benevity cause record 840-952274801). |
| 21 | 2 | 1022245125 | SAN DIEGO COUNTY CREDIT UNION (co-owner: an individual) | SAN DIEGO COUNTY CREDIT UNION (95-1184903) | $67,768.21 | CORRECT | Same as #19: SDCCU is both named owner and holder at its exact IRS address; self-issued cashier's check with an individual co-owner, properly holder-flagged (SCO CSV + IRS eo_ca). |
| 22 | 2 | 1072890865 | REDLANDS COMMUNITY HOSPITAL (no address on record) | REDLANDS COMMUNITY HOSPITAL (95-1643347) | $8,759.62 | LIKELY | Distinctive statewide-unique hospital name and the holder (UKG, workforce software) is a plausible hospital vendor, but the official row carries no owner address to tie (SCO CSV). |
| 23 | 3 | 1007733610 | WORLD, 15760 Ventura Blvd S, Encino 91436 | WORLD INC (86-3130966) | $683.56 | CANNOT TELL (lean wrong) | A Farmers insurance-premium refund at an Encino office-tower address; no tie whatsoever to WORLD INC at 8827 Ruthelen St, South LA, and no public footprint for the org was found (SCO CSV; IRS eo_ca; web search). |
| 24 | 3 | 995825272 | WORLD, 3143 Thurin Ave, Altadena 91001 | WORLD INC (86-3130966) | $154.42 | **WRONG** | The property type is "MS01: WAGES, PAYROLL, SALARIES" from The Home Depot at a residential Altadena address — wages are owed to a person (surname World), never to a nonprofit (SCO CSV full row). |

### Verdict summary by tier

| Tier | Correct | Likely | Wrong | Cannot tell | N |
|---|---|---|---|---|---|
| Tier 1 | 11 | 1 | 0 | 0 | 12 |
| Tier 2 | 3 | 4 | 1 | 2 | 10 |
| Tier 3 | 0 | 0 | 1 | 1 | 2 |

Headline: **every Tier-1 verdict is CORRECT or LIKELY (0 wrong of 12)**. Tier 2 is weaker: 7 of 10 hold up, 1 is wrong (the short-name city-agreement path), 2 cannot be verified either way. Both Tier-3 "possible match" rows failed or could not be verified, which is what Tier 3's own label says to expect.

## The 9 "uncertain" golden pairs

| ID | Owner (SCO) | Candidate org(s) | Verdict | Decisive evidence (source) |
|---|---|---|---|---|
| t1-13 | SIGMA NU FRATERNITY, 660 W 28th St, LA 90007 | 3 Sigma Nu EINs, all registered in 90024 | CANNOT TELL | 660 W 28th St is the USC Sigma Nu chapter house (press reports), but all three candidate EINs are registered in Westwood (UCLA side); no way to tell which chapter entity, if any, is the owner. |
| t2a-1 | UNITED CHURCH OF RELIGIOUS SCIENCE, PO Box 75127, LA 90075 | 3+ UCRS EINs in LA | CANNOT TELL | The denomination was LA-headquartered so the owner is plausibly one of them, but PO-box ZIPs all differ and nothing picks an EIN. |
| t2a-5 | TROJAN SIG FOUNDATION INC, 430 S Fuller Ave, LA 90076 | 2 Trojan Sig Foundation EINs (90024) | LIKELY | The name is unique to one USC house-corporation lineage, so the entity reference is clear; which of the two EINs (predecessor/successor) holds it is unresolved. |
| t2u-4 | NEW LIFE FULL GOSPEL CHURCH, 1935 Wallgrove Ave, LA 90066 | NEW LIFE FULL GOSPEL CHURCH, Oroville (68-0007590) | WRONG | A generic church name at a West-LA street address; the sole IRS entity is 400 miles away in Oroville — different congregation (SCO CSV; IRS eo_ca). |
| t2u-8 | GOOD NEWS COMMUNITY CHURCH, 1335 E Harvard St Apt 101, Glendale 91205 | GOOD NEWS COMMUNITY CHURCH, Los Altos (20-2189774) | WRONG | Generic church name at a Glendale apartment address; the sole IRS entity is in Los Altos, 300+ miles away (SCO CSV; IRS eo_ca). |
| t2u-17 | CALIFORNIA INSTITUTE, 162 Hickory St, San Francisco 94102 | CALIFORNIA INSTITUTE, Sacramento (39-2193299, NTEE B05) | CANNOT TELL (lean wrong) | Generic two-word name at an SF residential street vs a Sacramento education org; no tie and no contradiction beyond distance. |
| t2u-19 | EQUAL ACCESS CORP, 860 Camp Rd, Encino 91436 | EQUAL ACCESS INC, Redlands (99-4941926, NTEE A12) | WRONG | The owner is a BellSouth-era "Corp" in Encino; the candidate is a recently-formed (99- series EIN) Redlands arts org — the entity cannot predate the refund it would have to own (SCO CSV; IRS eo_ca). |
| fuzzy-5 | VICTOR VALLEY COMMUNITY, PO Box 1427, Victorville 92393 | VICTOR VALLEY COMMUNITY CONCERT ASSOCIATION INC (33-0076924) | WRONG | The property is a vendor check from the CAHP Health Benefits Trust — a health-plan payment that fits Victor Valley Community Hospital (or College), not a concert association; the truncated name was over-completed by the fuzzy rule (SCO CSV; HCAI hospital records). |
| fuzzy-10 | TWIN CITIES COMMUNITY HOSPITAL CLIN, 959 Las Tablas Rd B3, Templeton 93465 | TWIN CITIES COMMUNITY HOSPITAL INC (75-2918765) | LIKELY (entity) — with caveat | Same hospital campus, town and ZIP, so the entity reference is likely right; but the hospital was Dallas-based Tenet's **for-profit** until Adventist Health bought it in 2024, so treating this as money owed to a charity is questionable (HCAI; sale coverage, 2024). |

Golden-uncertain tally: 0 correct / 2 likely / 4 wrong / 3 cannot tell — these pairs were labelled "uncertain" precisely because they sit on the matcher's hardest edges, and hand-checking confirms roughly half are bad.

## Holder-flag review: the 20 largest holderLike orgs

The flag excludes these orgs' totals from the headline numbers while still publishing their rows. One-phrase judgment each:

1. **San Diego County Credit Union** — self-holding financial co-op (its own cashier's checks); flag right.
2. **Kaiser Foundation Health Plan Inc** — operating health plan/insurer; flag right.
3. **University of Southern California** — operating university with heavy AP/payee traffic; flag right.
4. **Cedars-Sinai Medical Center** — self-holding operating hospital; flag right.
5. **MemorialCare Medical Foundation** — operating medical-group foundation (provider, not grantmaker); flag right.
6. **The Golden 1 Credit Union** — financial co-op; flag right.
7. **Scripps Health** — operating hospital system; flag right.
8. **University of San Diego** — operating university; flag reasonable.
9. **Patelco Credit Union** — financial co-op; flag right.
10. **Loma Linda University** — operating university/health system; flag right.
11. **Sutter Bay Hospitals** — operating hospital entity; flag right.
12. **John Muir Health** — operating hospital system; flag right.
13. **Sharp Health Plan** — operating insurer; flag right.
14. **Delta Dental of California** — nonprofit dental insurer (operates like a company); flag right.
15. **Sutter Health** — operating hospital system parent; flag right.
16. **Travis Credit Union** — financial co-op; flag right.
17. **United Way Inc** — **genuinely charitable grantmaker; flag looks over-broad** — its verified-correct $28,680.56 Prudential-shares row (match #20 above) is real money owed to a real charity; recommend excluding United Way from the holderLike flag or reviewing its rows individually.
18. **SAFE Credit Union** — financial co-op; flag right.
19. **Eisenhower Medical Center** — self-holding 501(c)(3) hospital; flag right as an operating institution, though its verified-correct Tier-1 row (#7 above) shows it is genuinely owed money too.
20. **Santa Barbara Cottage Hospital** — self-holding operating hospital; flag right.

Net: 19 of 20 flags look right (operating companies, financial co-ops, or self-holding hospitals). One (United Way Inc) looks over-broad and deserves review.

## Sources and caveats

- Official records: California SCO published unclaimed-property record files (03_From_100_To_Below_500.zip, 04_From_500_To_Beyond.zip), full rows by property ID. The state's claimit.ca.gov site serves the same records but gates automated search behind a bot-check and hides amounts, so it was not scraped.
- Org records: IRS Exempt Organizations BMF for California (eo_ca.csv).
- Public footprint: organization websites, provider/NPI directories, church directories, local press, and preservation/planning records, as cited per row.
- Verification was done by the project team against these official records; no verdict was auto-generated.

## Post-fix note (commit d3de96b, Dec 28, 2026)

The matcher ruling above has been applied: the confirmed-wrong Tier-2 row (#13, property 982059546, "WORLD" + Los Angeles city agreement) and its path — plus every other non-distinctive name (fewer than 3 tokens without type-suffix stripping, or congregation-style) on the "exact name + city agreement" and "exact name, the only one statewide" Tier-2 paths — now land at Tier 3. 1,051 matches moved Tier 2 → Tier 3; Tier-1 rules are untouched. The table verdicts above are of the pre-fix run.

Among the 1,051 demotions is hand-check #20 (UNITED WAY INCORPORATED, $28,680.56, verdict CORRECT — a 2-token name picked by city agreement): a true match now shown as "verify yourself", the accepted cost of the conservative rule.
