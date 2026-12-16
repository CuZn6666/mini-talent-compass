# AI-assisted development record

## Scope and authorship · December 16, 2026

The project owner supplied the problem statement, priorities, target stack and business rules. Codex and its delegated coding agents generated the implementation, tests, fixtures, CI configuration and documentation in this working tree. The agents ran the local checks below. These checks do not establish that the project owner has reviewed the code, understands each decision or has independently reproduced the results. No personal review is recorded here.

The learning objective is to follow a real request from React to CAP and SQLite, explain how the state changes, and use tests to demonstrate failure cases. All student names and `example.com` addresses are fictional.

## Implementation record

| Area | Work performed with AI assistance | Reason for the decision |
| --- | --- | --- |
| Environment | Inspected the empty repository and macOS arm64 toolchain. Used an isolated Node 24.24.0 with npm 10.9.2. | Node 23.6.0 is end-of-life. The project keeps its own tools and lockfile, leaving the global installation unchanged. |
| Model | Added `cuid`, student audit fields, managed foreign keys, reverse associations, unique constraints and 24/6/18 CSV fixtures. | An enrollment is a relationship with a lifecycle and timestamp. Keeping its history prevents accidental cascading deletion. |
| Service | Exposed three projections. Retained generic student and program CRUD. Registered four actions and guarded writes with CAP handlers. | The same checks apply to React and direct HTTP clients. Only approved enrollments consume seats. |
| Frontend | Implemented five pages, typed OData requests, accessible dialogs, error recovery, filters, charts and mobile navigation. | A single local application keeps network requests observable and allows an offline demo. |
| Recommendations | Implemented exact skill coverage in a read-only function. Added UI annotations and an isolated, optional Ollama command. | Matching can be reproduced by hand. A model may select a lookup tool, but factual results come from CAP. |
| Quality | Added CAP HTTP integration tests, Playwright flows, TypeScript, ESLint, Prettier, build checks and a GitHub Actions workflow. | Independent in-memory servers allow repeatable destructive test cases without touching the file database. |

## Problems found and resolutions

- The default npm cache was outside the writable sandbox. A temporary cache and isolated Node 24 installation allowed local installs without changing user-level permissions. A separate clean setup also verified the npm-exec alternative documented in the README.
- TypeScript initially could not resolve the CAP declarations. Loading `@cap-js/cds-types` in the root TypeScript configuration fixed the missing definitions. Installing `picomatch` locally satisfied a dependency reported missing by the CAP development kit.
- An early test checked the database before the CAP startup hook had completed. Moving the check into `beforeEach`, immediately before the reset, confirmed that every reset targets `:memory:`.
- The first email check allowed punctuation such as commas and angle brackets in an unquoted local part. The final validation handles common dot-separated addresses and includes negative regression cases.
- The Chrome process exited in the restricted environment before executing the first UI scenario. The locally installed headless Chrome then ran the suite with permission. Vite also detected another server for the same project during parallel development. The test server now uses dedicated ports, a separate cache and the explicit Vite lock option.
- CAP copied TypeScript beside emitted JavaScript and preferred the source file on startup. The build helper verifies the compiled counterpart before removing a generated TypeScript copy. A compiled-server test now checks the UI entry point, fixture count and recommendation function.
- Shell and URL escaping mattered. The examples quote OData dollar signs and encode spaces as `%20`. The client escapes apostrophes before encoding literal values. Tests exercise C++, C#, R&D and apostrophes.
- Two approvals in one OData changeset took the same last seat. The handler now rechecks capacity before commit and rolls back an overbooked changeset. SQLite key conflicts return HTTP 409. The review also added loopback binding, UUID and normalized skill length checks, and rejection of UUIDs in model questions.
- The Chrome integration check rendered all three Fiori previews, followed object and related enrollment links, filtered students and returned to the lists. Providing the default sandbox configuration removed a 404. The shell still logged an unload policy violation and two synchronous renderer errors.

## Local verification

