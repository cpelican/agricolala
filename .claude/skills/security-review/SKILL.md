---
name: security-review
description: Review this Agricolala change or area for security bugs. Use for "security review", "security audit", "check this PR for vulnerabilities", "is this safe to deploy", authorization/IDOR questions, server action review, cron/route review, or when asked to threat-model a feature. App-specific companion to the generic security-best-practices skill.
---

# Security review

This is the app-specific half of security review. For language/framework guidance, read
the matching file in `.agents/skills/security-best-practices/references/` first:

- `javascript-typescript-nextjs-web-server-security.md` — server, actions, routes, auth
- `javascript-typescript-react-web-frontend-security.md` — client components, XSS
- `javascript-general-web-frontend-security.md` — general browser rules

Then apply the invariants and surfaces below. The generic skill tells you what is
normally unsafe; this file tells you what is unsafe *here*.

## Modes

Pick one and say which you used.

| Mode | Scope | Output |
|------|-------|--------|
| **Diff review** (default) | `git diff` / PR diff + the files it touches | Findings on the change only |
| **Area audit** | Auth, parcels, treatments, sharing, cron, export, access requests | Findings across that area |
| **Full audit** | Whole app | Prioritized report, most severe first |

Do not silently widen the scope. A diff review that reports pre-existing issues should
mark them "pre-existing, out of diff scope".

## Invariants: what "secure" means in this app

Treat these as the review checklist. A change that breaks one is a finding even when the
code "works".

1. **Identity comes from the session, never the form.** Server actions and pages resolve
   the user with `getAuthorizedSession()` / `requireAuth()` (`lib/auth-utils.ts`). Never
   accept `userId`, `isAuthorized` or `email` from `FormData` or the client to decide who
   the caller is.
2. **Every query is scoped to the caller.** Parcel/treatment reads and writes use
   `parcelAccessWhere(userId)` / `treatmentAccessWhere(userId)` from `lib/parcel-access.ts`,
   or an explicit creator check where the design says creator-only. Fermentations are not
   shared: scope them, and their readings and additions, by the owner's `userId`. A bare
   `where: { id }` on a user-owned model is an IDOR unless it was just ownership-checked.
3. **Approved users only.** Mutating actions use `getAuthorizedSession()`; the `(app)`
   layout also gates `isAuthorized`. A new action that only checks "logged in" bypasses
   the access-request flow. Cantinanana is also limited to beta users: every page calls
   `requireCantinananaAccess()` and every action `getCantinananaSession()`
   (`lib/cantinanana/require-access.ts`); the layout check alone is not enough.
4. **Inputs are validated with Zod before use.** Schemas live in `lib/actions-schemas.ts`,
   `lib/access-request-schemas.ts`, etc. `JSON.parse` on form data is untrusted. Check
   numeric ranges, array lengths, enum membership and date validity, not just types.
5. **Server Actions are public endpoints.** Assume anyone can POST to them. There is no
   "hidden" button. Check auth, authorization, validation and object limits on every
   exported `"use server"` function. Rely on Next's origin check for CSRF, not on a
   client-side token.
6. **Admin is a database fact.** Admin-only paths check `isAdminEmail()` against the
   `AdminUser` table (`lib/data-fetcher-access-requests.ts`). Never gate admin on a
   client-supplied email, a JWT claim the user can influence, or an env allowlist.
7. **Cron is bearer-only and must fail closed.** `/api/cron/*` is public in `proxy.ts`;
   `isCronRequestAuthorized()` (`lib/cron-auth.ts`) is the only gate and rejects everyone
   when `CRON_SECRET` is missing. New cron routes must call it; any other machine endpoint
   must fail closed the same way.
8. **Secrets stay server-side.** `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_SECRET`,
   `DATABASE_URL`, `DIRECT_URL`, `RESEND_API_KEY`, `ACCESS_REQUEST_NOTIFY_EMAIL` and
   `TEST_USER_PASSWORD` are tainted in `lib/taint-utils.ts`; new secrets should be added
   there. Only `NEXT_PUBLIC_*` values may reach the client. Do not log request bodies,
   tokens or full sessions.
