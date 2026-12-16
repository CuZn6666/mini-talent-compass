# Mini Talent Compass implementation plan

Independent educational prototype. Work at the repository root.
Use fictional records exclusively and keep the application local.

## Environment and decisions

The empty repository was inspected on macOS arm64 with Node 23.6.0, npm 10.9.2
and Git 2.47.0. Node 23 is end-of-life. Use Node 24 LTS (verified locally
with 24.24.0), CAP runtime and development kit 10.x, @cap-js/sqlite 3.x,
TypeScript 5.9, React 19 and Vite 8. Keep tools local and lock npm dependencies.
See [CAP release guidance](https://cap.cloud.sap/docs/releases/2026/jun26)
and the [Node release table](https://nodejs.org/en/about/previous-releases).

## Delivery order and acceptance checks

1. **Core backend.** Create the CAP model, three projections, persistent SQLite
   and fictional CSV fixtures. Check deployment, metadata, counts and expanded
   associations over HTTP.
2. **Business rules.** Guard generic CRUD, make enrollment writes action-only,
   add transactional transitions and constraints. Run real CAP integration tests
   on isolated SQLite, including invalid requests and competing writes.
3. **Frontend.** Connect a responsive React application to CAP through a Vite
   proxy. Exercise student CRUD, program filters and enrollment decisions.
4. **Recommendations and metadata.** Test an offline skill coverage function,
   integrate the assistant, then verify Fiori preview routes. External tool calling
   is optional and must stay separate from the key-free demo.
5. **Release readiness.** Check clean setup, types, lint, automated tests and both
   builds. Configure CI and write the README, Chinese technical guide and
   transparent AI development log.

Prefer CAP generic providers, explicit policies and explainable code. No cloud
deployment, remote pushes or unverified claims.
