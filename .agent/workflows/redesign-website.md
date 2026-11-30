---
description: Redesign the entire website with a Vercel-style theme using shadcn/ui, page by page
---

Follow `AGENTS.md` at the project root as the source of truth for rules, design tokens, component mapping and page blueprints. Work through these phases in order. Commit after each one.

## Phase 0: Safety net
1. Confirm this is a git repo (else `git init`) and make a baseline commit.
2. Create branch `redesign/shadcn-vercel`.
3. Make sure the project installs and builds as-is. Note any pre-existing errors in the report so they are not blamed on the redesign.

## Phase 1: Audit (read-only)
1. Identify the framework, package manager, router type, styling approach and existing UI libraries.
2. List every route/page/template, plus shared pieces (header, footer, modals, forms, widgets).
3. For each page record: purpose, sections, components, forms/integrations, images, and SEO metadata.
4. Write **`AUDIT.md`** with a sitemap table (route → purpose → sections → notes) and a list of risks (forms, auth, CMS, third-party scripts).

## Phase 2: Plan (stop for approval)
1. Choose the stack path from AGENTS.md §2.
2. Write **`REDESIGN_PLAN.md`**: the new page-by-page structure using the blueprint in AGENTS.md §5, which shadcn components go where, the new folder structure, and the order of work.
3. **Stop and show me the plan.** Only continue after I approve (or immediately if the stack path needs no migration and nothing is destructive).

## Phase 3: Foundation
1. Install Tailwind (if missing) and run `npx shadcn@latest init` (new-york, neutral, CSS variables).
2. Install Geist fonts, `next-themes`, `lucide-react`.
3. Apply the tokens from AGENTS.md §3 in `globals.css` for both light and dark.
4. Add every shadcn component the plan needs in one go (`npx shadcn@latest add ...`).
5. Build the shared shell: `header`, `footer`, `section`, `page-header`, `cta-banner`, theme toggle, root layout.
6. Verify the build. Commit.

## Phase 4: Page-by-page redesign
For each page in the plan, in this order: Home → main landing/service pages → detail templates → About → Blog/Docs → Contact → Legal → 404.

For every page:
1. Rebuild it from the blueprint using the shell and shadcn components.
2. Move all existing content in, with nothing dropped.
3. Keep metadata, routes and integrations intact.
4. Check light/dark and mobile/desktop.
5. Tick the page off in `REDESIGN_PLAN.md` and commit (`feat(page): redesign <name>`).

Extract anything used on 2+ pages into `components/site/` instead of duplicating.

## Phase 5: Polish
1. Consistency pass: spacing scale, heading sizes, button variants, card styles, focus states.
2. Add loading (`skeleton`), empty and error states where data is fetched.
3. Add subtle motion as per AGENTS.md §3.5, honoring reduced motion.
4. Remove dead CSS, unused components and leftover old styles/libraries.

## Phase 6: Verification
1. Run build, lint and type-check. Fix everything.
2. Open the site in the browser and check every page at 375, 768, 1024 and 1440 px in both themes. Take screenshots.
3. Run Lighthouse on the home page and one inner page. Fix anything under 90.
4. Test every form, link, menu and dialog.

## Phase 7: Handoff
Write **`REDESIGN_REPORT.md`** covering: what changed per page, components used, new folder structure, any copy you altered, anything skipped or needing my decision, and how to run/deploy. Give me a short final summary.
