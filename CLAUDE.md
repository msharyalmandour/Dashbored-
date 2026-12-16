# Wesync — notes for Claude

- **Other agents (Grok, other Claude sessions) work on this repo too** — owner asked 2026-12-08 that we work together.
  Shared rules: `AGENTS.md`; who-does-what log: `docs/WORKLOG.md`. Read both first, log your work, review the other agent's PRs.
- **IDENTITY: WE / SYNC (owner approved 2026-12-16, master prompt v3 §2) — overrides every colour/logo/font note below.**
  Full rules: `AGENTS.md` §5. Tokens: `src/styles/tokens.css` (`--wx-*`). Black `#0A0A0A`, Wesync blue `#3D5AFE`
  (small blue text on black `#6585FF`), gradient `#A9C4FF → #6585FF → #3D5AFE → #2C46EC` for backgrounds only, cream `#EFEDE6`
  (primary button on black, black text), white, neutral greys. Never blue on cream. No orange/gold/pink/purple/green, no old
  navy gradient or `#9DB4FF`. Logo = the owner's vector files in `public/brand/` (never redraw it in code or fake it with a font;
  one solid colour; min 24px tall, below that WE alone; components `WLogo`/`WMark`/`BrandSplash`/`BrandLoader`).
  Fonts self-hosted via @fontsource: IBM Plex Sans Arabic (body), Alexandria (Arabic headings), Anton (English headings).
  The older notes below (orange, Amiri/gold, W wave logo, home colour cards, the 2026-12-08 and 2026-12-12 colour laws) are history only.
- **COLOUR LAW (owner, 2026-12-12) — (superseded 2026-12-16 by WE / SYNC above):** the owner chose the master-prompt palette:
  pure black `#000000`, Wesync blue gradient `#0D131B → #192E79 → #3250A9 → #5488BF` (sparingly), accent `#9DB4FF`,
  cream primary buttons `#EFEDE6` with dark text `#0D131B`, neutral greys. **No orange anywhere** (the home exception is over).
  Source of truth: `src/styles/tokens.css` (`--wx-*`). Full text: `AGENTS.md` §5.
- **HOME exception (2026-12-09) ended 2026-12-12:** the owner's palette choice removed the orange/yellow/mint home cards;
  home cards now use cream, accent and the blue scale with dark text. PINK AND PURPLE stay BANNED. Glossy 3D / AI decorative images
  stay banned (only real product UI, functional flat illustrations, or real photos with meaning). Home and each section landing
  must fit one screen on desktop (`useFitScreen`); phones scroll normally.
- **2026-12-08 owner chose BLUE over orange for the site** («لا ما نظل» على البرتقالي) and shipped Grok's blue look
  (`src/styles/opal.css`) to production. This overrides the orange/section-colour notes below for the SITE; leftover orange is cleanup debt.
- Reply to the owner in Saudi-dialect Arabic; use they/them for unknown pronouns.
- Marketing/ad visuals follow `marketing/AD_STYLE.md`: **one fixed identity** — Obsidian × Ember
  (black `#080808`, orange `#ff6a00`/`#ff8a24`/`#ffb547`, Tajawal) taken from the site itself. Owner decided
  (2026-10-01) it must never change: no cobalt blue, no meadow/green, no per-post style switching.
  Site redesign (owner approved 2026-11-28): big titles and big numbers use Amiri (gold gradient), everything else Tajawal;
  Wesy is always present (cartoon cutouts in `public/lux/wz-*.webp`); home = `src/components/home/LuxHome.tsx` (`lh-` classes),
  section scenes = `src/components/LuxSectionScene.tsx` + `src/styles/lux-global.css`. Canvas «كل الأقسام» holds the full design.
  Owner REVERSED the orange-only rule for the SITE on 2026-11-28 («نكسر الألوان», chose the bold Skillshare-like set): orange stays
  the brand/primary-button colour; each section has its own accent via `data-sec` → `--sec` (search purple #7B61FF, write mint #3ED6A0,
  collect yellow #FFC93C, supervisor pink #FF7AA8, chat #A08CFF, calendar #5EE0C0, team orange); home cards use `--c`. Dark background stays.
  Marketing visuals still follow AD_STYLE until the owner says otherwise.
- Existing Instagram posts workspace: `marketing/instagram-campaign/`.
- Arabic text in generated media must be rendered by our own pipeline (Playwright +
  local font opened via `file://`), never by the image/video model.
- Don't push to `main` directly; PRs only when the owner asks.
- Long-term goals (Wesync Meet vs Zoom/Teams, wow features, 10 usability ideas) live
  in `docs/ROADMAP.md` — owner asked to keep them (2026-10-01). Proposals only, except Wesync Meet:
  owner decided 2026-11-12 to build it now on LiveKit, transcript only (no video recording) in v1.
- Wesync Meet big plan + exact status is saved in `docs/ROADMAP.md` («Wesync Meet الكبير»). Owner paused it
  2026-11-27 and said we WILL come back: next is the supervisor joining the call (A6), then A2–A5.
- Product/pricing/marketing decisions follow the owner's validation rule (2026-10-27): pick a precise
  user segment → find the problem that recurs for them → test the fix with real users → measure
  **repeat usage** (weekly active teams, members active per team, supervisor activity, actual payment),
  never compliments, likes, sign-up counts or "I'd pay" survey answers alone.
- Release announcements (owner asked 2026-11-27): after a user-facing release, insert a row into
  `public.app_updates` (title, lines[], closing) — the `app-updates` function (pg_cron every 10 min) posts it once as a
  Wesy card in every team chat and emails every member with email reminders on. Show the owner the text first.
- If wesyncapp.com shows an old page or nothing at all: first check the domain, not the cache. 2026-11-28 the site was
  down because the registrant email (ICANN) was never verified → Vercel suspended the domain (nameservers empty,
  "Couldn't resolve host name"); old visitors saw the service-worker copy. Check with Vercel get_domain /
  get_domain_contact_verification and Supabase net.http_get('https://wesyncapp.com/version.json').
