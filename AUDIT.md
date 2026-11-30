# SMTPLite Client — Site Audit

**Audited:** 2026-11-30  
**Branch:** redesign-shadcn-vercel  
**Auditor:** Antigravity redesign workflow

---

## 1. Stack

| Dimension | Current |
|---|---|
| Framework | **Vite + React 19** (not Next.js) |
| Routing | react-router-dom v7 (SPA, `BrowserRouter`) |
| Styling | **Tailwind CSS v4** (via `@tailwindcss/vite`) + heavy **CSS custom classes** in `index.css` |
| UI library | **shadcn/ui** components already installed (button, card, badge, sheet, tabs, accordion, dialog, input, select, etc.) |
| Theme | **Custom `ThemeContext`** with `localStorage` persistence — NOT `next-themes`. CSS variables already set in `:root`/`.dark`. |
| Fonts | `@fontsource-variable/geist` imported in `index.css` |
| Animation | framer-motion + gsap + motion |
| API calls | axios via `services/` layer |
| State | React Context (Auth, ApiKey, AppCredentials, EmailTemplate, Theme) |
| Build | `vite build` |
| Lint | eslint |
| TypeScript | Partial — `main.tsx` shim, components are `.jsx`. No `tsconfig.json`. |
| Package manager | npm (node v26, npm at `~/.nvm/versions/node/v26.7.0`) |

**Stack path (AGENTS.md §2):** Vite / React → "Proceed in place with Tailwind + shadcn."

---

## 2. Sitemap

| Route | File | Purpose | Public/Auth | Sections |
|---|---|---|---|---|
| `/` | `pages/Index.jsx` | Home / landing page | Public | Hero, stats counter, features grid (6), use-cases grid (4), terminal tester |
| `/login` | `pages/Login.jsx` | Sign-in form | Public (redirect if authed) | Form (email, password), link to register/forgot |
| `/register` | `pages/Register.jsx` | Account creation | Public | Form (name, email, password), validation, success state |
| `/verify/:token` | `pages/VerifyAccount.jsx` | Email verification via URL token | Public | Status display (checking/success/error) |
| `/forgot-password` | `pages/ForgotPassword.jsx` | Request password reset | Public | Email form + success state |
| `/reset-password/:token` | `pages/ResetPassword.jsx` | Set new password | Public | Token verify + password form |
| `/quick-start` | `pages/QuickStart.jsx` | Developer onboarding guide | Public | Numbered steps, code blocks, copy buttons |
| `/email-template` | `pages/EmailTemplate.jsx` | Browse/manage templates | Public | Template card grid, preview modal, CRUD |
| `/docs` | `pages/Documentations.jsx` | API documentation | Public | Sidebar nav, sections, code examples, search overlay |
| `/privacy` | `pages/InformationPage.jsx?type=/privacy` | Privacy policy | Public | Prose content (fetched from server) |
| `/terms` | `pages/InformationPage.jsx?type=/terms` | Terms of service | Public | Prose content (fetched from server) |
| `/status` | `pages/InformationPage.jsx` → `SystemStatus` | System status page | Public | Status cards/indicators |
| `/dashboard` | `pages/Dashboard.jsx` | Email delivery analytics | **Protected** | Stats cards, bar chart, pie chart, email log table, pagination |
| `/apikeys` | `pages/ApiKeys.jsx` | API key management | **Protected** | Key list, create/delete/copy, confirm dialog |
| `/profile` | `pages/Profile.jsx` | User profile & settings | **Protected** | Account info, change password |
| `/app-credentials` | `pages/AppCredentials.jsx` | SMTP app credential management | **Protected** | Credentials list, create form |
| `/create-template` | `pages/EmailTemplateBuilder.jsx` | Email template builder | **Protected** | HTML editor, variable editor, preview, save |
| `*` | `pages/NotFound.jsx` | 404 error page | Public | GSAP-animated 404, home link |

---

## 3. Shared Pieces

