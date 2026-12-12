# WESYNC — Rubric Engine Audit (Phase 1)

> Phase 1 of the rubric-driven research engine (master prompt, section 1 and 25).
> Audit only: **no code, schema or config changes in this PR.**
> Audited branch: `claude/nursync-nursing-research-app-doh9az` at `bc2523e` (2026-12-10).

## ملخص بالعربي

- **الأساس جاهز وما نبنيه من الصفر.** فيه أصلًا: تحليل ملفات الدكتورة لمتطلبات مع ملف وصفحة واقتباس متحقَّق منه (`workspace-agent` → `project_requirements`)، رفع وقراءة PDF/Word/صور (`drops`)، مكتبة دراسات من PubMed وOpenAlex وCrossref، محاضر الاجتماعات ومهامها، نموذج الأخلاقيات، روابط المشرف/ة، درايف، تنبيهات إيميل وجوال وواتساب.
- **الخطة:** كل مرحلة توسّع الموجود بدل ما تبني نسخة ثانية. أكبر النواقص: تصنيف المتطلبات (A–D) والثقة والتعارضات، محرك المواعيد العكسي، الجاهزية بأبعادها، تقييم الزملاء، روابط مراجعة محددة ولها انتهاء، وإعداد أول مرة بسؤال بكل شاشة ينحفظ بالقاعدة.
- **الحالة الحالية:** `npm run build` ينجح، و`npm test` ينجح (٥١ ملف، ٣٠٧ اختبار).
- **قرارات تحتاجك قبل المرحلة ٢** (التفاصيل في القسم ٩):
  1. **الألوان:** البرومبت يطلب `#0D131B → #192E79 → #3250A9 → #5488BF` وزر كريمي `#EFEDE6`، وقانون اللون بالريبو (`AGENTS.md` §٥) يقول أزرق `#102454 #1a3d8c #4c8df6 #8eb4ff` وزر أبيض، والرئيسية لها استثناء ألوان (برتقالي وأصفر ونعناعي). أي واحد يمشي؟
  2. **مشروع لكل فريق:** القاعدة الحالية تربط كل حساب بفريق واحد وكل فريق بمشروع واحد. أقترح نخليها كذا (الطالب لحاله = فريق من شخص).
  3. **صفحات البحث بالإنجليزي دايمًا** (المقترح، المنهجية، الأدبيات) — قرار سابق منك. البرومبت يقول عربي أولًا بكل مكان. نخليها؟
  4. **قاعدة البيانات:** حسب `AGENTS.md` أي SQL يروح في `supabase/PENDING_*.sql` وأنت تشغّله. كل مرحلة فيها جداول بتجيك بهالطريقة، والكود ما يندمج قبل ما يتشغّل الـSQL.

---

## 1. Stack and architecture (as found)

| Area | What the repo actually uses |
|---|---|
| Frontend | React 19 + TypeScript 6, Vite 8, Tailwind 4, React Router 7 with **HashRouter** (`src/Root.tsx`), PWA (`vite-plugin-pwa`), three.js / R3F for a few scenes |
| Hosting | Vercel (`vercel.json`), static `dist/` + one Node function `api/minutes-pdf.js` (Puppeteer + `@sparticuz/chromium`). Every merge to the production branch deploys wesyncapp.com |
| Backend | Supabase: Postgres with RLS on every table, Auth, Storage, Edge Functions (Deno) in `supabase/functions/*` (21 functions), `pg_cron` |
| Data access | Mostly direct from the browser with the anon key under RLS (`src/lib/supabaseClient.ts`, hooks in `src/hooks/*`); privileged work in Edge Functions with the service role |
| Auth | Supabase email auth; `handle_new_user` creates `profiles`. Helpers `my_team_id()`, `my_research_project_id()`, `team_can_write()` (subscription/trial gate) drive RLS |
| AI | Anthropic SDK in Edge Functions (`ai-assist`, `project-agent`, `workspace-agent`, `research-agent`, `drop-read`, `drop-sort`, `study-tools`, `agent-skills`, `chat-intel`, `commit-extract`). Monthly per-team limits in `agent_runs` / `ai_usage_daily`; AI locked behind the subscription |
| Payments | Moyasar (`src/lib/moyasar.ts`, `moyasar-webhook`), manual payment proofs, founder and per-person pricing |
| Integrations | Google Drive (per-project OAuth + a service-account team drive), Resend email, Web Push, WhatsApp via Twilio, LiveKit (Wesync Meet), ElevenLabs (voice), scholarly APIs (PubMed E-utilities, OpenAlex, Crossref, Semantic Scholar, SerpAPI) |
| i18n | `src/lib/i18n.ts`: Arabic source strings wrapped in `tr()`, English dictionaries in `src/i18n/en/*.json` (61 files). Switching language reloads the page and sets `<html dir>`. Research-writing pages are English-only by owner decision; supervisor pages default to English |
| Tests | Vitest, 51 files / 307 tests, all passing. Deno `*_test.ts` files in functions exist but are not run by `npm test`. No end-to-end framework |
| Docs / process | `AGENTS.md` (shared rules with Grok and other agents), `docs/WORKLOG.md`, `docs/ROADMAP.md`, `CLAUDE.md` |

