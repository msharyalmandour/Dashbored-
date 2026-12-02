# Wesync — notes for Claude

- Reply to the owner in Saudi-dialect Arabic; use they/them for unknown pronouns.
- **Two separate identities — don't mix them up:**
  - **The app/product (this repo's UI)** follows *Wesync 2026*: black base `#000`, the moving
    Wesync gradient (`#0D131B → #060D16 → #041232 → #192E79 → #3250A9 → #3C62B4 → #5488BF`,
    blurred 55px, crawling), cream `#efede6` capsule buttons, underlined fields, 9.5px/0.15em
    micro kickers, light-weight display headings, and old-money photography as page covers.
    Owner approved this on 2026-12-01, replacing the previous orange app theme. The whole
    thing is driven by `src/index.css` (theme `black`) plus `src/components/ui/page.tsx`
    and `Card.tsx` — change colors there, never per-page.
  - **Marketing/ad visuals** still follow `marketing/AD_STYLE.md`: Obsidian × Ember
    (black `#080808`, orange `#ff6a00`/`#ff8a24`/`#ffb547`, Tajawal). Owner decided
    (2026-10-01) that the *ad* identity must never change: no per-post style switching.
    The 2026-12-01 app redesign does not touch it.
- Existing Instagram posts workspace: `marketing/instagram-campaign/`.
- Arabic text in generated media must be rendered by our own pipeline (Playwright +
  local font opened via `file://`), never by the image/video model.
- Don't push to `main` directly; PRs only when the owner asks. (Owner asked for a direct
  push to `main` on 2026-12-02 for the Wesync 2026 redesign — that was a one-off.)
- Long-term goals (Wesync Meet vs Zoom/Teams, wow features, 10 usability ideas) live
  in `docs/ROADMAP.md` — owner asked to keep them (2026-10-01). Proposals only; not built.