| Check | Observed outcome |
| --- | --- |
| Fresh copy with no dependencies, SQLite file or build output | Setup using Node 24 through npm exec succeeded. SQLite integrity check returned `ok`, foreign key check returned no violations, counts were 24 students, 6 programs and 18 enrollments. |
| Development servers | Both persistent mode and resettable demo mode started. The Vite proxy returned CAP data. The file database retained its 18 seed enrollments after testing. |
| Initial `npm test` | 28 passed, comprising 25 CAP service tests and 3 optional tool contract tests. Real CAP HTTP requests covered validation, CRUD, associations, transitions, concurrent duplicates, competing approvals, recommendations and Fiori entry points. |
| Review run on Node 24.24.0 | 31 CAP and 4 tool tests passed, including 7 new regression tests. All 9 Playwright tests passed. Type checking, lint, formatting, build and compiled smoke test passed. The audit dry run found no compatible update for the bundled dependencies. |
| `PLAYWRIGHT_CHROME_CHANNEL=chrome npm run test:ui` | 9 passed in local headless Chrome. Covered dashboard data, mobile navigation, student CRUD, program details and filtering, approvals and completion, recommendations, rejection, retained history, and recovery from a failed request. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. Type checking includes the server, optional CLI, Playwright configuration, UI tests and React client. |
| `npm run build`, `npm run test:built` | CAP metadata, JavaScript and Vite assets built. The combined build served HTML and OData from one process. A separate manual HTTP check created a pending enrollment against the compiled in-memory server. |
| Integration follow-up | 10 targeted tests passed. Chrome verified offline profile and skill matching with external requests blocked. The CLI identifies unreachable services. Ollama was unavailable during that first check, so calls were simulated against real CAP data. |
| Live CLI follow-up | Ollama 0.40.22 with Qwen3 1.7B initially merged two skills into one filter. Added routing examples and disabled thinking. Three real tool calls were validated against CAP, then reproduced through the CLI after model reload. With Ollama stopped, the CLI reported the outage and the React comparison worked. Nine targeted Node tests and one Playwright test passed. |
| Final local acceptance | Added the foreground `./demo` launcher. Offline UI checks and a reset restored 24/6/18 fixtures without changing SQLite file checksums. Three live Qwen3 calls matched CAP. One `./demo check` run passed 36 Node tests, 9 UI tests, type checking, lint, formatting, both builds and the compiled smoke test. Both v7 action references resolved. No hosted run was available. |
| README examples | Ran the metadata, seven-option query, student CRUD, four actions and two recommendations in order against an isolated demo server. Only the port was changed. |
| `npm audit --omit=dev` and `npm audit` | No production dependency findings. Full audit reported three high-severity entries involving `@sap/cds-dk` and bundled `tar` and `ws`. The current kit was retained because the suggested forced change targeted an older release. Track a patched version. |

The local acceptance checks preceded publication and did not use hosted CI or external model inference. The screenshot files show the initial fictional data captured by Playwright.

## Remaining limits

- No real authentication, role checks, full security audit, production database or deployment. Use only a trusted local machine.
- SQLite serializes separate transactions in the tested single-connection configuration. The concurrency tests provide no distributed guarantee.
- The browser loads all three collections. Exact tag matching misses aliases and proficiency levels. The program score is guidance for learning only.
- UI5 resources are remote. The optional CLI requires a separately installed local tool-capable Ollama model. Automated tests simulate model selection. The separate live check covers three prompts and one local model. Other phrasings may select incorrect tools or arguments.

## Owner review checklist

Leave each box open until you have completed it yourself.

- [ ] Explain the generated foreign keys, unique pair and restrictive deletion policy from `db/schema.cds`.
- [ ] Trace `approveEnrollment` through the browser network panel, service contract, TypeScript and database query. Explain where rollback occurs.
- [ ] Predict the two responses and final database state in the last-seat concurrency test, then run it.
- [ ] Create and edit a fictional profile. Check the lowercased email, normalized skills and managed timestamps in the response.
- [ ] Recompute Clara's 67% score and explain the two empty-list cases without reading the implementation.
- [ ] Compare the React table with `UI.LineItem` in the metadata and explain which resources require a connection.
- [ ] Describe exactly which part of the optional model test is simulated and why model output cannot write enrollments.
- [ ] Run all checks personally and record any differences before making claims about personal verification.
