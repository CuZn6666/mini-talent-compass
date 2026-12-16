# Working on Mini Talent Compass

Use Node 24 and the repository-local CLI. Run commands at the repository root with the single npm lockfile. See PROJECT_PLAN.md and README.md for scope and setup.

- Keep domain rules in CDS and CAP handlers. Keep the enrollment projection read-only.
- Preserve the difference between the offline recommendation function and the optional model CLI. Keep tools read-only and profile IDs outside model prompts.
- Use only fictional records and example.com emails. Keep credentials, generated builds, SQLite files and test output outside version control.
- Run the CAP suite against isolated in-memory SQLite. Use `npm run dev:demo` for repeatable manual checks. Avoid redeploying an existing local database without preserving its data.
- Run typecheck, lint, format:check, tests, build and test:built as documented. Recheck the UI with Playwright for workflow changes.
- Update the English README, Chinese guide and AI log when behavior changes. Separate observed results from assumptions and unverified integrations.
- Do not publish, push, or install global tools without an explicit request.