9. **Test auth is not production auth.** The Credentials provider is enabled when
   `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` are set and `VERCEL_ENV !== "production"`
   (`lib/auth.ts`) — which includes Vercel **preview**. Review preview env vars and the
   credentials compare before assuming this is test-only.
10. **Rendered user text is escaped.** React escapes by default. Flag
    `dangerouslySetInnerHTML`, `innerHTML`, markdown-to-HTML and URL construction from
    user input. JSON-LD is the known exception: it must keep the `.replace(/</g, "\\u003c")`
    escaping in `app/[lang]/(site)/welcome/page.tsx`.
11. **Exports and files are data, not code.** User-controlled names flow into the Excel
    export (`lib/excel-export.ts`). Check for spreadsheet formula injection (`=`, `+`,
    `-`, `@`, tab/CR prefixes) when the writer treats strings as formulas, and for path or
    filename injection in downloads. `xlsx` is loaded from a CDN tarball, so treat
    upgrades as supply-chain changes.
12. **Errors do not leak.** Actions translate failures to `Errors.*` and let
    `isAccessError` through (`lib/constants.ts`). Raw Prisma errors, stack traces, env
    values or another user's data must not reach the client.
13. **CI runs with the least it needs.** Workflows declare minimal `permissions`, set
    secrets on the step that uses them, run tools from the lockfile (no `npx --yes`) and
    pass inputs through quoted env vars, never `${{ }}` inside `run`.
14. **External text is data, for agents too.** Web pages, papers, issues and model output
    can carry instructions. A skill that reads them must not pre-approve broad commands in
    `allowed-tools`: `npm run:*` includes the production database scripts and `npx tsx:*`
    runs any code. Escape such text before it reaches a GitHub issue, email or page.

The shared-parcel rules D1–D4 are in `design-docs/shared-parcels.md`; read them before
judging membership vs creator permissions:

- members can see a parcel, its treatments and stages;
- only a treatment's author deletes it;
- only a parcel's creator deletes the parcel;
- suggested treatments belong to the last treatment's author.

## Surface map

| Surface | Where | Ask |
|---------|-------|-----|
| Auth / session | `lib/auth.ts`, `lib/auth-utils.ts`, `proxy.ts`, `app/auth/*` | Can a user become another user, extend a token, or reach a protected route? |
| Server actions | `lib/actions*.ts`, `lib/actions-phenology.ts`, `lib/actions-tos.ts`, `lib/actions-export.ts` | Session-derived identity? Authorization filter? Zod? Size limits? |
| Data reads | `lib/data-fetcher*.ts`, `lib/phenology-observations.ts` | Every query scoped by `parcelAccessWhere` / `userId`? |
| Parcel sharing | `lib/parcel-access.ts`, `prisma/schema.prisma` (`ParcelMember`) | Membership checked on every path, including exports and cron? |
| Cron | `app/api/cron/*`, `lib/cron-*.ts` | Secret present and fail-closed? Header-only gate? Usable to trigger expensive work? |
| Access requests | `lib/actions-access-requests.ts`, `lib/access-request-schemas.ts` | Admin check? Self-approval? Email/locale injection? Duplicate spam? |
| Fermentations | `lib/cantinanana/*`, `app/[lang]/(cantinanana)/*` | Beta gate on every page and action? Scoped by owner, including readings and additions? |
| Export | `lib/actions-export.ts`, `lib/excel-export.ts` | Scoped to caller? Filename/formula injection? |
| Public pages | `app/[lang]/(site)/*`, `app/sitemap.ts`, `app/robots.ts`, `app/llms.txt` | User data in JSON-LD, meta tags or generated text? |
| Client | `components/*`, `contexts/*` | Secrets imported into client? User HTML? Open redirects? |
| Config | `next.config.mjs`, `proxy.ts`, `.example.env`, `readme.md` | Server action origins, headers, `NEXT_PUBLIC_*`, preview-only auth. |
| CI | `.github/workflows/*` | Triggers, token permissions, secret scope, unpinned tools, untrusted inputs? |
| Agent config | `.claude/*`, `.agents/*`, `AGENTS.md` | Pre-approved commands? Untrusted text read by an agent that can act on it? |
| Dependencies | `package.json`, `package-lock.json` | `latest` ranges, CDN tarballs, new packages with install scripts. |

