# Production Overhaul — Feature Tracker

## Implemented

- Initial audit of `smtp-service-client`, `smtp-user-server`, and `smtp-service-server`.
- Installed `@tabler/icons-react`, `@tanstack/react-query`, `zustand`, and `input-otp` in `smtp-service-client`.
- Added shadcn/ui components: `alert-dialog`, `input-otp`, `progress`, `pagination`, `popover`, and `alert`.
- Removed unused legacy files (`Navbar.jsx`, `Footer.jsx`, `Profile.css`, `TerminalInput.jsx`, `useThemeStyles.js`, `ConfirmDeleteModal.jsx`, empty `layout/` and `shared/` directories), all legacy React Contexts (`src/context/`), legacy service wrappers (`src/services/`), colored logos, and `lucide-react` / `react-icons`.
- Built unified API client (`src/lib/api-client.js`), endpoint definitions (`src/lib/endpoints.js`), TanStack Query client + retry/staleTime policy (`src/lib/query-client.js`), and resource query-key factory (`src/lib/query-keys.js`).
- Built Zustand stores (`useAuthStore`, `useUIStore` with persisted theme, `useDashboardPrefsStore`), resource query/mutation hooks (`src/hooks/use*Queries.js`), and `useScrollSpy`.
- Updated Mongoose models across `smtp-user-server` and `smtp-service-server` (`User` OTP + `dashboardPreferences`, multi-credential `AppCredential`, credential-bound `ApiKey` + `Email`, `EmailTemplate` `copiedFrom` + unique duplicate guard) and added idempotent `runDatabaseMigrations()`.
- Implemented `smtp-user-server` multi-credential CRUD (`GET`/`POST`/`PATCH`/`DELETE`), credential-bound API keys (`create`/`update`/`list`), server-paginated My Templates + Save to My Templates copy (`POST /api/users/email-templates/:id/save`), profile updates + email change OTP (`request-otp`/`verify-otp`), rich dashboard `$facet` aggregations + persisted widget preferences, and server cache + ETags.
- Updated `smtp-service-server` (`apiKeyAuth`, `emailRoutes`, `worker.js`, `server.js`) to authenticate and dispatch emails through each API key's bound `AppCredential` and log credential/template analytics metadata.
- Migrated all shadcn/ui primitives and shared components (`CodeBlock`, `DocumentationSearch`, `ScrollSearchOverlay`, `TemplatePreviewModal`, `TerminalEmailTester`) to `@tabler/icons-react`, added `ConfirmAlertDialog`, `EmptyState`, `ErrorState`, `ListSkeleton`, and removed all emojis and brand/WhatsApp-style graphics.
- Rebuilt global layout and navigation (`SiteHeader`, `SiteFooter`, `PageHeader`, `Section`, `CTABanner`), removed top navbar gap and heavy vertical padding, added top-level `API Keys`, `App Credentials`, `SMTPLite`, removed desktop Sign Out and mobile navbar theme toggle, made mobile `Sheet` full-width with auto-close, wired `QueryClientProvider` + central `401` handler in `main.jsx`/`App.jsx`, deleted `QuickStart` & `InformationPage` (`/quick-start`, `/privacy`, `/terms`, `/status`), and added the long-form `/smtplite` page.
- Redesigned Home page (`src/pages/Index.jsx`) with hero, multi-language API code tabs, 4-step pipeline flow, alternating feature rows with custom visuals, and closing CTA.
- Updated Docs page (`src/pages/Documentations.jsx`, `src/mockData/docsData.js`) to full-width layout with accurate `useScrollSpy` sticky-offset highlighting, clean `SMTPLite` production copy, shadcn `Table`/`Alert`/`Tabs`, and `@tabler/icons-react`.
- Rebuilt Profile page (`src/pages/Profile.jsx`): removed API Keys & App Credentials, added editable user details, Sign Out action, and `InputOTP` email change verification dialog backed by OTP endpoints.
- Built multi-credential App Credentials page (`src/pages/AppCredentials.jsx`) using TanStack Query, shared `DropdownMenu`, create/edit `Dialog`, `ConfirmAlertDialog`, and loading/empty/error states.
- Rebuilt API Keys page (`src/pages/ApiKeys.jsx`) with App Credential selection on create/edit, bound sender email display, fixed `active` badge, shared `DropdownMenu`, `Dialog`, and `ConfirmAlertDialog`.
- Updated Templates (`src/pages/EmailTemplate.jsx`) and Template Builder (`src/pages/EmailTemplateBuilder.jsx`): true server-side `Pagination` (`keepPreviousData`), ownership-aware `DropdownMenu` (owner sees `Delete` with `ConfirmAlertDialog`; non-owners see `Save to My Templates` with duplicate guard & optimistic update), debounced search, and Tabler icons.
- Redesigned Dashboard (`src/pages/Dashboard.jsx`, `src/components/dashboard/DashboardCustomizer.jsx`) for both desktop and mobile with comprehensive analytics (KPIs, time-series, status ratio, API key/credential/template breakdowns, activity feed, responsive logs table/cards, detail `Dialog`), and backend-persisted customizable widget order/visibility/layout.
- Updated Auth pages (`Login`, `Register`, `ForgotPassword`, `ResetPassword`, `VerifyAccount`) and `NotFound` to `@tabler/icons-react`, TanStack Query hooks, `Alert` feedback, and clean production copy.
- Fixed first-login data hydration and post-logout protected sidebar leaks (`Cache-Control: no-store` on `/users/me`, `private, no-cache, must-revalidate` + `Vary: Cookie` on private ETag endpoints, full sanitized `user` returned on `/users/login`, `resetQueries`/`setQueryData` lifecycle in `useAuthQueries`, and empty signed-out branch in mobile Sheet).
- Converted modals, drawers, sidebar mobile menu, tabs, filters, pagination, and Docs section states across the entire app to URL route/search params via `useRouteQuery` (`src/hooks/useRouteQueryParam.js`).
- Added global API-key filtering across all Dashboard records and `$facet` aggregations (`?apiKey=<id>` / backend `apiKeyId` with ownership verification and `availableApiKeys` list).
- Verified backend syntax across both servers, frontend ESLint (0 errors), production Vite build, and end-to-end multi-user API + database flows (`ALL E2E FLOWS PASSED SUCCESSFULLY`).

## Remaining