### Data model, the parts that matter for the engine

- **Tenant unit = team.** `profiles.team_id` (one team per person), `research_projects.team_id` is **unique** (one project per team). Individual students are effectively a team of one.
- Roles: `profiles.role in ('leader','member')` plus `is_super_admin`. **The supervisor is not a user role**: access is through the team `share_token` (UUID, rotatable via `rotate_share_token`, no expiry, whole-team scope), a doctor code (`supervisor_codes`, `join_doc_code`) and many `supervisor_*` security-definer RPCs, with `supervisor_audit` logging.
- About 77 tables. The ones the engine builds on:
  - `project_requirements` (2026-12-09): `kind`, `title`, `detail`, `due_date`, `weight` (text), `source_file`, `source_page`, `source_quote`, `verified`, `status in (suggested, approved, dismissed)`.
  - `drops`, `drop_items`, `drop_results` + storage bucket `drops`: the "throw in everything" pipeline with extracted text, page counts, OCR flag, sha256 cache, undo.
  - `files` (`category in (general, meeting-minutes)`, Drive file ID), `research_projects`, `research_stages` (**10 fixed stage keys** by check constraint), `tasks` (`section_key`, status includes a stored `overdue`), `project_checklists`, `project_memory`.
  - Literature: `evidence_papers` (+ aim, sample, country, data collection columns), `research_themes`, `paper_themes`, `paper_screening`, `research_search_queries`, `literature_search_log`.
  - Writing: `proposal_sections`, `proposal_section_drafts`, `research_writing`, `section_authorship`, `section_comments`, `project_outputs`.
  - Meetings: `meeting_minutes`, `minutes_actions` (+ `create_minutes_actions`), `minutes_approvals`, `meeting_bookings`, `meet_calls`, `decision_requests`, `extension_requests`.
  - Ethics: `ethical_approval` (full form, `outcome in (pending, granted, amendments, rejected)`, `approval_letter_file_id`).
  - Notifications: `push_subscriptions`, `push_config`, `reminder_log` (dedupe), `supervisor_email_subscriptions`, `whatsapp_links`; in-app notifications are **computed client-side** (`src/lib/studNotifs.ts`), not stored.
  - Wesy: `wesy_threads`, `wesy_messages`, `wesy_projects`, `wesy_profile`, `wesy_mood`, `ai_conversations`.
  - Onboarding: `setup_events` (fixed step list), `teams.university`.

## 2. Existing features relevant to the master prompt

