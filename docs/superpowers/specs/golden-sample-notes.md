# Golden-sample findings (Dec 28, pre-build; sample at ~/Developer/kaggle/data-raw/golden-labelled.json)

100 stratified candidate pairs labelled with reasons: 52 match, 39 no, 9 uncertain. Implications binding on Task 3 (normalizer) and Task 6 (matcher):

1. Do NOT strip CO, CORP/CORPORATION, ASSN/ASSOCIATION when the remainder is short or generic: "California Land Title Co" vs "California Land Title Association" and "WORLD CORPORATION" vs "WORLD INC" were conflated. Rule: strip only INC/INCORPORATED/LLC/LTD always; strip CO/CORP/ASSN/ASSOCIATION only when the remaining name still has >= 3 tokens, and never treat two names as equal when they differed only in these type-bearing suffixes.
2. "Unique name statewide, no place agreement" ran ~50-60% precision in the sample. It cannot be Tier 2 on its own. Keep it only with extra evidence (distinctive name of >= 3 tokens AND no suffix-stripping involved), else demote to Tier 3 "possible".
3. For-profit twins: SDG&E, Urban Compass (Compass Inc), Tenet hospitals appear in EO BMF via affiliated exempt trusts or stale entries. Guard: when the SCO owner name equals a known operating company that is itself the HOLDER of other records, or the IRS entry is subsection 501(c)(9)/(c)(4) benefit-trust-like while the owner looks like the operating company, cap at Tier 3 with a caution note.
4. Government names (City of X, X County, X Superior Court) match charity look-alikes: never match an owner whose name starts with CITY OF / COUNTY OF / exact "X COUNTY" / courts to a nonprofit unless tokens match exactly including the type words.
5. PO-box zips (90084, 90009, 90075...) make zip disagreement weak evidence within the same city: same-city-different-zip stays Tier 1 only when the name is unambiguous (single EIN statewide).
6. The 9 "uncertain" pairs are the hand-check targets against ucpi.sco.ca.gov during Task 11.
