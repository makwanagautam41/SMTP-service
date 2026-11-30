# SMTPLite Client — Redesign Plan

**Branch:** `redesign-shadcn-vercel`  
**Stack path:** Vite + React (in-place — no migration)  
**Design system:** shadcn/ui (new-york, neutral) + Tailwind CSS v4 + Geist fonts  
**Status:** ⏳ Awaiting approval before Phase 3+

---

## Stack Decision

The project is **Vite + React**. Per AGENTS.md §2 we proceed in-place. No framework migration. Tailwind and shadcn are already installed.

---

## What Changes vs. What Stays

| Item | Action |
|---|---|
| `index.css` custom class layer (site-header, shell, landing-*, etc.) | **Replace** with Tailwind utilities |
| `useThemeStyles` inline `style={{}}` objects in every component | **Migrate** to CSS-variable Tailwind classes (`bg-background`, `text-muted-foreground`, etc.) |
| `ThemeContext` | **Keep** — already manages class-based dark/light correctly |
| All page content, copy, routes, API calls | **Keep** unchanged |
| All shadcn/ui components already installed | **Keep + extend** |
| gsap / framer-motion animations | **Keep** (subtle, within spec) |
| `TerminalEmailTester`, `DocumentationSearch`, `TemplatePreviewModal` | **Keep** logic, re-skin wrapper markup |
| `--radius: 1rem` → `0.5rem` | **Fix** to match AGENTS.md spec |

---

## New Folder Structure

```
smtp-service-client/src/
├── components/
│   ├── site/               ← NEW shared shell
│   │   ├── header.jsx      ← replaces components/Navbar.jsx
│   │   ├── footer.jsx      ← replaces components/Footer.jsx
│   │   ├── section.jsx     ← container + padding + border-b divider
│   │   ├── page-header.jsx ← eyebrow + H1 + description + optional breadcrumb
│   │   └── cta-banner.jsx  ← reusable closing CTA strip
│   └── ui/                 ← existing shadcn components (keep as-is)
├── pages/                  ← all existing pages (redesigned in place)
├── context/                ← unchanged
├── services/               ← unchanged
└── utils/                  ← unchanged (useThemeStyles kept for compat)
```

---

## Page-by-Page Plan

### Home (`/`) — `pages/Index.jsx`
**Blueprint:** hero → stats → feature grid → use-cases → terminal tester → CTA

| Section | Component(s) |
|---|---|
| Announcement pill | `Badge` |
| Hero (H1 + subtitle + 2 buttons) | `Button` (default + outline) |
| Stats counter row | Tailwind grid + animated counters (keep existing logic) |
| Feature grid (6 cards) | `Card` × 6 |
| Use-cases (4 cards) | `Card` × 4 |
| Terminal email tester | Keep `TerminalEmailTester` (re-skinned wrapper) |
| Closing CTA | `cta-banner.jsx` |

**Copy changes:** None. All existing copy preserved exactly.

---

### Login (`/login`) — `pages/Login.jsx`
**Blueprint:** page-header → centered form

| Section | Component(s) |
|---|---|
| Page header | `page-header.jsx` (eyebrow: "ACCOUNT", H1: "Sign in") |
| Form card | `Card`, `Input`, `Button` (default), `Label` |
| Error display | `Alert` (destructive) |
| Links | Link to register, forgot-password |

---

### Register (`/register`) — `pages/Register.jsx`
**Blueprint:** page-header → centered form

Same pattern as Login. Form fields: name, email, password. Success state: `Alert` (default) with verify-email message.

---

### Verify Account (`/verify/:token`) — `pages/VerifyAccount.jsx`
Centered status card with `Skeleton` while verifying, then success/error `Alert`.

---

### Forgot Password (`/forgot-password`) — `pages/ForgotPassword.jsx`
Centered form card, two states (request / success). Keep existing `RotateCcw` back-link.

---

### Reset Password (`/reset-password/:token`) — `pages/ResetPassword.jsx`
Token verification → password form with strength rules. Same centered card pattern.

---

### Quick Start (`/quick-start`) — `pages/QuickStart.jsx`
**Blueprint:** page-header → numbered steps → code blocks → CTA

| Section | Component(s) |
|---|---|
| Page header | `page-header.jsx` (eyebrow: "GETTING STARTED") |
| Steps | `Tabs` or numbered step cards with `Card` |
| Code blocks | Keep `CodeBlock` component (re-skin) |
| CTA | `cta-banner.jsx` |

gsap scroll-trigger animations kept for step reveals.

---

### Email Templates (`/email-template`) — `pages/EmailTemplate.jsx`
**Blueprint:** page-header → template grid → preview modal

| Section | Component(s) |
|---|---|
| Page header | `page-header.jsx` (eyebrow: "TEMPLATES") |
| Template grid | `Card` grid with actions |
| Preview | Keep `TemplatePreviewModal` (re-skinned) |
| Confirm delete | Keep `ConfirmDeleteModal` |

---

### Docs (`/docs`) — `pages/Documentations.jsx`
**Blueprint:** page-header → two-column (sidebar nav + content) → search overlay

