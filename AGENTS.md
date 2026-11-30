# Website Redesign Brief: Vercel-style theme with shadcn/ui

You are redesigning this entire website. The goal is a clean, modern, Vercel/Geist-style look built entirely on **shadcn/ui** components and **Tailwind CSS**, with every page organized consistently.

Read this file fully before doing anything. Then follow `.agent/workflows/redesign-website.md`.

---

## 1. Non-negotiable rules

1. **Never lose content.** Every piece of copy, image, link, form, and feature that exists today must exist after the redesign (you may reword headings for clarity, but flag any copy you change in the final report).
2. **Never break routes, SEO or functionality.** Keep all URLs, metadata (title, description, OG tags), sitemaps, redirects, analytics, forms, and API calls working. If a URL must change, add a redirect.
3. **Work on a new git branch** (`redesign/shadcn-vercel`). Commit after each phase. If the folder is not a git repo, run `git init` and make a baseline commit first.
4. **Plan first, then build.** Produce the audit and plan (see workflow) and wait for my approval before large structural changes such as changing framework or moving files.
5. **Use shadcn/ui components for everything they cover.** Do not hand-roll buttons, inputs, dialogs, tabs, accordions, dropdowns, tables, etc. Install with `npx shadcn@latest add <component>`.
6. **No hard-coded colors, radii or font sizes** inside components. Use theme tokens (`bg-background`, `text-muted-foreground`, `border`, `rounded-lg`, etc.).
7. **Don't add dependencies casually.** Allowed: `tailwindcss`, `shadcn` (via CLI), `lucide-react`, `geist`, `next-themes`, `tw-animate-css`, `class-variance-authority`, `clsx`, `tailwind-merge`, `motion` (only for subtle effects). Ask before anything else.
8. The build must pass (`npm run build`), with lint and type checks clean, before you declare any phase done.

---

## 2. Stack decision

Inspect the project first, then follow the matching path:

| What you find | What to do |
|---|---|
| **Next.js** (App Router preferred) | Proceed in place. Migrate Pages Router to App Router only if I approve. |
| **Vite / CRA / other React** | shadcn supports Vite. Proceed in place with Tailwind + shadcn. |
| **Astro / SvelteKit / Vue / Nuxt** | Stop and ask me: stay on-framework with a shadcn port, or migrate to Next.js. |
| **Plain HTML/CSS/JS, WordPress export, or anything else** | Propose a migration to **Next.js (App Router) + TypeScript + Tailwind + shadcn/ui**. Keep the old site in `/legacy` for reference. Wait for my approval. |

Always use TypeScript, the `@/` import alias, and the `src/` directory if the project already uses it.

---

## 3. Design language (the "Vercel look")

**Principles:** monochrome, high contrast, generous whitespace, thin 1px borders instead of heavy shadows, tight typography, restraint with color. Everything should feel precise and quiet.

### 3.1 Setup
- Run `npx shadcn@latest init` with **style: new-york**, **base color: neutral**, CSS variables enabled.
- Install the Geist fonts: `npm i geist`. Use **Geist Sans** for UI and body, **Geist Mono** for code, labels, metrics and small technical text.
- Add dark mode with `next-themes` (`attribute="class"`, `defaultTheme="system"`), plus a theme toggle in the header.

### 3.2 Tokens (set in `globals.css`, adjust only if needed)
- Light: background pure white, foreground near-black (`oklch(0.145 0 0)`), border `oklch(0.922 0 0)`, muted `oklch(0.97 0 0)`, muted-foreground `oklch(0.556 0 0)`.
- Dark: background near-black (`oklch(0.145 0 0)`), foreground `oklch(0.985 0 0)`, border `oklch(1 0 0 / 10%)`, muted `oklch(0.205 0 0)`.
- **Accent:** one single blue (≈ `#0070f3`) used only for links, focus rings and one highlight per page. Primary buttons stay black (light mode) / white (dark mode), exactly like Vercel.
- `--radius: 0.5rem`. Cards and inputs use `rounded-lg`; buttons use `rounded-md`.
- Shadows: avoid. Prefer `border` plus a very subtle `shadow-xs` on hover only.

### 3.3 Typography
- H1: `text-4xl md:text-6xl font-semibold tracking-tight`
- H2: `text-3xl md:text-4xl font-semibold tracking-tight`
- H3: `text-xl font-semibold tracking-tight`
- Body: `text-base text-muted-foreground leading-relaxed` (headings use `text-foreground`)
- Eyebrow/labels: `font-mono text-xs uppercase tracking-wider text-muted-foreground`
- Max prose width: `max-w-2xl`

