# Video script (under 3 minutes)

> DRAFT for Nishchay's review. Target: ~2:45 at a spoken ~140 wpm. Narration below is ~420 words; pause a beat between scenes. All narration is Nishchay's voice (recorded or live). No third-party trademarks, logos or music. Every screen capture marked **[CAPTURE: ...]** must be recorded by Nishchay from the live site; use the production URL if deployed, otherwise the preview URL.

## Shot list

### 1. Cold open: the hero number (0:00-0:20)

**[CAPTURE: homepage, slow zoom on the hero figure]**

> The State of California is holding about sixteen point nine million dollars that appears to match nearly seven thousand nonprofits. Food pantries, rescue missions, clinics. Most of them have no idea. This is Owed to Good: a free site that tells them.

### 2. The problem, one breath (0:20-0:45)

**[CAPTURE: the official State Controller unclaimed-property search page, then cut back to the app's stats page]**

> Every state publishes unclaimed property records and waits for owners to search. People search their own names. Nonprofits don't; nobody at a volunteer-run pantry is hunting for a twenty-year-old refund check. Illinois once cross-checked its list by hand and returned a hundred thousand dollars to 86 food pantries. I automated that, for all of California.

### 3. The search demo on a real pantry (0:45-1:25)

**[CAPTURE: type "Santee Food Bank" into the search box; land on its org page; hover the match showing the rule that fired and the official record fields]**

> Here's a real one. The Santee Food Bank. Two hundred eighty-seven dollars, matched on an exact name and the exact address on its IRS filing. Every match shows the state's own record, the rule that matched it, and the tier of confidence. Nothing is hidden, and no AI judges anyone: the matching is deterministic, and every row links to the official record on the State Controller's site.

### 4. The packet (1:25-1:45)

**[CAPTURE: click "claim packet" on San Diego Rescue Mission's page; show the printable one-pager, then the print preview]**

> One click prints a claim packet: every property, the documents the state needs, and the official claim link. The San Diego Rescue Mission's packet lists one thousand eight hundred eighty-three dollars and eighty-seven cents in possible matches across six records, one of them verified against the Mission's own IRS address.

### 5. The honesty beat (1:45-2:15)

**[CAPTURE: methodology page; scroll to the hand-check table in the repo]**

> We hand-verified 24 matches against official records. Our strongest tier scored zero wrong out of twelve. The hand-check also proved two match paths too weak, so we demoted a thousand and fifty-one matches and deleted one and a half million dollars from our own headline. When a site tells people money is theirs, shrinking the number is the feature.

### 6. What's next (2:15-2:35)

**[CAPTURE: slow pan over the stats page, then back to the hero]**

> This is week one. Next: every state that publishes its records, continuous monitoring so new money gets matched the week it appears, and better claim help for the smallest organizations. And it's already real: three San Diego pantries heard from us this week.

### 7. The close (2:35-2:55)

**[CAPTURE: homepage with the "not affiliated with the State of California" banner visible; end card with the URL]**

> Built on AWS Amplify, scaffolded with the AWS Agent Toolkit Amplify skill, running cost roughly zero, free forever, no accounts, no fees. Some of that money may be theirs. Owed to Good shows them where to look. Link below.

**[END CARD: https://owed-to-good.amplify.app and the repo URL, white on dark, 5 seconds]**

---

## Video description (paste exactly; hashtag must be FIRST)

```
#AWSAmplifyCompetition

Owed to Good finds the unclaimed money California is holding for its nonprofits: $16.9 million in strong and probable matches for 6,947 organizations, matched from 15.3 million public state records against the IRS exempt-organization list. Free forever, no accounts, no fees, not affiliated with the State of California. Every match shows the official record and links the state's own claim page. Built for the AWS Amplify Your Ideas hackathon (Social Good) on AWS Amplify Gen 3, scaffolded with the AWS Agent Toolkit Amplify skill. Running cost: about $0.

App: https://owed-to-good.amplify.app
Repo: <REPO_URL>
```

---

## Recording checklist for Nishchay

- [ ] Record all six captures from the live site at final data (post any production deploy, pre-freeze).
- [ ] Verify the Santee Food Bank and San Diego Rescue Mission pages render the amounts quoted above before recording; if data changed, update the narration numbers to match the live site exactly.
- [ ] Record narration at a calm pace; a full read-through should land near 2:40. Hard ceiling 2:59.
- [ ] No music, or only music you own outright. No third-party marks on screen (crop the browser chrome or use a clean profile).
- [ ] Export, upload, set the description above with #AWSAmplifyCompetition as the first line.
