# Mini Talent Compass

[![GitHub Actions](https://github.com/CuZn6666/mini-talent-compass/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/CuZn6666/mini-talent-compass/actions/workflows/ci.yml) &nbsp; [Quick start](#quick-start) · [Architecture](#system-architecture) · [API examples](#odata-api-examples) · [中文技术指南](docs/TECHNICAL_GUIDE_CN.md)

Compare a student's skills with training requirements, review applications and allocate seats without overbooking. **Mini Talent Compass** is an independent educational prototype built with SAP CAP. It uses fictional data and is not an official SAP product.

![SAP CAP 10](https://img.shields.io/badge/SAP_CAP-10-0064D9?style=flat-square)
![Node.js 24](https://img.shields.io/badge/Node.js-24-28734D?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square)
![React 19](https://img.shields.io/badge/React-19-086C86?style=flat-square)
![SQLite](https://img.shields.io/badge/SQLite-154F77?style=flat-square)
![OData V4](https://img.shields.io/badge/OData-V4-0064D9?style=flat-square)
![Ollama](https://img.shields.io/badge/Ollama-334155?style=flat-square)
![Qwen3 1.7B](https://img.shields.io/badge/Qwen3-1.7B-6854A9?style=flat-square)

**45 passing tests** · **3 CDS entities** · **3 validated LLM tools** · [Verified CI run](https://github.com/CuZn6666/mini-talent-compass/actions/runs/49780230193)

## Key features

- **Offline core.** Manage students, filter programs and compare skills in React without an internet connection after setup.
- **Enrollment controls.** SAP CAP enforces state transitions, uniqueness and seat limits for every OData client.
- **Verified integrations.** SAP Fiori Preview renders CDS annotations. Local Qwen3 selects read-only tools for the CLI.

<details>
<summary>Explore the application by task</summary>

```mermaid
flowchart TB
  D["Dashboard"] --> S["Students"]
  D --> P["Programs"]
  D --> E["Enrollments"]
  D --> A["Program Assistant"]
  S --> H["Profile and history"]
  P --> R["Requirements and seats"]
  E --> B["Approve, reject or complete"]
  A --> G["Matched and missing skills"]
```

</details>

## Application Showcase

<a href="docs/screenshots/dashboard.png"><img src="docs/screenshots/dashboard.png" width="100%" alt="Dashboard with 24 students, 5 active programs, 18 enrollments and 6 pending approvals"></a>

**Dashboard** · Weekly enrollment trend, current decisions and recent applications from the seeded SQLite database.

<details>
<summary>Watch the 16-second workflow from student creation to approval and skill matching</summary>

![Recorded React workflow for Lyra Meyer from profile creation to program recommendations](docs/screenshots/workflow.gif)

</details>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/students.png"><img src="docs/screenshots/students.png" width="100%" alt="Python search results in the student directory"></a>
      <br><strong>Student directory</strong> · Search for Python, then add, edit or delete a profile.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/student-detail.png"><img src="docs/screenshots/student-detail.png" width="100%" alt="Clara Voss with three skills and a pending Systems Programming request"></a>
      <br><strong>Student profile</strong> · Review Clara’s skills and her pending enrollment.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/programs.png"><img src="docs/screenshots/programs.png" width="100%" alt="Six program cards with prerequisites, capacity and activity status"></a>
      <br><strong>Program catalog</strong> · Compare prerequisites and remaining seats.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/enrollments.png"><img src="docs/screenshots/enrollments.png" width="100%" alt="Enrollment status and available actions"></a>
      <br><strong>Approval queue</strong> · Approve, reject or complete eligible requests.
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="61%" valign="top">
      <a href="docs/screenshots/recommendation.png"><img src="docs/screenshots/recommendation.png" width="100%" alt="Clara Voss with 67 percent skill coverage in AI Engineering"></a>
      <br><strong>Program Assistant</strong> · See matched and missing skills for each active program.
    </td>
    <td width="39%" valign="top" rowspan="3">
      <a href="docs/screenshots/mobile.png"><img src="docs/screenshots/mobile.png" width="100%" alt="Responsive dashboard with enrollment statistics and recent requests"></a>
      <br><strong>Mobile dashboard</strong> · Review the same counts, trends and recent applications on a phone.
    </td>
  </tr>
  <tr>
    <td width="61%" valign="top">
      <a href="docs/screenshots/fiori-preview.png"><img src="docs/screenshots/fiori-preview.png" width="100%" alt="SAP Fiori elements list report for 18 enrollments"></a>
      <br><strong>SAP Fiori Preview</strong> · Browse the read-only enrollment list generated from CDS annotations.
    </td>
  </tr>
  <tr>
    <td width="61%" valign="top">
      <a href="docs/screenshots/ollama-cli.png"><img src="docs/screenshots/ollama-cli.png" width="100%" alt="Live Qwen3 terminal session showing the CLI JSON for Full-Stack TypeScript"></a>
      <br><strong>Local Qwen3</strong> · A TypeScript prerequisite lookup returns the matching CAP record.
    </td>
  </tr>
</table>

## Quick Start

Use **Node.js 24 LTS**, npm and Git. The initial install needs network access. CAP runs locally without an API key or SAP account.

```sh
git clone https://github.com/CuZn6666/mini-talent-compass.git
cd mini-talent-compass
npm ci
npm run dev:demo
```

Open the [dashboard](http://localhost:5173/) or [CAP index](http://localhost:4004/). Enroll **Maya Silva** in **AI Engineering**, approve the request and mark it complete. Occupied seats go from 2 to 3 and back to 2.

**Stop and reset.** Press Ctrl+C, rerun `npm run dev:demo` and refresh the browser. The demo reloads 24 students, 6 programs and 18 enrollments into memory. The file database stays untouched.

<details>
<summary>Persistent SQLite, individual servers and macOS shortcuts</summary>

Run these commands from the repository root. Stop the previous server pair before switching modes.

| Command | Purpose |
| --- | --- |
| `npm run setup` | In a POSIX shell, run `npm ci` and initialize `db.sqlite` only when absent. |
| `npm run dev` | Start CAP and Vite with persistent SQLite. |
| `npm run dev:api` / `npm run dev:web` | Run the API and frontend in separate terminals. |
| `npm run db:init` | Redeploy from CDS and CSV. Back up the database first. This can replace local changes. |

The optional [macOS launcher](demo) checks `/private/tmp/mtc-node24/node_modules/.bin` before the current PATH. It requires Node 24 and installed dependencies. Use `./demo` to start, Ctrl+C to stop and `./demo reset` to start fresh. The standard npm commands above work without this temporary path.

</details>

<details>
<summary>Open SAP Fiori Preview</summary>

With CAP running, open [Students](http://localhost:4004/$fiori-preview/TalentService/Students#preview-app), [Programs](http://localhost:4004/$fiori-preview/TalentService/Programs#preview-app) or [Enrollments](http://localhost:4004/$fiori-preview/TalentService/Enrollments#preview-app). Choose **Go**, select a row and inspect the object page.

Chrome verification covered all three lists and object pages, student filtering, navigation into related enrollments and back, and successful metadata and batch requests. [CDS annotations](srv/annotations.cds) define the filter fields, columns and detail sections.

</details>

## System Architecture

[React and TypeScript](app/frontend/src/App.tsx) use a [typed HTTP client](app/frontend/src/services/api.ts) through Vite's `/odata` proxy. Fiori Preview reads the same OData V4 service and its metadata. The CLI has no direct database access.

```mermaid
flowchart TB
  React["React + TypeScript"] -->|Vite proxy| API["TalentService · OData V4"]
  Fiori["SAP Fiori Preview"] -->|Metadata and data| API
  CLI["Optional CLI"] -->|GET only| API
  CLI <-->|Tool selection| Model["Local Ollama"]
  API --> Generic["CAP generic CRUD"]
  API --> Rules["TypeScript handlers"]
  Generic --> DB[("SQLite")]
  Rules --> DB
```

## Data Model

[CDS](db/schema.cds) defines three entities. Each enrollment links one student to one program and keeps its status and timestamp. A student can apply only once per program.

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
  Enrollments {
    UUID ID PK
    UUID student_ID FK
    UUID program_ID FK
    String status
    Timestamp enrolledAt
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
```

`cuid` supplies UUID keys and `managed` adds student audit fields. SQLite enforces both foreign keys and unique constraints on email and student–program pairs.

![Seed data showing 6 pending, 7 approved, 3 completed and 2 rejected applications, with 7 of 37 active seats filled](docs/figures/business.svg)

[Seed data](db/data/) · Enrollment history includes all six programs. Seat utilization covers the five active programs.

## Business Logic and Request Lifecycle

CAP provides generic CRUD for students and programs. The [enrollment projection](srv/talent-service.cds) is read-only. Four actions control its lifecycle.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDING : enrollStudent
  PENDING --> APPROVED : approveEnrollment
  PENDING --> REJECTED : rejectEnrollment
  APPROVED --> COMPLETED : completeEnrollment
```

- **Apply.** Select an existing student and an active program. A full program can still accept applications.
- **Approve.** Recheck activity and capacity. Only approved enrollments occupy seats. Completing a program releases a seat.
- **Protect history.** Rejected and completed states are terminal. Records with enrollment history cannot be deleted. Capacity cannot drop below current occupancy.

<details>
<summary>Trace an approval from the React button to transaction commit</summary>

```mermaid
sequenceDiagram
  participant UI as React
  participant API as OData V4
  participant CAP as SAP CAP
  participant DB as SQLite
  UI->>API: POST approveEnrollment
  API->>CAP: Dispatch action
  CAP->>DB: Check state, activity, seats
  DB-->>CAP: Current records
  alt Approval allowed
    CAP->>DB: Update if still PENDING
    opt Row updated
      CAP->>DB: Recheck seats before commit
    end
    alt Stale state or over capacity
      CAP->>DB: Roll back
      CAP-->>API: Conflict
      API-->>UI: HTTP 409
    else Valid change
      CAP->>DB: Commit
      CAP-->>API: Approved record
      API-->>UI: HTTP 200 + JSON
      UI->>API: GET refreshed collections
      API->>CAP: Read entities
      CAP->>DB: Select current records
      DB-->>CAP: Rows
      CAP-->>API: Results
      API-->>UI: OData JSON
    end
  else Request conflicts with rules
    CAP-->>API: Reject before write
    API-->>UI: HTTP 409
  end
```

The [handlers](srv/talent-service.ts) normalize emails and skills, validate identifiers, and block nested and navigation writes. Each update checks the expected old status. Two approvals in one OData changeset can see the same last seat. The `before('commit')` check rolls back the entire changeset if the final count exceeds capacity. [HTTP tests](test/talent.test.cjs) cover this case and competing independent requests.

</details>

## Explainable Recommendation

The [CAP function](srv/skills.ts) compares exact tags after trimming, lowercasing and deduplication. Clara Voss knows Python, C++ and SQL. Two of those skills match AI Engineering, giving **round(100 × 2 / 3) = 67%**.

![Clara matches Python and SQL. The C++ and Python example has three matches at 33 percent.](docs/figures/recommendation.svg)

No prerequisites gives 100%. Empty input against required skills gives 0%. Ties sort by title, then ID. Coverage ignores proficiency, synonyms, seats and enrollment history. It does not determine eligibility.

<a id="optional-local-ollama-cli"></a>

## Local LLM and Tool Calling

Qwen3 selects a tool. The [router](tools/assistant.ts) accepts exactly one validated call. The [CLI](tools/ask.ts) prints CAP facts directly, discards generated prose and never sends results back to the model.

```mermaid
sequenceDiagram
  actor User
  participant CLI as TypeScript CLI
  participant Model as Ollama / Qwen3
  participant CAP as SAP CAP
  User->>CLI: Natural language question
  CLI->>Model: Question and tool schemas
  Model-->>CLI: Structured tool call
  CLI->>CLI: Zod validates arguments
  CLI->>CAP: Read-only OData GET
  CAP-->>CLI: Business data
  CLI->>CLI: Zod validates results
  CLI-->>User: JSON from CAP
```

| Read-only tool | Validated input | Result |
| --- | --- | --- |
| `getStudentProfile` | Empty object | Skill tags from the preselected fictional profile |
| `searchPrograms` | Title or one required skill | Active program titles and requirements |
| `recommendPrograms` | Skill array or `[]` for a selected profile | Scores, matched skills, gaps and explanations |

<details>
<summary>Reproduce the three real Qwen3 queries and compare their results</summary>

Start CAP with `npm run dev:demo`. In another terminal, run a local [Ollama](https://ollama.com/) server on `127.0.0.1:11434`. Check `ollama list`. Start the server with `ollama serve` if needed. If the model is missing, `ollama pull qwen3:1.7b` downloads the [model](https://ollama.com/library/qwen3:1.7b) separately. Neither the runtime nor model weights are bundled.

In a third POSIX terminal, leave `STUDENT_ID` unset until the last command.

```sh
export OLLAMA_MODEL=qwen3:1.7b
npm run ask -- "Which programs require TypeScript?"
npm run ask -- "Which programs match C++ and Python skills?"
STUDENT_ID=10000000-0000-4000-8000-000000000001 npm run ask -- "What skills are missing for the AI Engineering program?"
```

| Question | Observed tool arguments | Verified CAP result |
| --- | --- | --- |
| TypeScript | `searchPrograms({"requiredSkill":"TypeScript"})` | Full-Stack TypeScript |
| C++ and Python | `recommendPrograms({"skills":["C++","Python"]})` | Three programs at 33%, two at 0% |
| Clara's gaps | `recommendPrograms({"skills":[]})` | AI Engineering at 67%, missing machine learning |

The model initially treated two skills as one filter. Separate routing examples and disabling thinking corrected the tested queries. Each invocation is independent. Recommendations include every active program. The last query uses Clara's profile and the AI Engineering row.

Verified with Ollama 0.40.22 and Qwen3 1.7B Q4_K_M on an 8 GB M3 Mac. The optional `./demo ollama` launcher expects `~/mini-talent-compass-ollama/{runtime,home,tmp,models}`. It binds to loopback, disables cloud access and uses a 2,048-token context with one parallel request. Use `./demo ask "your question"` with this setup. Stop the foreground server with Ctrl+C.

When Ollama is unavailable, the CLI reports a connection error. The [web assistant](http://localhost:5173/#assistant) continues to use CAP's offline function.

</details>

## OData API Examples

Service root · [`/odata/v4/talent/`](http://localhost:4004/odata/v4/talent/) · [`$metadata`](http://localhost:4004/odata/v4/talent/$metadata)

Actions use POST. The recommendation function is read-only and uses GET. Invalid input returns 400, missing references 404, forbidden writes 405 and business conflicts 409.

<details>
<summary>Read metadata, expand student and program names, and page through pending requests</summary>

Run these examples from a POSIX terminal against a fresh demo. Single quotes preserve OData dollar signs.

```sh
base=http://localhost:4004/odata/v4/talent
curl -fsS "$base/"'$metadata'
curl -fsS -G "$base/Enrollments" \
  --data-urlencode "\$filter=status eq 'PENDING'" \
  --data-urlencode '$select=ID,status,enrolledAt' \
  --data-urlencode '$expand=student($select=firstName,lastName),program($select=title)' \
  --data-urlencode '$orderby=enrolledAt desc,ID' \
  --data-urlencode '$top=2' --data-urlencode '$skip=0' --data-urlencode '$count=true'
```

The two newest requests appear first. The total count of six is calculated before pagination.

</details>

<details>
<summary>Create, update, read and delete an unreferenced student</summary>

```sh
base=http://localhost:4004/odata/v4/talent
id=40000000-0000-4000-8000-000000000001
curl -fsS "$base/Students" -H 'Content-Type: application/json' \
  -d '{"ID":"40000000-0000-4000-8000-000000000001","firstName":"Lyra","lastName":"Meyer","email":"lyra.meyer@example.com"}'
curl -fsS -X PATCH "$base/Students($id)" -H 'Content-Type: application/json' \
  -d '{"degree":"BSc Computer Science","skills":"Python, SQL"}'
curl -fsS "$base/Students($id)"
curl -fsS -i -X DELETE "$base/Students($id)"
```

</details>

<details>
<summary>Call all four actions and compare profile and manual recommendations</summary>

Run once on fresh seed data. The actions submit Maya's application, approve and complete Nina's request, and reject Lea's request.

```sh
base=http://localhost:4004/odata/v4/talent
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

</details>

## Testing and Quality Assurance

![45 of 45 tests passed. 31 CAP integration tests, 5 AI tool contract tests and 9 Playwright end-to-end tests.](docs/figures/tests.svg)

[CAP tests](test/talent.test.cjs) use real HTTP and isolated in-memory SQLite. [Tool tests](test/assistant.test.cjs) simulate model selection and query CAP. [Playwright](test/ui.spec.ts) exercises desktop and mobile workflows, including failure recovery. The live Qwen3 and Fiori checks were separate from CI.

<details>
<summary>Run checks, build and test the compiled app</summary>

[GitHub Actions](.github/workflows/ci.yml) uses Node 24. Install Chromium once with `npx playwright install chromium`, or use installed Chrome via `PLAYWRIGHT_CHROME_CHANNEL=chrome npm run test:ui` for the browser step.

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:ui
npm run build
npm run test:built
```

On the configured Mac, `./demo check` runs the suite with Chrome. The build combines CAP metadata, compiled JavaScript and Vite assets in `gen/srv`. Stop the development servers, then run `npm run start:built` to serve the compiled demo at [localhost:4004](http://localhost:4004/) with in-memory data.

</details>

## Security and Known Limitations

| Boundary | Current behavior |
| --- | --- |
| Access | [Localhost only](srv/server.js), without production authentication or authorization. Use fictional data. |
| Concurrency | SQLite tests cover a single instance with one connection. Multiple instances would need database-specific locking or atomic reservations. |
| AI privacy | Only the CLI uses profile IDs for CAP requests. UUIDs in questions are rejected. The model sees questions and tool definitions. Avoid personal input. Small models can misroute unfamiliar queries. |
| Fiori | SAPUI5 loads from `sapui5.hana.ondemand.com`. Chrome logged an unload policy violation and two synchronous renderer errors. These did not block the verified workflows. |
| Dependencies | The 2026-12-16 audit found zero production alerts and **three unresolved high-severity development findings** in `@sap/cds-dk@10.2.1` and bundled `tar` and `ws`. No compatible automatic fix was available. |

## Technical Documentation

[中文技术指南](docs/TECHNICAL_GUIDE_CN.md) · [AI development log](docs/AI_DEVELOPMENT_LOG.md) · [Service contract](srv/talent-service.cds) · [Domain model](db/schema.cds) · [CI runs](https://github.com/CuZn6666/mini-talent-compass/actions)