### 3.4 Layout & spacing
- Global container: `mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8`
- Section rhythm: `py-16 md:py-24`, with a 1px `border-b` divider between sections.
- 12-column grid on desktop, single column on mobile. Spacing scale: 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96 only.
- Optional subtle texture: a faint grid or dot background on the hero only, using a CSS mask fade. No big gradients, no glassmorphism, no neon.

### 3.5 Motion
- Transitions 150-200ms, `ease-out`. Hover states: border darkens, background shifts to `muted`.
- Optional fade-up on scroll, once, 8-12px travel. Respect `prefers-reduced-motion`.

---

## 4. Component mapping

Use these shadcn components for these jobs:

| Need | Component(s) |
|---|---|
| Top navigation | `navigation-menu`, `button`, `sheet` (mobile menu), `dropdown-menu`, theme toggle |
| Hero CTA | `button` (default + outline), `badge` for announcement pill |
| Feature / service grids | `card` |
| Pricing | `card`, `badge`, `switch` (monthly/yearly), `tabs` |
| FAQ | `accordion` |
| Forms (contact, signup) | `form`, `input`, `textarea`, `select`, `checkbox`, `label`, `sonner` for toasts |
| Data / lists | `table`, `badge`, `pagination`, `skeleton` |
| Modals & popups | `dialog`, `alert-dialog`, `drawer`, `popover`, `tooltip` |
| Content switching | `tabs`, `toggle-group` |
| Testimonials / logos | `card`, `avatar`, `carousel` |
| Page context | `breadcrumb`, `separator`, `scroll-area` |
| Loading / empty / errors | `skeleton`, `alert`, `empty` states |
| Footer | plain layout with `separator` and links |

---

## 5. Page organization standard

### 5.1 Shared shell (build once, use everywhere)
- `components/site/header.tsx` : logo, nav, CTA, theme toggle, mobile `sheet`
- `components/site/footer.tsx` : link columns, socials, legal
- `components/site/section.tsx` : wrapper that applies container, padding and divider
- `components/site/page-header.tsx` : eyebrow + H1 + description (+ breadcrumb) for inner pages
- `components/site/cta-banner.tsx` : closing call-to-action reused across pages
- `app/layout.tsx` : fonts, ThemeProvider, header, footer, Toaster

### 5.2 Page blueprint (every page follows this order)
1. Header (shared)
2. **Page header / hero** : one clear H1, one-sentence description, max two buttons
3. **Primary content** : the page's main purpose, in 2-5 well-labeled sections
4. **Proof or secondary content** : testimonials, logos, stats, FAQ
5. **CTA banner**
6. Footer (shared)

### 5.3 Per-page-type guidance
- **Home:** hero → social proof/logos → feature grid (3 or 6 cards) → how it works (numbered steps) → highlights/stats → testimonials → FAQ → CTA
- **About:** page header → story → values (cards) → team (avatar cards) → CTA
- **Services / Products:** page header → grid of cards linking to detail pages → comparison or pricing → FAQ → CTA
- **Detail pages:** breadcrumb → page header → two-column (content + sticky sidebar) → related items → CTA
- **Blog / Docs:** index with card grid + filters; article pages with `max-w-2xl` prose, table of contents sidebar, author/date meta
- **Contact:** page header → two-column (form + contact details) → map/FAQ
- **Legal pages:** `max-w-2xl` prose with a simple table of contents
- **404 / error:** centered message, search or home button

---

## 6. Quality bar (definition of done)

- [ ] Every existing page has been redesigned using the blueprint and shared shell
- [ ] No page uses raw hex colors or custom buttons/inputs
- [ ] Light and dark mode both look correct on every page
- [ ] Responsive at 375, 768, 1024 and 1440 px with no horizontal scroll
- [ ] Keyboard navigable, visible focus rings, alt text on images, proper heading order, color contrast AA
- [ ] Images use `next/image` (or equivalent) with explicit sizes; fonts self-hosted
- [ ] Metadata, OG images, sitemap, robots and redirects preserved
- [ ] `npm run build`, lint and type-check pass with zero errors
- [ ] Lighthouse: Performance, Accessibility, Best Practices and SEO all ≥ 90 on the home page
- [ ] A `REDESIGN_REPORT.md` exists listing pages changed, components used, copy changes, and anything left for me to decide

---

## 7. How to communicate with me

- Keep a task list and update it as you go.
- After each phase, give a 3-5 line summary and screenshots where possible.
- When something is ambiguous (missing copy, unclear brand color, unknown page purpose), pick the sensible default, note it in the report, and move on. Only stop for decisions that are expensive to undo (framework change, deleting pages, renaming URLs).