| Prompt section | What already exists | Where |
|---|---|---|
| 3 Onboarding | Several overlapping flows: `/start`, `/quest` (3 steps, progress in `localStorage`), `SetupGuide`, `HomeOnboarding`, `FirstWeekCard`, `TourGuide`, `AgentKickstart` | `src/pages/Start.tsx`, `src/pages/Quest.tsx`, `src/components/setup/*`, `src/components/home/*` |
| 4 Upload | Drag-and-drop anywhere, PDF (unpdf), DOCX, images, scanned PDFs via Claude document input, links; size limits; sha256 reuse; undo | `supabase/functions/drop-read`, `drop-sort`, `src/components/drop/*`, `src/hooks/useDrop.ts` |
| 5 Rubric analysis | `workspace-agent` action `extract`: per-page text → requirements with file, page and quote; the server checks the quote really appears on that page (`verify.ts`) and sets `verified` | `supabase/functions/workspace-agent` |
| 6 Review | Requirements are `suggested` until the team approves or dismisses; approvals feed `project-agent` context | `src/hooks/useWorkspaceData.ts`, `src/components/workspace/PlanTab.tsx`, `useAgentRun.ts` |
| 7 Roadmap | `workspace-agent` action `plan` (approved requirements → stages and subtasks for review), `research_stages`, `PhaseTracker`, `Planner`, calendar | `src/lib/planner.ts`, `src/pages/Planner.tsx`, `CalendarPage.tsx` |
| 8 Cards | Kanban tasks, stage modal, task comments and links | `TasksKanban.tsx`, `StageModal.tsx`, `TaskComments.tsx` |
| 9 Methodology | Methodology page and templates, StatsStudio (survey data analysis Q&A), search strategy (PICO keywords) | `Methodology.tsx`, `data/methodologyTemplates.ts`, `StatsStudio.tsx`, `SearchStrategy.tsx` |
| 10 Literature | Real search over PubMed E-utilities, OpenAlex, Crossref, Semantic Scholar, optional SerpAPI; model returns candidate numbers only (no invented papers); themes, screening, literature table, reference import/export, Scholar hand-off | `research-agent`, `project-agent/scholarly.ts`, `lib/citation.ts`, `lib/referenceIO.ts`, `lib/scholarBridge.ts` |
| 11 Ethics | Full application form and Word export, outcome and approval letter file | `EthicalApproval.tsx`, `lib/ethicalApprovalExport.ts` |
| 12 Team | Invites (share links, invite slots), team chat with voice, presence, contribution metric from tasks only, commitments, task balance | `Team.tsx`, `lib/contribution.ts`, `lib/commitments.ts`, `lib/taskBalance.ts` |
| 13 Supervisor | Token link dashboard, report, meet, email actions, comments on sections, decision and extension requests, minutes approval, availability and bookings, audit table | `src/pages/Supervisor*.tsx`, `src/components/sup*/*`, `supervisor_*` RPCs |
| 14 Drive | Per-project OAuth with encrypted refresh token (`DRIVE_TOKEN_KEY`), upload function, service-account team drive with member sync | `drive-upload`, `drive-team`, `DriveCard.tsx`, `lib/driveTeam.ts` |
| 15 Minutes | Manual, live (transcript) and AI-drafted minutes, action items → tasks, PDF export, supervisor approval | `MinutesNew/Live/Doc.tsx`, `minutes_*`, `api/minutes-pdf.js` |
| 16 Notifications | Daily/weekly email (`team-digest`, Resend), web push (`push-notify`), WhatsApp bot, in-app bell, `reminder_log` dedupe | functions above, `NotificationsBell.tsx`, `lib/taskReminders.ts` |
| 18 Readiness | Only meeting readiness and stage/writing progress percentages | `meetings/ReadinessCard.tsx`, `lib/progress.ts`, `lib/writeProgress.ts` |
| 19 Wesy | Already named «ويسي / Wesy» (no "WESYNC AI" string in `src/`); chat with modes, saved threads, projects, project memory, profile ("Wesy knows you"), global drop | `WesyChat.tsx`, `project-agent` `chat`, `wesy_*` |
| 20 Dashboard | Three home variants: `HomeDash` (current, `ox.css`, colour exception), `LuxHome`, `GlassHome` | `src/components/home/*` |
| 21 Journey | Viva practice, full document export to Word, outputs (Word/PDF/PPT/Excel) | `Viva.tsx`, `FullDocumentExport.tsx`, `lib/wordExport.ts`, `lib/outputs.ts` |

## 3. Technical limitations, duplication and debt

