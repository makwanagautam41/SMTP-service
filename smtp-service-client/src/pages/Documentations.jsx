import React, { useCallback, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  IconAlertCircle,
  IconArrowRight,
  IconBolt,
  IconCheck,
  IconCode,
  IconExternalLink,
  IconFileText,
  IconHelpCircle,
  IconKey,
  IconLock,
  IconRadio,
  IconSearch,
  IconSend,
  IconServer,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/site/page-header";
import DocumentationSearch from "../components/DocumentationSearch";
import ScrollSearchOverlay from "../components/ScrollSearchOverlay";
import CodeBlock from "../components/CodeBlock";
import { examples, documentationSections, deploymentEndpoints } from "../mockData/docsData";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";
import { useScrollSpy } from "@/hooks/useScrollSpy";
import { SMTP_API_BASE_URL } from "@/lib/api-client";
import { PUBLIC_DEPLOYMENT } from "@/lib/public-config";

const VALID_DOCS_LANGS = new Set(["curl", "node", "python", "browser", "php", "aspnet"]);

const SIDEBAR_ITEMS = [
  { id: "overview", icon: IconHelpCircle, label: "Overview" },
  { id: "app-credentials", icon: IconLock, label: "App Credentials" },
  { id: "auth", icon: IconKey, label: "Authentication" },
  { id: "send", icon: IconSend, label: "Send Email API" },
  { id: "template-sending", icon: IconFileText, label: "Template Sending" },
  { id: "tracking", icon: IconBolt, label: "Status Polling" },
  { id: "sse-events", icon: IconRadio, label: "Real-Time Events (SSE)" },
  { id: "examples", icon: IconCode, label: "Code Examples" },
  { id: "responses", icon: IconAlertCircle, label: "API Responses" },
  { id: "deliverability", icon: IconSend, label: "Deliverability" },
  { id: "security", icon: IconLock, label: "Security & Limits" },
  { id: "architecture", icon: IconServer, label: "System Architecture" },
];

const Documentations = () => {
  const { getParam, setParams } = useRouteQuery();
  const isSearchOpen = getParam("search") === "open";
  const setIsSearchOpen = useCallback(
    (open) => setParams({ search: open ? "open" : null }, { replace: !open }),
    [setParams]
  );
  const urlSection = getParam("section", "");
  const rawLang = getParam("lang", "curl");
  const activeLang = VALID_DOCS_LANGS.has(rawLang) ? rawLang : "curl";

  const sectionIds = useMemo(() => SIDEBAR_ITEMS.map((item) => item.id), []);
  const { activeId, scrollToSection } = useScrollSpy(sectionIds, { offset: 88 });

  useEffect(() => {
    if (urlSection && sectionIds.includes(urlSection)) {
      scrollToSection(urlSection);
    }
  }, [urlSection, sectionIds, scrollToSection]);

  const navigateToSection = useCallback(
    (id) => {
      setParams({ section: id === "overview" ? null : id, search: null });
      scrollToSection(id);
    },
    [setParams, scrollToSection]
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setIsSearchOpen]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ScrollSearchOverlay />

      <PageHeader
        fullWidth
        eyebrow="API Reference"
        title="SMTPLite Documentation"
        description="Integrate transactional email sending, template interpolation, and real-time SSE tracking into any backend service."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setIsSearchOpen(true)}
            >
              <IconSearch className="size-4" />
              Search docs
            </Button>
            <Button asChild size="sm">
              <Link to="/apikeys">
                <IconKey className="size-4" /> Manage API Keys
              </Link>
            </Button>
          </>
        }
      />

      {/* Mobile horizontal sticky section bar */}
      <div className="sticky top-14 z-30 border-b border-border bg-background/95 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-1 overflow-x-auto px-4 py-2 no-scrollbar">
          {SIDEBAR_ITEMS.map(({ id, label }) => {
            const active = activeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateToSection(id)}
                className={[
                  "px-3 py-1.5 rounded-md text-xs whitespace-nowrap transition-colors cursor-pointer",
                  active
                    ? "bg-foreground text-background font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                ].join(" ")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-width workspace grid */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-8 items-start">
          {/* Desktop Sticky Sidebar TOC */}
          <aside className="hidden lg:block sticky top-20 self-start">
            <nav aria-label="Documentation sections" className="rounded-lg border border-border bg-card p-2">
              <p className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                On this page
              </p>
              <ul className="space-y-0.5 text-xs">
                {SIDEBAR_ITEMS.map(({ id, icon: Icon, label }) => {
                  const active = activeId === id;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => navigateToSection(id)}
                        className={[
                          "w-full cursor-pointer flex items-center gap-2.5 py-2 px-3 rounded-md text-left transition-colors font-medium",
                          active
                            ? "bg-foreground text-background"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted",
                        ].join(" ")}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Main Content */}
          <article className="min-w-0 space-y-6">
            {/* Overview */}
            <section
              id="overview"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-4"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconHelpCircle className="size-5 text-muted-foreground" />
                Overview
              </h2>
              <p className="text-sm md:text-base leading-relaxed text-muted-foreground">
                SMTPLite is a worker-driven transactional email service built on standard SMTP
                relays. Requests enqueue into MongoDB immediately and return an immutable message
                ID while background workers verify MX records, dispatch via encrypted TLS, and emit
                status updates in real time.
              </p>
              <div className="p-4 rounded-lg bg-muted/50 border border-border space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Platform capabilities</h3>
                <ul className="grid sm:grid-cols-2 gap-2 text-sm text-muted-foreground">
                  {[
                    "Real-time delivery updates via SSE and status polling",
                    "JSON REST API with raw HTML or UUID template rendering",
                    "Multi-credential isolation with AES-256-GCM encryption",
                    "Works with Node.js, Python, PHP, .NET, and cURL",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <IconCheck className="size-4 mt-0.5 text-foreground shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-border overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/40 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-foreground">Live deployment endpoints</h3>
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">
                    {PUBLIC_DEPLOYMENT.protocol} · {PUBLIC_DEPLOYMENT.apiHost || "local"}
                  </Badge>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>URL</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deploymentEndpoints.map((endpoint) => (
                      <TableRow key={endpoint.label}>
                        <TableCell className="align-top">
                          <span className="text-sm font-medium text-foreground">{endpoint.label}</span>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{endpoint.description}</p>
                        </TableCell>
                        <TableCell className="font-mono text-xs break-all text-muted-foreground">
                          {endpoint.value}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>

            {/* App Credentials */}
            <section
              id="app-credentials"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-4"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconLock className="size-5 text-muted-foreground" />
                App Credentials (SMTP Access)
              </h2>
              <p className="text-sm md:text-base leading-relaxed text-muted-foreground">
                Before generating an API key, add one or more App Credentials. Each credential
                stores an App Name, sender Google email address, and a 16-character Google App
                Password. App passwords are not your primary Google account password; they are
                dedicated tokens issued for third-party SMTP clients.
              </p>

              <div className="p-4 rounded-lg bg-muted/50 border border-border space-y-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Creating a Google App Password
                </h3>
                <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1.5">
                  <li>Enable 2-Step Verification on your Google account.</li>
                  <li>
                    Open{" "}
                    <a
                      href="https://myaccount.google.com/apppasswords"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline"
                    >
                      Google App Passwords
                      <IconExternalLink className="size-3.5" />
                    </a>
                    .
                  </li>
                  <li>Create a password for your application and copy the 16-character code.</li>
                  <li>
                    Save it in{" "}
                    <Link to="/app-credentials" className="underline">
                      App Credentials
                    </Link>
                    . Passwords are encrypted with AES-256-GCM before storage.
                  </li>
                </ol>
              </div>
            </section>

            {/* Authentication */}
            <section
              id="auth"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-4"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconKey className="size-5 text-muted-foreground" />
                Authentication
              </h2>
              <p className="text-sm md:text-base leading-relaxed text-muted-foreground">
                Include an active API key in the{" "}
                <code className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs">
                  x-api-key
                </code>{" "}
                HTTP header on every API request. Each API key is bound to one of your App
                Credentials, ensuring every dispatched email uses the selected sender address.
              </p>

              <Alert>
                <IconAlertCircle className="size-4" />
                <AlertTitle>App Credential binding required</AlertTitle>
                <AlertDescription>
                  Create an App Credential first, then select it when creating or editing your key
                  on the{" "}
                  <Link to="/apikeys" className="underline">
                    API Keys
                  </Link>{" "}
                  page. Never embed API keys inside browser bundles.
                </AlertDescription>
              </Alert>
            </section>

            {/* Send Email API */}
            <section
              id="send"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-6"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconSend className="size-5 text-muted-foreground" />
                Send Email API
              </h2>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Endpoint</h3>
                <div className="p-3.5 rounded-lg font-mono text-xs sm:text-sm bg-muted text-foreground border border-border break-all">
                  POST {SMTP_API_BASE_URL}/api/email/send
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Request Headers</h3>
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Header</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>Required</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-mono text-xs">Content-Type</TableCell>
                        <TableCell className="font-mono text-xs">application/json</TableCell>
                        <TableCell>Yes</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-mono text-xs">x-api-key</TableCell>
                        <TableCell className="text-xs">Your active SMTPLite API key</TableCell>
                        <TableCell>Yes</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Request Body</h3>
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Field</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Required</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        ["to", "string", "Yes", "Recipient email address (or comma-separated list)"],
                        ["subject", "string", "Conditional", "Required unless provided by a templateId"],
                        ["html", "string", "Conditional", "HTML email body when not using templateId"],
                        ["text", "string", "No", "Optional plain-text fallback body"],
                      ].map(([field, type, req, desc]) => (
                        <TableRow key={field}>
                          <TableCell className="font-mono text-xs">{field}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{type}</TableCell>
                          <TableCell className="text-xs">{req}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{desc}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </section>

            {/* Template Sending */}
            <section
              id="template-sending"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-6"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconFileText className="size-5 text-muted-foreground" />
                Template Sending
              </h2>
              <p className="text-sm md:text-base leading-relaxed text-muted-foreground">
                Author templates in the Template Builder or save a copy from the{" "}
                <Link to="/email-template" className="underline">
                  Templates gallery
                </Link>
                . Pass the template&apos;s immutable UUID{" "}
                <code className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs">
                  templateId
                </code>{" "}
                and a{" "}
                <code className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs">
                  variables
                </code>{" "}
                object to interpolate placeholders at send time.
              </p>

              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Required</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      ["to", "string", "Yes", "Recipient email address"],
                      ["templateId", "string (UUID)", "Yes", "UUID of an active template"],
                      ["variables", "object", "No", "Key-value pairs replacing {{placeholder}} tokens"],
                      ["subject", "string", "No", "Optional override for the template subject"],
                    ].map(([field, type, req, desc]) => (
                      <TableRow key={field}>
                        <TableCell className="font-mono text-xs">{field}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{type}</TableCell>
                        <TableCell className="text-xs">{req}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{desc}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Example JSON Payload</h3>
                <CodeBlock code={examples.templatePayload} language="json" />
              </div>
            </section>

            {/* Status Polling */}
            <section
              id="tracking"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-5"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconBolt className="size-5 text-muted-foreground" />
                Email Status Polling
              </h2>
              <div className="p-3.5 rounded-lg font-mono text-xs sm:text-sm bg-muted text-foreground border border-border break-all">
                GET {SMTP_API_BASE_URL}/api/email/status/:id
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Replace <code className="font-mono text-foreground">:id</code> with the message ID
                returned by the send endpoint. Poll every 2 to 3 seconds until status reaches{" "}
                <code className="font-mono text-foreground">sent</code> or{" "}
                <code className="font-mono text-foreground">failed</code>.
              </p>

              <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
                <Badge variant="outline">pending</Badge>
                <IconArrowRight className="size-3.5 text-muted-foreground" />
                <Badge variant="outline">sending</Badge>
                <IconArrowRight className="size-3.5 text-muted-foreground" />
                <Badge>sent</Badge>
                <span className="text-muted-foreground">/</span>
                <Badge variant="destructive">failed</Badge>
              </div>
            </section>

            {/* SSE */}
            <section
              id="sse-events"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-5"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconRadio className="size-5 text-muted-foreground" />
                Real-Time Events (SSE)
              </h2>
              <div className="p-3.5 rounded-lg font-mono text-xs sm:text-sm bg-muted text-foreground border border-border break-all">
                GET {SMTP_API_BASE_URL}/api/email/events/:id
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Connect with an <code className="font-mono text-foreground">x-api-key</code> header
                or <code className="font-mono text-foreground">?apiKey=</code> query parameter to
                stream delivery transitions in real time without polling overhead.
              </p>
              <CodeBlock
                language="json"
                code={`data: {"id":"68ff93116cd6d04590c93716","status":"pending","time":"2026-12-09T10:30:00Z"}

data: {"id":"68ff93116cd6d04590c93716","status":"sending","time":"2026-12-09T10:30:02Z"}

data: {"id":"68ff93116cd6d04590c93716","status":"sent","time":"2026-12-09T10:30:04Z"}`}
              />
            </section>

            {/* Code Examples */}
            <section
              id="examples"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-5"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconCode className="size-5 text-muted-foreground" />
                Code Examples
              </h2>

              <Tabs
                value={activeLang}
                onValueChange={(val) => setParams({ lang: val === "curl" ? null : val })}
              >
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="curl" className="font-mono text-xs">cURL</TabsTrigger>
                  <TabsTrigger value="node" className="font-mono text-xs">Node.js</TabsTrigger>
                  <TabsTrigger value="python" className="font-mono text-xs">Python</TabsTrigger>
                  <TabsTrigger value="browser" className="font-mono text-xs">Browser</TabsTrigger>
                  <TabsTrigger value="php" className="font-mono text-xs">PHP</TabsTrigger>
                  <TabsTrigger value="aspnet" className="font-mono text-xs">ASP.NET</TabsTrigger>
                </TabsList>
                <TabsContent value="curl"><CodeBlock code={examples.curl} language="bash" /></TabsContent>
                <TabsContent value="node"><CodeBlock code={examples.node} language="javascript" /></TabsContent>
                <TabsContent value="python"><CodeBlock code={examples.python} language="python" /></TabsContent>
                <TabsContent value="browser"><CodeBlock code={examples.browser} language="javascript" /></TabsContent>
                <TabsContent value="php"><CodeBlock code={examples.php} language="php" /></TabsContent>
                <TabsContent value="aspnet"><CodeBlock code={examples.aspnet} language="csharp" /></TabsContent>
              </Tabs>
            </section>

            {/* Responses */}
            <section
              id="responses"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-5"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconAlertCircle className="size-5 text-muted-foreground" />
                API Responses
              </h2>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs text-foreground">201 Created — Queued</p>
                  <CodeBlock
                    language="json"
                    code={`{\n  "success": true,\n  "id": "507f1f77bcf86cd799439011"\n}`}
                  />
                </div>
                <div className="space-y-1">
                  <p className="font-mono text-xs text-destructive">4xx / 5xx — Error</p>
                  <CodeBlock
                    language="json"
                    code={`{\n  "error": "Invalid or inactive API key"\n}`}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Meaning</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      ["400", "Missing required fields (to, subject/html, or invalid templateId)"],
                      ["401", "Missing x-api-key header"],
                      ["403", "Inactive key, invalid key, or App Credential ownership mismatch"],
                      ["404", "Email record not found"],
                      ["500", "Unexpected server error while queueing request"],
                    ].map(([code, meaning]) => (
                      <TableRow key={code}>
                        <TableCell className="font-mono text-xs font-semibold">{code}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{meaning}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>

            {/* Deliverability */}
            <section
              id="deliverability"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-4"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconSend className="size-5 text-muted-foreground" />
                Deliverability & Spam Safety
              </h2>
              <p className="text-sm md:text-base leading-relaxed text-muted-foreground">
                SMTPLite aligns every envelope and From header with the authenticated sender
                mailbox, includes a plain-text alternative, and removes active HTML before
                delivery. A per-message deliverability score is written to the server logs.
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {[
                  "From, Sender, Reply-To, and envelope sender are normalized to the authenticated mailbox",
                  "Scripts, iframes, forms, event handlers, and javascript: URLs are stripped from HTML",
                  "Transactional mail opts into Auto-Submitted headers; bulk mail opts into List-Unsubscribe",
                  "Message-ID uses the authenticated sender domain and Date is always set",
                  "For best inbox placement use a custom domain with SPF, DKIM, and DMARC",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <IconCheck className="size-4 mt-0.5 text-foreground shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Security */}
            <section
              id="security"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-4"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconLock className="size-5 text-muted-foreground" />
                Security & Rate Limits
              </h2>
              <p className="text-sm md:text-base leading-relaxed text-muted-foreground">
                Both the email API and user API use Redis-backed sliding-window limiters. Email
                sending is protected by an adaptive abuse engine instead of a low hard cap, so
                legitimate high-volume senders are not throttled like attackers.
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Administrators register one or more encrypted Redis connections in Console →
                Redis. Both APIs try them in priority order, cache the active client, and fail
                fast to in-process memory, so an unreachable Redis never stalls an API request.
                A <span className="font-mono">REDIS_URL</span> environment variable stays
                available as a fallback.
              </p>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Layer</TableHead>
                      <TableHead>Protection</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      ["IP / user-agent", "Sliding-window counters with temporary bans for sustained abuse"],
                      ["Email API key", "Per-key request burst detection; legitimate volume remains uncapped by default"],
                      ["Payload", "Replay detection, recipient burst scoring, header injection blocking, HTML sanitization"],
                      ["Auth", "Login/OTP burst limits, failed-attempt IP bans, strong password hashing"],
                      ["Console", "Password + one-time code, 5-minute IDLE, 15-minute absolute session, browser-close session loss"],
                      ["Observability", "Every request, error, email event, console action, and health probe is timestamped in SystemLog"],
                    ].map(([layer, protection]) => (
                      <TableRow key={layer}>
                        <TableCell className="text-xs font-medium text-foreground">{layer}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{protection}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground break-all">
                Internal health endpoint: {PUBLIC_DEPLOYMENT.healthUrl}
              </p>
            </section>

            {/* Architecture */}
            <section
              id="architecture"
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 md:p-8 space-y-5"
            >
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2 text-foreground">
                <IconServer className="size-5 text-muted-foreground" />
                System Architecture
              </h2>
              <ol className="space-y-3 text-sm text-muted-foreground">
                {[
                  "API request validates x-api-key, resolves the bound App Credential, renders any template variables, and inserts a pending document in MongoDB.",
                  "The worker wakes immediately via setImmediate and claims pending records atomically using claim timestamps.",
                  "Recipient domain MX records are verified with a 1-hour in-memory DNS cache to reject invalid domains early.",
                  "The worker decrypts the App Credential password in memory with AES-256-GCM and sends over pooled STARTTLS.",
                  "Final sent or failed states persist to MongoDB and emit live frames to connected SSE clients.",
                ].map((step, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="font-mono text-xs size-6 rounded-md border border-border bg-muted text-foreground flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          </article>
        </div>
      </div>

      <DocumentationSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        sections={documentationSections}
        onSelectSection={navigateToSection}
      />
    </div>
  );
};

export default Documentations;