| Section | Component(s) |
|---|---|
| Search trigger | `Button` + keep `DocumentationSearch` |
| Sidebar | `ScrollArea` + nav links |
| Content sections | `Tabs`, `Card`, `Badge`, `Accordion` |
| Code examples | Keep `CodeBlock` |
| Search overlay | Keep `ScrollSearchOverlay` + `DocumentationSearch` |

---

### Privacy (`/privacy`) & Terms (`/terms`) — `pages/InformationPage.jsx`
**Blueprint:** page-header → max-w-2xl prose with TOC

Wrap fetched HTML content in a `max-w-2xl mx-auto prose` container. Add `page-header.jsx`.

---

### System Status (`/status`) — `pages/InformationPage.jsx` → `SystemStatus`
Page header + status indicator cards with `Badge` for operational/degraded states.

---

### Dashboard (`/dashboard`) — `pages/Dashboard.jsx` ⚠️ Protected
**Blueprint:** page-header (with last-sync + refresh) → stats cards → charts → table

Already substantially redesigned in recent commits. This pass will:
- Replace `style={{}}` inline colors with Tailwind CSS-variable classes
- Wrap stats in `Card` properly
- Use `Skeleton` for loading state
- Use `Badge` for email status pills
- Use `Table`, `Pagination` for email log

---

### API Keys (`/apikeys`) — `pages/ApiKeys.jsx` ⚠️ Protected
**Blueprint:** page-header → key list table → create form

| Section | Component(s) |
|---|---|
| Page header | `page-header.jsx` (eyebrow: "DEVELOPER") |
| Key list | `Table`, `Badge`, `Tooltip` |
| Create | `Button` → `Dialog` with `Input`, `Label` |
| Delete | Keep `ConfirmDeleteModal` |
| Copy | `Button` with copy icon + `Sonner` toast |

---

### Profile (`/profile`) — `pages/Profile.jsx` ⚠️ Protected
**Blueprint:** page-header → two sections (account info, change password)

`Card` sections, `Input`, `Button`, `Separator` between sections.

---

### App Credentials (`/app-credentials`) — `pages/AppCredentials.jsx` ⚠️ Protected
**Blueprint:** page-header → credential cards → create form

`Card` grid, `Dialog` for create form, `ConfirmDeleteModal` for delete.

---

### Email Template Builder (`/create-template`) — `pages/EmailTemplateBuilder.jsx` ⚠️ Protected
Complex builder — keep all editor logic. Redesign:
- Wrap in consistent shell
- Use `Tabs` for editor/preview toggle
- Replace custom toolbar buttons with `Button` + `Tooltip`

---

### 404 (`*`) — `pages/NotFound.jsx`
Center-aligned. Keep GSAP animation. Replace raw styled buttons with `Button` (default + outline). Add home link with `ArrowLeft`.

---

## shadcn Components to Add

Already installed: `button`, `card`, `badge`, `sheet`, `tabs`, `accordion`, `dialog`, `input`, `textarea`, `select`, `checkbox`, `label`, `switch`, `tooltip`, `skeleton`, `avatar`, `table`, `separator`, `navigation-menu`, `dropdown-menu`, `sonner`

**To install:**
```
breadcrumb  scroll-area  alert  form  pagination
```

---

## CSS Token Changes

| Token | Current | Required |
|---|---|---|
| `--radius` | `1rem` | `0.5rem` |
| `--accent` | same as muted | same (keep) |
| Blue accent | not defined | add `--link: #0070f3` for anchor/focus rings |

Custom class layer in `index.css` will shrink from ~450 lines to ~80 lines (only base resets + a few utility overrides).

---

## Order of Work

1. **Phase 3 — Foundation:** tokens, shadcn additions, shared shell components, App.jsx wiring  
2. **Phase 4 — Pages (in order):**  
   1. Home (`/`)  
   2. Login + Register + Verify + Forgot + Reset  
   3. Quick Start  
   4. Email Templates  
   5. Docs  
   6. Privacy + Terms + Status  
   7. Dashboard  
   8. API Keys  
   9. Profile  
   10. App Credentials  
   11. Email Template Builder  
   12. 404  
3. **Phase 5 — Polish**  
4. **Phase 6 — Verification + build**  
5. **Phase 7 — REDESIGN_REPORT.md**

---

## Checklist (updated as work progresses)

- [ ] Phase 3: Foundation
- [ ] Phase 4a: Home
- [ ] Phase 4b: Auth pages (Login, Register, Verify, Forgot, Reset)
- [ ] Phase 4c: Quick Start
- [ ] Phase 4d: Email Templates
- [ ] Phase 4e: Docs
- [ ] Phase 4f: Legal + Status
- [ ] Phase 4g: Dashboard
- [ ] Phase 4h: API Keys
- [ ] Phase 4i: Profile
- [ ] Phase 4j: App Credentials
- [ ] Phase 4k: Template Builder
- [ ] Phase 4l: 404
- [ ] Phase 5: Polish
- [ ] Phase 6: Verification (build, lint, Lighthouse)
- [ ] Phase 7: Report