1. **One project per team, one team per person** (unique `research_projects.team_id`, single `profiles.team_id`). Fine for the engine if "individual project" = team of one; true multi-project needs a larger migration.
2. **Supervisor access is a non-expiring whole-team token.** The prompt asks for signed, expiring, per-submission, revocable review links. Rotation exists; expiry and scope do not.
3. **Fixed enums by check constraints:** `research_stages.stage_key` (10 keys), `files.category` (2 values), `setup_events.step`, `project_requirements.kind/status`. Configurable stages and new states need constraint changes, done carefully so existing rows stay valid.
4. **Requirement model is close but not enough:** no classification A–D, numeric confidence, section/heading, chapter, numeric weight + weight type, priority, conflict record, "needs confirmation" state, or link from tasks to requirements (tasks only have a free `section_key`).
5. **Planning is AI-only.** No deterministic backward-scheduling engine, no task dependencies, no "behind schedule" detection beyond overdue tasks.
6. **Readiness** is percentage/checkbox based; no separate dimensions, no review states per requirement.
7. **In-app notifications are not persisted** and there are no per-type/per-schedule preferences (only an email on/off flag and push toggle).
8. **Onboarding is duplicated** across 7 components and stores progress in `localStorage` (`/quest`), so it does not resume across devices.
9. **Three home dashboards and four landing pages** live side by side; ~50 CSS files with overlapping prefixes. Colour debt: orange hex values appear 72 times in 25 files under `src/`.
10. **Model IDs are inconsistent** across functions (`claude-sonnet-5`, `claude-sonnet-5-5`, `claude-haiku-4-5`, `claude-haiku-5-5`). Worth confirming against the account before adding new AI calls; not changed here.
11. **Contribution** is measured from tasks only; no meetings, summaries or reviews; no peer evaluation.
12. **Literature:** `evidence_papers` has no DOI/PMID columns or "verified" flag, no per-member study assignment, no limitations field in the shared summary.
13. **Drive:** no fixed folder structure (01–06), no explicit status states (syncing, failed, expired) or file-ID mapping for every WESYNC document type.
14. **Tests:** Deno function tests are not wired into `npm test`; no e2e or RTL/LTR visual checks. Bundle is large (`exceljs` ~930 kB chunk, ~6.2 MB precache).
15. **Process:** other agents (Grok) work on the repo at the same time; `AGENTS.md` requires reading `docs/WORKLOG.md` before touching files. Each phase must check it to avoid conflicting edits.

## 4. Required database changes (to be delivered as `supabase/PENDING_*.sql` per phase)

All additive and reversible (new tables, new nullable columns, widened check constraints). No drops, no data rewrites.

| Phase | Change |
|---|---|
| 3 | `project_requirements`: add `classification` (official / program / best_practice / unverified), `confidence numeric`, `section_heading`, `chapter_id`, `weight_value numeric null` + `weight_type`, `priority`, widen `status` to add `needs_confirmation`, `in_progress`, `submitted`, `ai_reviewed`, `needs_revision`, `meets_criteria`, `approved_by_reviewer`, `not_applicable`. New: `research_documents` (type, version, link to `drop_items` / `files`), `requirement_conflicts`, `research_chapters`, `task_dependencies`, `tasks.requirement_id`, `activity_log` (or reuse `app_events`) |
| 4 | `onboarding_state` (per profile: current step, answers jsonb, completed_at); profile fields: college, department, level, program, time zone, preferred language |
| 8 | `research_milestones` (official vs suggested date, confirmed flag); relax `research_stages.stage_key` to allow custom stages |
| 10 | `contribution_events`, `peer_evaluations` (+ settings on team) |
| 11 | `review_links` (scope, expires_at, revoked_at), `document_versions`, `feedback_requests` |
| 12 | `evidence_papers`: `doi`, `pmid`, `verified_at`, `limitations`, `assigned_to` |
| 14 | `sample_trackers`; ethics status values + evidence rule |
| 16 | `notifications` (persisted in-app), `notification_preferences` (type × channel × schedule) |
| 17 | `drive_folder_mappings`, connection status column |
| 18 | `readiness_evaluations`, `ai_reviews` |
| 21 | `publications`, `journal_submissions` |

