# Owed to Good

A free site that matches California charities, schools and food pantries to unclaimed property held by the California State Controller. Every match shows the official record behind it and a link to the official claim site.

**Status:** in development. The matching pipeline and pages are not built yet.

> Owed to Good is independent and free. It is not affiliated with the State of California. Claims are filed only at the official State Controller site. We never charge a fee, never file claims, and never contact property owners.

## Why

Organizations often don't know that money is being held for them. Illinois' treasurer hand-returned $100k to 86 food pantries.

## Data sources

- California State Controller's Office: unclaimed property records, published weekly as CSV files.
- IRS Exempt Organizations Business Master File (EO BMF), California.

## Develop

Requires Node.js 24.

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
```

## Deploy

Deploys to AWS Amplify Gen 3, configured in `amplify.jsonc`. With AWS credentials (`aws login`):

```bash
aws amplifygen3 create
aws amplifygen3 deploy
```

## Weekly refresh

Currently operator-run (one command); no scheduled compute. Amplify Gen 3 has no scheduled functions, so someone downloads and checks the new files and then runs the one pipeline command that publishes them, following [the runbook](scripts/refresh.md) (`npm run refresh:help` prints it).

## License

[MIT](LICENSE)
