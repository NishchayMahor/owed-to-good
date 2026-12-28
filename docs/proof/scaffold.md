# Proof: scaffold guided by the Amplify skill

Scaffolded Dec 28, 2026, following the `aws-amplify` skill (`references/getting-started.md`,
`references/core-app.md`): a `create-next-app` Next.js app plus an `amplify.jsonc` whose build
step is the Gen 3 Next.js adapter.

```
$ NEXT_TELEMETRY_DISABLED=1 npx --yes create-next-app@latest owed-to-good --ts --app --eslint --no-tailwind --no-src-dir --no-react-compiler --no-cache-components --empty --no-agents-md --no-agent-feedback --use-npm --skip-install --disable-git --import-alias "@/*" --yes </dev/null
Success! Created owed-to-good

$ aws amplifygen3 create
AWS credentials are invalid or expired. Configure credentials and try again.
Nothing was created: no app, no IAM roles and no amplify.jsonc.
(exit 253)
```

`amplify.jsonc` was therefore written by hand in the format the skill documents.
Still to do after `aws login`: `aws amplifygen3 create`, `aws amplifygen3 deploy`, the Basic plan
cost check, and console screenshots.