## 5. Existing AI capabilities and the guardrails to keep

- Anti-fabrication pattern is already in place and should be reused everywhere: the model returns **indexes only** (study numbers, requirement codes, file + page) and the server joins them to real rows; quotes are verified server-side; unsourced paragraphs are marked "needs a source".
- Everything AI produces is a **suggestion** saved only after a human approves.
- Per-team monthly limits and the subscription lock are enforced server-side in each function. New engine actions will use the same `agent_runs` limits.
- AI cost note: each new extraction or review call uses the existing `ANTHROPIC_API_KEY` and adds Anthropic usage cost. Every phase that adds AI calls will state its expected calls and limits in the PR.

## 6. Missing integrations and configuration

| Need | Status | What the owner would configure |
|---|---|---|
| Anthropic | Present (`ANTHROPIC_API_KEY`) | Nothing new; confirm model IDs |
| PubMed / Crossref / OpenAlex | Present, free | `SCHOLARLY_CONTACT` email (polite pool) if not set |
| Google Scholar | Via SerpAPI only if `SERPAPI_KEY` is set (paid) | Optional. Without it: "open in Google Scholar" hand-off (already built) |
| Google Drive OAuth | Present (`GOOGLE_OAUTH_CLIENT_ID/SECRET`, `DRIVE_TOKEN_KEY`) | Possibly a new redirect/scope review in Phase 17 |
| Email (Resend) | Present | Nothing new |
| Web Push | Present (`push_config`, `PUSH_CONTACT`) | Nothing new |
| Signed review links | Missing | A signing secret (new Supabase secret) in Phase 11 |
| E2E tests | Missing | Free dev dependency (Playwright) in Phase 22; no account needed |

No phase requires buying a service. Nothing will be subscribed to.

## 7. Implementation plan mapped to the 22 phases

Rule for every phase: branch `wesync/phase-NN-<name>` from the latest production branch, one PR into `claude/nursync-nursing-research-app-doh9az`, SQL as `supabase/PENDING_*.sql` for the owner to run **before** merging, `npm run build` + `npm test` green, screenshots in Arabic RTL and English LTR at 390 px and desktop, WORKLOG line.

