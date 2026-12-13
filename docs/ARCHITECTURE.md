# Architecture

```
Browser (per-visitor sandbox)                         Server (Vercel)
┌───────────────────────────────────────────────┐    ┌──────────────────────────────┐
│ Next.js App Router pages                      │    │ POST /api/ai                 │
│  /            persona sign-in                 │    │  • zod body validation, 48KB │
│  /apply/*     public applicant site           │    │  • per-IP rate limit         │
│  /console/*   staff console (RBAC nav+guard)  │    │  • Claude Opus 5.5 via SDK   │
│  /portal/*    mobile student app              │    │    structured output (zod)   │
│  /guardian    parent portal                   │    │    server-side fallbacks     │
│                                               │    │  • offline rules fallback    │
│ Store actions = the "API layer"               │    │ GET /api/ai → {live, model}  │
│  • authorise(role, permission) on every call  │    └──────────────────────────────┘
│  • deterministic rules (src/lib/rules.ts)     │               ▲
│  • audit event per change                     │               │ request: question +
│  • persisted to localStorage (zustand)        │───────────────┘ permitted sources +
│                                               │                 rule-computed context
│ AI client: builds per-agent context,          │
│  records run + trace, enforces contract       │
└───────────────────────────────────────────────┘
```

## Layers

| Layer | Files | Responsibility |
|---|---|---|
| Domain model | `src/lib/types.ts` | Entities with `id`, `workspaceId`, `createdAt`, `updatedAt`, `deletedAt` |
| Seed | `src/lib/seed.ts` | Deterministic synthetic dataset (mulberry32, `SEED = 20261213`) relative to today |
| Rules | `src/lib/rules.ts` | Application flow and checklist, offer readiness, grades and bands, attendance rate, invoice balance and status, timetable conflicts and verified alternatives, progress risk |
| Permissions | `src/lib/rbac.ts` | Permission matrix per role; `PermissionError` |
| Store / API | `src/lib/store.ts` | Every mutation: authorise → validate with rules → write → audit → (simulated) notify |
| Metrics | `src/lib/metrics.ts` | Funnel, attendance by week, fee summary, at-risk list, the six blueprint KPIs |
| AI contracts | `src/lib/ai/agents.ts` | Agent purpose, permitted data, hand-off, approval, Zod schemas, system prompts |
| AI runtime | `src/lib/ai/client.ts`, `src/lib/ai/shared.ts`, `src/app/api/ai/route.ts` | Context building, retrieval, offline answerer, output repair (citations, rule risk, verified proposals), trace recording |
| UI | `src/components/*` | Design system, charts (SVG), console shell, assistant, demo guide |

## AI request lifecycle

1. The UI calls `runAgent(agent, question, opts)`.
2. `buildRequest` collects only what that agent may see:
   - approved materials, or
   - the catalogue, or
   - one student's snapshot, or
   - verified timetable options.

   It retrieves the relevant sources and attaches rule-computed context.
3. `/api/ai` validates the body and checks the rate limit. It then calls Claude with a cached system prompt and a Zod output format.
4. The route falls back to the deterministic answerer in any of these cases:
   - no key is set
   - the request is refused or times out
   - the output fails to parse
   - a network error occurs
5. `toOutput` drops unknown citations, overwrites `risk` with the rule value and keeps only proposals that point at verified options. When it changes anything, the run is marked `repaired`.
6. The run is stored with its trace and labelled by kind:
   - awaiting-approval, for progress and timetable
   - draft, when a hand-off happened
   - suggestion, otherwise
7. Approval happens through `resolveRun`, which is permission-checked and audited. Timetable changes are applied only through `moveSlot`, which re-verifies the placement.

## Safety

- No autonomous high-stakes decisions: offers, grades, risk levels, payments and case outcomes are made by staff.
- Wellbeing cases are confidential. They are visible only with `support.confidential`, and restricted views are audited. Case notes never enter any AI context.
- Guardians see only their linked students, and never their support records.
- Only simulated email, SMS and payments exist.
- Security headers are set: a strict CSP (`connect-src 'self'`), `frame-ancestors 'none'` and `noindex`.

## Production path

- Replace the browser store with API endpoints, keeping the action signatures: auth, CRUD, workflow commands, AI run/feedback, admin audit, demo-reset and health.
- Use Postgres with row-level security on `workspaceId`.
- Use SSO for identity.
- Plug in real email, SMS and payment providers behind the existing notification and payment interfaces.
- Use a vector store for course materials, with the same approved-only filter.
