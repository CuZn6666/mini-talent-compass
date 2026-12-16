# Mini Talent Compass

Mini Talent Compass is an independent educational prototype built with SAP CAP, TypeScript, OData V4, SQLite and React. Coordinators can manage fictional student profiles, compare skills with course requirements and approve training seats.

This project is not an official SAP product. It uses fictional data and makes no hiring decisions.

[中文技术指南](docs/TECHNICAL_GUIDE_CN.md) · [AI development log](docs/AI_DEVELOPMENT_LOG.md) · [Mobile screenshot](docs/screenshots/mobile.png)

![Dashboard with 24 students, 5 active programs, 18 enrollments and 6 pending approvals](docs/screenshots/dashboard.png)

## Quick start

Use **Node.js 24 LTS**, npm and Git. From a terminal with Node 24 active, run the following commands. The first install needs network access. The project uses the repository-local CAP CLI.

```sh
git clone https://github.com/CuZn6666/mini-talent-compass.git
cd mini-talent-compass
npm ci
npm run dev:demo
```

Open [the dashboard](http://localhost:5173/) once both servers are ready. The [CAP development page](http://localhost:4004/) links to [TalentService](http://localhost:4004/odata/v4/talent/) and its [OData V4 metadata](http://localhost:4004/odata/v4/talent/$metadata).

Press Ctrl+C to stop the servers. Restart with `npm run dev:demo` for fresh in-memory SQLite data. The core app works offline after setup, including deterministic skill recommendations. Fiori Preview requires network access. The optional model CLI needs a local Ollama installation and a tool-capable model.

### Development commands

Run these commands from the repository root. Start only one server pair at a time. For persistent storage, run `npm run setup` once in a POSIX shell, then `npm run dev`. Setup repeats `npm ci` and creates the file database only if it is absent.

| Command | Data and purpose |
| --- | --- |
| `npm run setup` | Installs the lockfile with `npm ci`. Initializes `db.sqlite` only if the file is absent. |
| `npm run dev:demo` | Runs CAP with fresh in-memory SQLite and Vite. Restart to reset the demo. |
| `npm run dev` | Runs the same UI with persistent `db.sqlite`. Restart CAP after changing server code. |
| `npm run db:init` | Explicitly redeploys the database from CDS and CSV. Back up any changes before redeploying. |
| `npm run dev:api` / `npm run dev:web` | Runs just CAP or just Vite for separate terminals. |

Use fictional data only on a trusted local machine. The [CAP server](srv/server.js) listens on `127.0.0.1` and has no real identity or role enforcement.

### Optional local launcher

On macOS, [the launcher](demo) provides shortcuts for an already installed workspace. `./demo` and `./demo reset` each start a new in-memory demo. Stop the previous instance with Ctrl+C first. The launcher checks an isolated Node 24 path under `/private/tmp` before the current PATH. The npm commands above work independently of that temporary directory.

### A repeatable demonstration

1. **Dashboard** shows four totals, a cumulative trend ending on the last recorded enrollment date, a status chart and recent requests. The initial data contains 24 students, six programs (five active) and 18 enrollments (six pending).
2. In **Students**, add a student with a unique `example.com` email. Try `Python, C++, python`. Search for the student, edit the degree and click the name to inspect training history. Unreferenced profiles can be deleted.
3. In **Programs**, filter by **Data & AI** and **Seats available**. Open **AI Engineering** to see two of eight seats filled.
4. In **Enrollments**, submit **Maya Silva** for **AI Engineering**. Approve, then complete her application. Check the occupancy after each change. A different pending request can be rejected.
5. In **Program Assistant**, select **Clara Voss** and click **Find programs**. Explain her 67% coverage for AI Engineering. Switch to **Enter skills** and try `Python, C++` for 33%.

## Architecture and technology

The project explores how much of a full-stack application can be expressed in CDS, and where a TypeScript handler adds value. Standard student and program operations use CAP's generic providers. The custom logic covers validation, registration, decisions and skill comparison.

```mermaid
flowchart LR
  UI["React 19 · TypeScript · Vite 8"] -->|"/odata proxy"| API["TalentService · OData V4"]
  F["Fiori Preview"] -->|"metadata and data"| API
  CLI["Optional local CLI"] -->|"GET only"| API
  CLI -->|"tool selection"| L["Local Ollama"]
  API --> CRUD["CAP 10 generic providers"]
  API --> H["TypeScript event handlers"]
  CRUD --> DB[("@cap-js/sqlite 3 · SQLite")]
  H --> DB
```

- [Domain model](db/schema.cds) and [seed data](db/data/) define the relational model.
- [Service contract](srv/talent-service.cds), [handlers](srv/talent-service.ts) and [skill matching](srv/skills.ts) implement the CAP application.
- [React pages](app/frontend/src/pages/) share [components](app/frontend/src/components/ui.tsx), [types](app/frontend/src/types/index.ts) and a [typed HTTP client](app/frontend/src/services/api.ts). The client follows OData next links, reports failed requests and refreshes the workspace after mutations.
- [Vite](app/frontend/vite.config.mts) forwards relative `/odata` requests to CAP. The default upstream is `http://127.0.0.1:4004`. The test server overrides it through `CAP_URL`. No permissive CORS configuration is needed.

## Data model

```mermaid
erDiagram
  Students ||--o{ Enrollments : submits
  Programs ||--o{ Enrollments : receives
  Students {
    UUID ID PK
    String firstName
    String lastName
    String email UK
    String university
    String degree
    String skills
    Timestamp createdAt
    Timestamp modifiedAt
  }
  Programs {
    UUID ID PK
    String title
    String description
    String category
    String requiredSkills
    Integer capacity
    Date startDate
    Boolean active
  }
  Enrollments {
    UUID ID PK
    UUID student_ID FK
    UUID program_ID FK
    String status
    Timestamp enrolledAt
  }
```

The `cuid` aspect supplies each UUID key. `managed` adds creation and modification timestamps and user fields to students. CAP derives `student_ID` and `program_ID` from the managed to-one associations and their target keys. The reverse to-many associations use explicit `on` conditions. Each enrollment carries the relationship's own state and date. The pair of foreign keys is unique, including after rejection or completion.

Inspect the generated SQL and OData contract locally.

```sh
./node_modules/.bin/cds compile srv --to sql
./node_modules/.bin/cds compile srv --to edmx --service TalentService
```

### Invariants and concurrency

- First name, last name and email are required. Emails use a common unquoted address format, trimmed and lowercased before uniqueness checks. Program titles, categories and positive integer capacities are required. The service validates supplied UUIDs and checks skill list lengths after normalization.
- References must exist. Deleting a student or program with any enrollment history returns HTTP 409. Database constraints protect email uniqueness, association integrity and unique enrollment pairs.
- Enrollment projections are read-only. Direct, nested and navigation writes cannot be used to select a status. An active program may receive pending requests even if it is full.
- Allowed transitions are `PENDING → APPROVED → COMPLETED` and `PENDING → REJECTED`. Approval rechecks program activity and capacity. Only approved enrollments occupy seats. Completion releases one. Capacity cannot be reduced below current occupancy.
- CAP manages each request transaction. The state update includes the expected old status in its predicate. The SQLite adapter uses a one-connection pool for this instance. Two concurrent requests for the last seat are tested locally. Approvals in one OData changeset can see the same free seat. A final capacity check before commit rolls back the entire changeset if it would overbook a program. A multi-instance deployment would require database-specific locking or an atomic reservation design and further tests.

## OData examples

The service declares `@path: 'talent'`. CAP mounts it below the OData V4 protocol prefix. Run these examples in a separate terminal with a fresh demo server. Single quotes protect dollar signs from the shell.

```sh
base=http://localhost:4004/odata/v4/talent
curl -fsS "$base/"'$metadata'
curl -fsS "$base/"'Enrollments?$filter=status%20eq%20%27PENDING%27&$select=ID,status,enrolledAt&$expand=student($select=firstName,lastName),program($select=title)&$orderby=enrolledAt%20desc,ID&$top=2&$skip=0&$count=true'
```

The second query selects two recent pending requests, expands both associations and reports the total of six before pagination. Change `$skip` to 2 for the next pair.

### Generic CRUD

```sh
id=40000000-0000-4000-8000-000000000001
curl -fsS "$base/Students" -H 'Content-Type: application/json' \
  -d '{"ID":"40000000-0000-4000-8000-000000000001","firstName":"Lyra","lastName":"Meyer","email":"lyra.meyer@example.com"}'
curl -fsS -X PATCH "$base/Students($id)" -H 'Content-Type: application/json' \
  -d '{"degree":"BSc Computer Science","skills":"Python, SQL"}'
curl -fsS "$base/Students($id)"
curl -fsS -i -X DELETE "$base/Students($id)"
```

The example chooses a known UUID for convenient follow-up requests. Omitting `ID` on create lets CAP generate one. Successful creation returns 201 and deletion returns 204.

### Actions and functions

An OData **action** is invoked with POST and can change state. An OData **function** is read-only and uses GET. This service exposes unbound operations at the service root.

```sh
curl -fsS "$base/enrollStudent" -H 'Content-Type: application/json' \
  -d '{"studentID":"10000000-0000-4000-8000-000000000024","programID":"20000000-0000-4000-8000-000000000001"}'
curl -fsS "$base/approveEnrollment" -H 'Content-Type: application/json' \
  -d '{"enrollmentID":"30000000-0000-4000-8000-000000000018"}'
curl -fsS "$base/completeEnrollment" -H 'Content-Type: application/json' \
  -d '{"enrollmentID":"30000000-0000-4000-8000-000000000018"}'
curl -fsS "$base/rejectEnrollment" -H 'Content-Type: application/json' \
  -d '{"enrollmentID":"30000000-0000-4000-8000-000000000017"}'
curl -fsS "$base/recommendPrograms(studentID=10000000-0000-4000-8000-000000000001,skills=null)"
curl -fsS "$base/recommendPrograms(studentID=null,skills='Python%2CC%2B%2B')"
```

The first call creates a new pending request for Maya. The other actions use existing seed requests for Nina and Lea. Invalid input returns 400, missing references 404, forbidden enrollment writes 405 and business conflicts 409. The client reads `error.message` from the OData response.

### Why the assistant reports 67%

The offline function splits comma-separated tags, trims and lowercases each one, removes duplicates and compares exact tokens. For each active program it returns `programID`, `title`, `matchedSkills`, `missingSkills`, `score` and `explanation`. Supply a student ID or a skill string, with the unused argument set to `null`.

`score = round(100 × matched required tags / distinct required tags)`

Clara has Python, C++ and SQL. AI Engineering requires Python, machine learning and SQL. Two tags match and one is missing. No prerequisites gives 100%, while empty input gives 0% for programs with requirements. Results include all active programs, sorted by score, English title and ID. Skill coverage ignores skill level, synonyms, enrollment history and seat availability. It never ranks people or determines eligibility.

## Optional integrations

**Fiori Preview.** Open [Students](http://localhost:4004/$fiori-preview/TalentService/Students#preview-app), [Programs](http://localhost:4004/$fiori-preview/TalentService/Programs#preview-app) or [Enrollments](http://localhost:4004/$fiori-preview/TalentService/Enrollments#preview-app) from the development server. [CDS annotations](srv/annotations.cds) describe columns, filters and object details in metadata. The preview requires network access to `sapui5.hana.ondemand.com`. The [sandbox configuration](app/appconfig/fioriSandboxConfig.json) keeps the default SAP shell settings.

In local Chrome, SAPUI5 1.145.0 rendered all three lists (24 students, 6 programs, 18 enrollments), filter fields and object pages. Selecting a last name narrowed the student list to one record. Student and program details opened related enrollments, and Back returned to the lists. Metadata and batch requests succeeded. Chrome still logged an unload policy violation and two synchronous renderer errors in the preview shell. They did not prevent these operations.

### Optional local Ollama CLI

The React **Program Assistant** always runs the offline CAP comparison. The separate [CLI](tools/ask.ts) uses [Ollama tool calling](https://docs.ollama.com/capabilities/tool-calling) to select one lookup. No API key is needed.

Local verification used [Ollama 0.40.22](https://github.com/ollama/ollama/releases/tag/v0.40.22) and [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b) (Q4_K_M, model ID `8f68893c685c`). The runtime and model weights are excluded from this repository.

1. Start the core app with `npm run dev:demo`.
2. Run a local Ollama server on `127.0.0.1:11434` with `qwen3:1.7b` available. Check with `ollama list`. If needed, `ollama pull qwen3:1.7b` downloads about 1.4 GB.
3. In a separate POSIX terminal at the project root, run the following commands. Leave `STUDENT_ID` unset for the first two questions. The last query uses fictional Clara Voss.

```sh
export OLLAMA_MODEL=qwen3:1.7b
npm run ask -- "Which programs require TypeScript?"
npm run ask -- "Which programs match C++ and Python skills?"
STUDENT_ID=10000000-0000-4000-8000-000000000001 npm run ask -- "What skills are missing for the AI Engineering program?"
```

The optional `./demo ollama` shortcut expects an isolated runtime, home, temporary directory and models under `~/mini-talent-compass-ollama`. It runs in the foreground on loopback with cloud access disabled, one parallel request and a 2,048-token context. Use `./demo ask "your question"` with that setup. Press Ctrl+C in each foreground server terminal to stop it.

**Verified on an M3 with 8 GB of memory.** Real model calls passed [Zod validation](tools/assistant.ts) and triggered read-only CAP requests. The CLI prints CAP facts and discards generated prose. The three commands also passed after unloading and reloading the model.

| Question | Observed tool arguments | Verified CAP result |
| --- | --- | --- |
| TypeScript requirement | `searchPrograms({"requiredSkill":"TypeScript"})` | Full-Stack TypeScript |
| C++ and Python | `recommendPrograms({"skills":["C++","Python"]})` | AI Engineering, Data Analytics and Systems Programming each scored 33%. The other two active programs scored 0%. |
| AI Engineering gaps | `recommendPrograms({"skills":[]})` | Clara matched Python and SQL. The AI Engineering row showed 67% coverage and missing machine learning. |

Recommendations include all active programs. Read the named program's row for a specific gap. CLI invocations do not share question history. An empty skills array uses the configured profile. Only the fact that a profile is selected goes to the model. The CLI rejects UUIDs in questions and keeps profile IDs and CAP results out of prompts. Use fictional input only.

Ollama reported a 2,048-token context and about 1.2–1.5 GB loaded across local runs. The `ollama ps` figure measures the loaded model. Peak system memory was not measured. Startup and first inference can take longer. The small model initially combined two skills into one filter. Separate examples and disabling thinking corrected the tested queries. Other phrasings can still select a wrong tool or argument. Invalid calls are rejected.

**Offline fallback.** With Ollama stopped, the CLI exits with a connection message. Open [Program Assistant](http://localhost:5173/#assistant) with CAP running to compare profiles or manual skills. This path was verified in Chrome without Ollama.

## Tests and builds

For the browser suite, run `npx playwright install chromium` once or use installed Chrome with `PLAYWRIGHT_CHROME_CHANNEL=chrome npm run test:ui`. On the configured Mac, `./demo check` runs all the steps below with Chrome.

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:ui
npm run build
npm run test:built
```

- [CAP tests](test/talent.test.cjs) use `cds.test` with real HTTP, a random port and isolated in-memory SQLite. [Tool tests](test/assistant.test.cjs) cover schema validation and read-only routing.
- [Playwright](test/ui.spec.ts) starts isolated servers on 4010 and 5175. It exercises CRUD, search, program filters, enrollment transitions, recommendations, mobile navigation and error recovery.
- `npm run build:api` compiles CDS metadata and TypeScript to `gen/srv`. `npm run build:web` produces `app/frontend/dist`. The full build also copies the frontend into `gen/srv/app` for same-origin serving.
- `npm run test:built` checks the combined build on port 4028. `npm run start:built` serves the compiled demo at [localhost:4004](http://localhost:4004/) with in-memory data. Stop development servers first. This local preview uses the installed dependencies and development authentication defaults.
- [GitHub Actions](.github/workflows/ci.yml) runs the checks on Node 24. See [workflow runs](https://github.com/CuZn6666/mini-talent-compass/actions/workflows/ci.yml) for the latest results.

## Boundaries and next steps

The small workspace is loaded into the browser for local filtering. As the dataset grows, move filtering and aggregates to server-side queries, introduce a normalized skill catalog and paginate visible results. For shared or production use, add authentication, coordinator roles, audit history, retention controls, a production database and concurrency tests against that database. Never put personal data in skill query strings or logs.

On December 16, 2026, `npm audit --omit=dev` reported no findings. The full audit reported three high-severity entries involving `@sap/cds-dk@10.2.1` and its bundled `tar@7.5.22` and `ws@8.22.1`. The npm dry run found no compatible update. Recheck for a patched CAP development kit before distributing tooling. Keep the demo local and avoid processing untrusted archives.