| # | Phase | Build on | New work |
|---|---|---|---|
| 1 | Audit | — | This document |
| 2 | Tokens, i18n/RTL, naming | `src/styles/tokens.css`, `opal.css`, `lib/i18n.ts` | One token set per the colour decision; remove leftover off-palette colours outside agreed exceptions; translation coverage check script; confirm «ويسي / Wesy» everywhere (already true in `src/`) |
| 3 | Database and core architecture | `project_requirements`, `drops`, RLS helpers | Section 4 phase-3 SQL, typed data layer (`src/data/types.ts`), activity log, tests for RLS-shaped helpers |
| 4 | Light onboarding | `/quest`, `setup_events`, `create_research_project_for_team` | One question per screen, server-saved progress and resume, skip → "Pending information"; retire duplicate flows only after the new one replaces them (no feature removed) |
| 5 | Document upload | `drop-read`, bucket `drops` | Document type per file (rubric, brief, guidelines…), status per file, remove/replace, auto-start analysis |
| 6 | Rubric analysis engine | `workspace-agent` `extract`, `verify.ts` | Classification A–D, confidence, section heading, weights kept empty when absent, conflict records, "needs confirmation"; tests on sample PDF/DOCX fixtures |
| 7 | Review and confirmation | `PlanTab`, `useWorkspaceData` | «متطلبات بحثك جاهزة» screen: chapters, criteria, deadlines, missing, unverified, conflicts; confirm/edit/add; plan only after confirm |
| 8 | Roadmap and deadlines | `workspace-agent` `plan`, `planner.ts`, `research_stages` | Deterministic backward scheduler (tested), official vs suggested dates, dependencies, impossible-date and behind-schedule warnings, roadmap from the rubric not 5 fixed chapters |
| 9 | Requirement cards and modals | `TasksKanban`, `StageModal` | Requirement cards + modal (A–I), Wesy actions wired to `project-agent` |
| 10 | Team and contribution | `contribution.ts`, `Team.tsx`, `team-digest` | Fact-based contribution events, private aggregated peer evaluation with on/off, exportable report, gentle reminders |
| 11 | Supervisor review loop | share token, `supervisor_*` RPCs, `supervisor_audit` | Scoped expiring signed links, feedback requests, document versions, supervisor-only "Approved by authorized reviewer", feedback → tasks after confirm |
| 12 | Literature and references | `research-agent`, `evidence_papers`, themes, `citation.ts` | DOI/PMID verification (Crossref, PubMed), unverified flags, APA 7, study assignment per member, summary template incl. limitations |
| 13 | Methodology and statistics | `Methodology.tsx`, templates, StatsStudio | PICO/PEO/SPIDER builder, design templates, sample-size guidance (labelled), test explainer |
| 14 | Ethics and data collection | `ethical_approval`, surveys, interviews, collect stations | Checklist from rubric + regulations, countdown, approval only with uploaded evidence, sample tracker |
| 15 | Meeting minutes | `minutes_*`, live minutes | Structured AI draft → confirm → action items linked to requirement, Drive sync, notify |
| 16 | Notifications | `push-notify`, `team-digest`, WhatsApp, `reminder_log` | Persisted in-app notifications, preferences per type/channel/schedule (3d, 1d, same day, custom), translated, deduped by cron |
| 17 | Google Drive | `drive-upload`, `drive-team`, `drive_connections` | 01–06 folder structure, status states, file-ID mapping, never "connected" before a real API call succeeds |
| 18 | Readiness engine | progress helpers | Dimensions, requirement states, visible scoring method, AI evaluations labelled as such |
| 19 | Wesy assistant and inbox | `project-agent` chat, `wesy_*`, `GlobalDrop` | Context from confirmed rubric/requirements/roadmap; inbox filing with confirmation for uncertain items |
| 20 | Main dashboard | `HomeDash` | Priority order A–I, «وصلتوا وين؟» indicator; one home instead of three (variants kept until the owner agrees to retire them) |
| 21 | Full journey | `research_stages`, Viva, exports | Configurable stages, final checklist, one formatted export, defense questions from the research, publication tracking |
| 22 | E2E and production verification | Vitest | Playwright flows for onboarding → launch, RTL/LTR checks, Deno tests in CI, production smoke checklist |

## 8. Risks and dependencies

- **Every merge goes live immediately** (Vercel on the production branch). Large phases should ship behind a flag or an unlinked route until the owner is ready.
- **SQL is run by the owner.** A phase whose code needs new columns must not be merged before its `PENDING_*.sql` has been applied.
- **Parallel agents** may edit the same files (home, styles, onboarding). Check `docs/WORKLOG.md` at the start of each phase.
- **Colour rules conflict** between the master prompt, `AGENTS.md` §5 and the home exception in `CLAUDE.md` (decision 1 below). Phase 2 is blocked on it.
- **Language rule conflict:** research pages are English-only today; the prompt asks for Arabic-first everywhere (decision 3).
- **AI cost** grows with new extraction, review and readiness calls; limits stay server-side.
- **Data safety:** existing teams have real requirements, papers, minutes and tasks; all migrations are additive, and old rows map to the new states (e.g. `approved` → confirmed).
- **Supervisor privacy and PDPL:** scoped expiring links and audit logging are prerequisites before sending drafts to supervisors by link.

## 9. Decisions needed from the owner

1. **Colour system for Phase 2:** master-prompt palette (`#0D131B → #192E79 → #3250A9 → #5488BF`, accent `#9DB4FF`, cream button `#EFEDE6`) or the current `AGENTS.md` §5 colour law (`#05060c/#0c0e14`, `#102454/#1a3d8c/#4c8df6/#8eb4ff`, white button)? And does the home colour exception stay?
2. **Keep one project per team** (individual = team of one)? Recommended for now.
3. **Research-writing pages English-only**, or Arabic-first like the rest?
4. **SQL delivery:** confirm the `supabase/PENDING_*.sql` route (owner runs it) for every phase.
5. **Model IDs:** confirm which Anthropic model IDs the account should use, so new engine calls use one consistent set.