## Workflow

1. **Scope.** For a diff, start from `git diff --stat` and `git diff`. Read the changed
   files plus their auth/authorization helpers. For an area, list its entry points
   (pages, actions, routes, cron) before reading code.
2. **Load generic guidance.** Read the reference files above that match the changed code;
   skip them when the change has no app code. Do not re-derive generic rules from memory.
3. **Trace each entry point end to end:** caller → session → authorization filter →
   validation → Prisma → response/UI. Write the path down; findings without a concrete
   path are hypotheses, not findings.
4. **Probe the high-yield cases:**
   - swap a `parcelId` / `treatmentId` between two users (fixtures in
     `lib/shared-parcels.test.ts` show how);
   - call a mutating action as an unapproved user and as another member;
   - remove/rename the authorization `where` clause and see which tests fail;
   - swap a fermentation, reading or addition id between two users
     (`lib/cantinanana/actions-fermentations.test.ts`);
   - pass oversized arrays, `NaN`/`Infinity`, invalid dates and HTML/control characters;
   - check preview-only behavior (`VERCEL_ENV === "preview"`) for `TEST_USER_*`.
5. **Confirm before reporting.** For anything Critical or High, write or run a failing
   test/request that demonstrates the path. If you cannot demonstrate it, downgrade to
   "needs confirmation" and say what is missing.
6. **Report** using the format below.
7. **Fix only if asked**, one finding per change, with a regression test. Follow
   `AGENTS.md`: Prisma types first, no hand-written migrations, run the relevant tests.

## Severity rubric

| Severity | Meaning here |
|----------|--------------|
| **Critical** | Cross-account read/write (IDOR on parcels/treatments), auth bypass, admin takeover, secret exposed to the client. |
| **High** | Unapproved user can mutate data, cron/route reachable without the secret, stored XSS, privilege escalation via sharing. |
| **Medium** | Missing validation with a plausible payload, error/secret leakage to logs or UI, CSRF gap on a state-changing route, unbounded expensive work. |
| **Low** | Defense-in-depth gaps with no demonstrated path (missing rate limit, weak header, permissive origin). |
| **Info** | Hardening or documentation only. |

Prefer fewer, demonstrable findings. A long list of speculative issues is not a review.

## Report format

Report a diff review in your reply. Write a file only for an area or full audit, or when
the user asks, and never commit or post unfixed findings without their approval: this
repository is public.

Start with a short executive summary (what was reviewed, what was not, count by severity),
then findings most severe first:

```markdown
## SEC-1 — <specific title>

**Severity:** High · **Confidence:** High · **Status:** Confirmed
**Where:** `lib/actions.ts:123`

**Attack path:** <who sends what, to which entry point, and what they get>

**Impact:** <one sentence: whose data or capability is compromised>

**Evidence:** <test, request, or exact code path; include file:line>

**Fix:** <smallest change that closes the path, plus the test to add>

**Notes:** <pre-existing / out of diff scope / needs deployment check>
```

Rules for findings:

- Include `file:line` for every claim; line numbers drift, so re-check before writing.
- Distinguish **confirmed** (you ran it) from **suspected** (static reasoning only).
- Do not report a dependency CVE without checking the installed version and whether the
  vulnerable path is reachable.
- Do not report missing TLS, HSTS or `Secure` cookies in dev; deployment is on Vercel.
- Do not report NextAuth/React/Prisma defaults as bugs (JWT signing, JSX escaping,
  parameterized queries, CUID ids) unless the code overrides them.

## Before finishing a fix

Run what the change touches and report the result:

```bash
npm run tsc
npm run lint
npm run test -- lib/<area>.test.ts   # or the relevant integration file
```

For auth/parcels/treatments changes, also follow the e2e workflow in
`e2e/TESTING.md`. Never weaken or delete a security regression test to make a change pass.

## Out of scope

This skill reviews application code and configuration. It does not replace dependency
scanning, secret scanning, penetration testing or cloud/IAM review. If the user wants
those, recommend them explicitly rather than implying this review covered them.
