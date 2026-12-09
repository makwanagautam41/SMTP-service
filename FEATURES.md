# Production Overhaul — Feature Tracker

## Implemented

- Initial audit of `smtp-service-client`, `smtp-user-server`, and `smtp-service-server`.
- Installed `@tabler/icons-react`, `@tanstack/react-query`, `zustand`, and `input-otp` in `smtp-service-client`.
- Added shadcn/ui components: `alert-dialog`, `input-otp`, `progress`, `pagination`, `popover`, and `alert`.
- Removed unused legacy files (`Navbar.jsx`, `Footer.jsx`, `Profile.css`, empty `layout/` and `shared/` directories).
- Built unified API client (`src/lib/api-client.js`), endpoint definitions (`src/lib/endpoints.js`), TanStack Query client + retry/staleTime policy (`src/lib/query-client.js`), and resource query-key factory (`src/lib/query-keys.js`).
- Built Zustand stores (`useAuthStore`, `useUIStore` with persisted theme, `useDashboardPrefsStore`), resource query/mutation hooks (`src/hooks/use*Queries.js`), and `useScrollSpy`.
- Updated Mongoose models across `smtp-user-server` and `smtp-service-server` (`User` OTP + `dashboardPreferences`, multi-credential `AppCredential`, credential-bound `ApiKey` + `Email`, `EmailTemplate` `copiedFrom` + unique duplicate guard) and added idempotent `runDatabaseMigrations()`.

## Remaining

### Foundations & Tooling
- [ ] Replace `lucide-react` and `react-icons` with `@tabler/icons-react` across all components and UI primitives (and remove old icon packages)
- [ ] Remove all emojis, colored icons, and brand/WhatsApp-style graphics across the website
- [ ] Wire `QueryClientProvider` + 401 redirect handler in `main.jsx` and `App.jsx` and remove legacy React Contexts
- [ ] Remove `useThemeStyles.js` once `TerminalEmailTester` and `TerminalInput` are refactored to theme tokens

### Backend (`smtp-user-server` & `smtp-service-server`)
- [ ] Add `PATCH /api/users/app/credentials/:id` and multi-credential safe `GET`/`DELETE` with ownership checks
- [ ] Update `ApiKey` model (`appCredential` ref) & endpoints (`createApiKey` / `updateApiKey` / `listApiKeys`) with ownership validation
- [ ] Update `smtp-service-server` (`apiKeyAuth`, `emailRoutes`, `worker.js`) to send using the API key's bound `AppCredential`
- [ ] Add User profile update (`PATCH /api/users/me`) and email change OTP endpoints (`request-otp`, `verify-otp` with expiry & rate limiting)
- [ ] Add server-side pagination + search/filter on `GET /api/users/email-templates/my`
- [ ] Add `POST /api/users/email-templates/:id/save` (Save to My Templates independent copy + duplicate save guard)
- [ ] Fix ObjectId aggregation bug in `getUserDashboard`, expand dashboard analytics (`range`, time-series, breakdowns, recent activity, success/failure rates)
- [ ] Add `dashboardPreferences` persistence on `User` (`GET`/`PATCH /api/users/dashboard/preferences`) with safe schema evolution defaults
- [ ] Add backend caching (`Cache-Control`, `ETag`, server-side cache with write invalidation)

### Frontend Pages & Shared Shell
- [ ] Global layout & navigation: remove extra navbar gap, normalize spacing scale, desktop navbar (add API Keys & App Credentials & SMTPLite, remove Sign Out, keep theme toggle), mobile navbar (remove theme toggle), full-width mobile Sheet auto-closing on tap
- [ ] Delete Quick Start (`/quick-start`) and Privacy/Terms/System Status (`/privacy`, `/terms`, `/status`) pages and all links/references
- [ ] Shared components: `ConfirmAlertDialog`, `EmptyState`, `ErrorState`, unified `DropdownMenu`, `useScrollSpy`
- [ ] Home page redesign: hero + real multi-language snippet + step-by-step flow + alternating feature rows with visuals + closing CTA (production copy)
- [ ] Docs page: full-width layout, smooth accurate `useScrollSpy` with sticky navbar offset, clean production copy (`SMTPLite`, zero emojis)
- [ ] SMTPLite page (`/smtplite`): long-form editorial page with headings & paragraphs + portfolio link (`https://gautammakwana.vercel.app`)
- [ ] Profile page (`/profile`): remove API Keys & App Credentials, editable profile details, `InputOTP` dialog for email verification, Sign Out action
- [ ] App Credentials page (`/app-credentials`): multi-credential list with shared `DropdownMenu`, create/edit `Dialog`, `AlertDialog` delete confirmation
- [ ] API Keys page (`/apikeys`): select App Credential on create/edit, show bound credential/email on every key, fix `active` badge, shared `DropdownMenu` + `AlertDialog`
- [ ] Templates page (`/email-template`): server-side `Pagination`, ownership-aware `DropdownMenu` (`Delete` for owner with confirmation, `Save to My Templates` for others with duplicate prevention & toast), prefetching
- [ ] Template Builder (`/create-template`): clean production UI, TanStack Query integration, Tabler icons, `Progress` / toast states
- [ ] Dashboard (`/dashboard`): responsive desktop & mobile layouts, comprehensive analytics widgets, delivery log `Dialog`, user-customizable widget visibility/order/layout persisted to backend
- [ ] Auth pages (`Login`, `Register`, `ForgotPassword`, `ResetPassword`, `VerifyAccount`) & `TerminalEmailTester`: Tabler icons, production copy, loading/error/progress states

### Verification
- [ ] Backend syntax, lint/check, and API + worker E2E verification
- [ ] Frontend build, lint, and typecheck/JS check passing cleanly
- [ ] Clear all items from Remaining in `FEATURES.md`