| Piece | File | Notes |
|---|---|---|
| Navbar | `components/Navbar.jsx` | Fixed header, brand lockup, nav links, auth-conditional CTA, theme toggle, mobile Sheet |
| Footer | `components/Footer.jsx` | Logo, three link columns (Explore, Company, Say Hello), copyright bar |
| ThemeContext | `context/ThemeContext.jsx` | Custom dark/light/system toggle, writes `.dark` class to `<html>` |
| useThemeStyles | `utils/useThemeStyles.js` | Returns typed color objects (background, foreground, primary, etc.) by reading theme |
| CodeBlock | `components/CodeBlock.jsx` | Syntax-highlighted code with copy button |
| ConfirmDeleteModal | `components/ConfirmDeleteModal.jsx` | shadcn Dialog-based delete confirmation |
| DocumentationSearch | `components/DocumentationSearch.jsx` | Fuse.js-powered search overlay for `/docs` |
| ScrollSearchOverlay | `components/ScrollSearchOverlay.jsx` | Scroll-aware wrapper for doc search |
| TemplatePreviewModal | `components/TemplatePreviewModal.jsx` | Iframe-based HTML preview in a Dialog |
| TerminalEmailTester | `components/TerminalEmailTester.jsx` | Interactive terminal for live API testing |
| TextType | `components/TextType/TextType.jsx` | Typewriter component |
| HtmlPreview | `components/HtmlPreview.jsx` | Sanitized iframe HTML renderer |

---

## 4. Existing shadcn/ui Components Installed

`button`, `card`, `badge`, `sheet`, `tabs`, `accordion`, `dialog`, `input`, `textarea`, `select`, `checkbox`, `label`, `switch`, `tooltip`, `skeleton`, `avatar`, `table`, `separator`, `navigation-menu`, `dropdown-menu`, `sonner`

**Missing (needed by plan):** `breadcrumb`, `scroll-area`, `alert`, `form`, `pagination`

---

## 5. CSS Architecture

The current `index.css` (≈ 450 lines) uses a **hybrid** approach:
- Tailwind v4 `@import "tailwindcss"` + CSS variables via shadcn pattern ✅
- Geist font imported ✅  
- CSS variables for light/dark already match AGENTS.md spec (small delta: `--radius: 1rem` vs required `0.5rem`) ✅
- **Heavy custom class layer** (`site-header`, `site-nav`, `brand-lockup`, `brand-mark`, `nav-link`, `shell`, `landing-page`, `landing-hero`, etc.) — these will be replaced by Tailwind utilities + shadcn components
- `useThemeStyles` hook returning inline `style={{}}` objects is used pervasively — will be migrated to Tailwind/CSS-variable classes

---

## 6. Forms & Integrations

| Form | Endpoint | Validation | Status |
|---|---|---|---|
| Login | `POST /api/auth/login` | Email + password (regex) | ✅ keep |
| Register | `POST /api/auth/register` | Name, email, password strength | ✅ keep |
| Forgot password | `POST /api/auth/forgot-password` | Email | ✅ keep |
| Reset password | `POST /api/auth/reset-password/:token` | Strength + confirm match | ✅ keep |
| Create API key | `POST /api/apikeys` | Name required | ✅ keep |
| Create app credential | `POST /api/credentials` | Fields required | ✅ keep |
| Create template | `POST /api/templates` | Name + HTML required | ✅ keep |
| Email tester | `POST /api/email/send` + SSE | API key + to + subject | ✅ keep |

---

## 7. Environment Variables

- `VITE_SMTP_SERVER_API_BASE_URL` — backend URL (defaults to `http://localhost:5000`)

---

## 8. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| `useThemeStyles` inline styles everywhere | Medium | Migrate to CSS-variable Tailwind classes; keep `useTheme()` for `ThemeContext` |
| gsap usage in `NotFound` and `QuickStart` | Low | Keep gsap — it's already in deps. Just integrate within redesigned markup |
| No TypeScript | Low | Keep `.jsx`. Do not convert to `.tsx` (would require tsconfig) |
| shadcn `render` prop usage (Base UI API) | Low | Existing shadcn is Base UI-based — keep as-is; new additions will match |
| `InformationPage` fetches content from server | Low | Keep fetch logic, just wrap in new layout |
| Docs page (1596 lines) is very complex | Medium | Preserve all data, just re-skin the layout wrapper |
| npm not in default `$PATH` in sandbox | Low | Use full path `~/.nvm/versions/node/v26.7.0/bin/npx` for installs |

---

## 9. Pre-existing Build Status

`npm run build` — not tested in sandbox (npm not in `$PATH` by default). Will test with full path on branch.

No pre-existing lint errors observed in source review.
