# Monthly research automation

The app encodes agronomic knowledge in code constants, seed rows and design docs. This
automation checks that knowledge against new papers every month and turns actionable
findings into reviewable GitHub issues — in the Agricolala repository, without a local
machine.

## Pipeline

```
scripts/research-config.json   (topics, assumptions, code paths, 5-language queries)
            │
            ▼
scripts/research-scan.ts       OpenAlex works API, one search per topic × language
            │                  → research/findings.json (gitignored)
            ▼
scripts/research-triage.ts     free OpenAI-compatible model (Gemini by default)
            │                  → research/triage-plan.json
            ▼
GitHub issues                  max 5 per run, deduped, labelled, with DOI citations
```

`.github/workflows/monthly-research.yml` runs the two scripts on the first of each month
(`0 6 1 * *`) and on manual dispatch. The job uses `contents: read` and `issues: write`;
findings, plans and digests are uploaded as a 90-day artifact.

## 1. What is searched

`scripts/research-config.json` is the reviewable source of truth. Each topic has:

| Field | Meaning |
|-------|---------|
| `id` | Kebab-case identifier used in issue labels/metadata. |
| `label` | Human title for digest sections and prompts. |
| `assumptions` | Statements the app actually encodes. Contradictions must point at one of these. |
| `codePaths` | Files the triage must inspect (and the only paths a finding may cite). |
| `queries` | One OpenAlex query per language: `en`, `zh`, `fr`, `it`, `es`. |

Current topics: copper, sulfur/powdery mildew, disease forecast models, phenology/BBCH,
organic inputs and biocontrol, regulation/residues, spray coverage/wash-off, soil and
emerging risks, and other grapevine diseases.

The scan asks OpenAlex for `article|review` works published since `--since-days`
(default 120), newest first, **two per topic/language** by default. OpenAlex supports
`filter=language:zh|fr|it|es`, so papers are returned in their original language.

### OpenAlex budget

Each search costs about **$0.001**. A full run is 9 topics × 5 languages = 45 requests,
≈ **$0.045**.

- Without `OPENALEX_API_KEY`, requests share a **$0.10/day budget per network**, so a
  single full run fits but leaves little room; other users on the same IP can exhaust it.
- A free key raises this to **$1/day**. Set `OPENALEX_API_KEY` (and `OPENALEX_EMAIL`) as
  repository secrets. A `429` is retried three times with backoff.

## 2. How findings are triaged

The default model is **`gemini-2.5-flash`** through Gemini's OpenAI-compatible endpoint
(`https://generativelanguage.googleapis.com/v1beta/openai`), using the free
`GEMINI_API_KEY` secret. Override with repository variables:

| Variable | Default |
|----------|---------|
| `RESEARCH_MODEL` | `gemini-2.5-flash` |
| `RESEARCH_MODEL_BASE_URL` | Gemini OpenAI-compatible base URL |

The triage runs **one model call per topic** (not one giant call) and asks for strict
JSON: `contradiction`, `feature`, `regulatory` or `noise`, with confidence, evidence,
affected assumptions, code paths and paper ids. The response is validated before use:

- `paperIds` must exist in the topic's fetched papers — no invented citations.
- `affectedAssumptions` and `codePaths` must be copied from the config.
- Missing abstracts, noise and low-confidence findings are dropped.
- Paper and model text is untrusted: `scripts/research/untrusted-text.ts` escapes Markdown,
  HTML, mentions and links before it reaches an issue. New external fields must use it.
- Malformed JSON is retried once; a failed topic is reported, not fatal.

### Issue quality rules

- Only **high** and **medium** confidence findings become issues.
- At most **5 issues per run** (`--max-issues`).
- Two hidden markers in each body provide dedupe:
  - `<!-- research-fingerprint: … -->` — topic + kind + normalised title;
  - `<!-- research-papers: ["doi:…"] -->` — evidence already cited by any issue.
- A finding already covered by an open **or closed** research issue is skipped.
- Issue bodies cite the DOI, quote the abstract's result, name the exact app assumption
  and suggest one concrete next step. They never change agronomic logic directly.

### No-model / model-failure fallback

If `GEMINI_API_KEY` is absent, or every topic fails, the triage opens **one digest issue**
(`research-needs-triage`) listing papers, assumptions and code paths for manual review.
The digest is deduped by month. Nothing is silently lost.

## 3. Running it

### In GitHub

Actions → **Monthly research scan** → **Run workflow**. Inputs: `dry_run`, `since_days`,
`per_page`, `languages`, `topics`, `max_issues`. Scheduled runs use the defaults.

Scheduled workflows only run from the default branch, and GitHub disables schedules after
60 days without repository activity; re-enable from the Actions tab if that happens.

### Locally

```bash
# Needs OPENALEX_API_KEY / OPENALEX_EMAIL in the environment (optional but recommended)
npm run research:scan -- --since-days 120 --per-page 2
npm run research:triage -- --dry-run

# Narrow a run while iterating
npm run research:scan -- --languages en,it --topics copper --per-page 3
```

`--dry-run` writes `research/triage-plan.json` (and `research/digest.md` without a key)
and makes no GitHub calls. To publish locally, `gh auth login` with `repo` + `workflow`
scopes and omit `--dry-run`.

## 4. Adding a topic or assumption

1. Edit `scripts/research-config.json`; keep ids kebab-case and provide all five queries.
2. Put the assumption in the exact wording the app encodes, and point `codePaths` at the
   file(s) that contain it.
3. Run `npx vitest run scripts/research` and `npm run research:triage -- --dry-run`.
4. If the assumption is also documented, update the matching design doc.

## 5. Limits and non-goals

- **Abstracts only.** The scan does not download PDFs; paywalled or abstract-less papers
  are weak evidence. A single trial is reported as such.
- **Language coverage depends on OpenAlex metadata.** Some journals are missing language
  tags, so a query can return fewer results than expected.
- **No automatic code changes.** Findings are proposals; a human (or a separate agent)
  reviews the paper and decides.
- **Free-tier quotas.** Gemini free limits and the OpenAlex budget can delay a run; the
  digest fallback keeps the pipeline useful when the model is unavailable.
- **Not a full regulatory monitor.** It checks the assumptions listed in the config, not
  every jurisdiction or label.
