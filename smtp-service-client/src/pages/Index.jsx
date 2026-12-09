import React from "react";
import { Link } from "react-router-dom";
import {
  IconArrowRight,
  IconCheck,
  IconKey,
  IconLock,
  IconMail,
  IconRadio,
  IconTerminal2,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Section from "@/components/site/section";
import CTABanner from "@/components/site/cta-banner";
import CodeBlock from "@/components/CodeBlock";
import TerminalEmailTester from "@/components/TerminalEmailTester";
import { SMTP_API_BASE_URL } from "@/lib/api-client";
import { useAuthStore, selectUser } from "@/stores/useAuthStore";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

const SNIPPETS = {
  curl: `curl -X POST "${SMTP_API_BASE_URL}/api/email/send" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: lite_your_api_key" \\
  -d '{
    "to": "alex@company.com",
    "templateId": "b4a906a5-5fb8-43e8-9c5d-84025a0d442d",
    "variables": {
      "name": "Alex",
      "otp": "482910"
    }
  }'`,
  node: `const res = await fetch("${SMTP_API_BASE_URL}/api/email/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": process.env.SMTPLITE_API_KEY,
  },
  body: JSON.stringify({
    to: "alex@company.com",
    subject: "Password reset verification",
    html: "<p>Use code <strong>482910</strong> to confirm.</p>",
  }),
});

const { id } = await res.json();
// Subscribe to real-time status events via SSE
const stream = await fetch(\`${SMTP_API_BASE_URL}/api/email/events/\${id}\`, {
  headers: { "x-api-key": process.env.SMTPLITE_API_KEY },
});`,
  python: `import requests

resp = requests.post(
    "${SMTP_API_BASE_URL}/api/email/send",
    headers={"x-api-key": API_KEY},
    json={
        "to": "alex@company.com",
        "templateId": "b4a906a5-5fb8-43e8-9c5d-84025a0d442d",
        "variables": {"name": "Alex", "otp": "482910"},
    },
    timeout=10,
)
email_id = resp.json()["id"]`,
};

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Encrypt SMTP credentials",
    detail:
      "Add one or more sender identities. App passwords are encrypted at rest using AES-256-GCM before touching MongoDB.",
  },
  {
    step: "02",
    title: "Issue scoped API keys",
    detail:
      "Bind each API key to a specific App Credential so billing, auth, and product alerts send from the exact right inbox.",
  },
  {
    step: "03",
    title: "Queue in milliseconds",
    detail:
      "Send a JSON request with raw HTML or a templateId UUID. Requests validate and enqueue immediately without blocking on SMTP handshakes.",
  },
  {
    step: "04",
    title: "Verify MX & stream status",
    detail:
      "Background workers check recipient MX records, dispatch over pooled TLS transport, and emit queued, sending, sent, or failed over SSE.",
  },
];

export default function Index() {
  const user = useAuthStore(selectUser);
  const { getParam, setParams } = useRouteQuery();
  const testerOpen = getParam("modal") === "tester";
  const rawSnippet = getParam("snippet", "curl");
  const activeSnippet = ["curl", "node", "python"].includes(rawSnippet) ? rawSnippet : "curl";

  const setTesterOpen = (open) =>
    setParams({ modal: open ? "tester" : null }, { replace: !open });

  return (
    <div className="bg-background min-h-screen">
      {testerOpen && (
        <TerminalEmailTester open={testerOpen} onClose={() => setTesterOpen(false)} />
      )}

      {/* Hero */}
      <section className="relative py-12 md:py-20 border-b border-border overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black, transparent)",
          }}
        />
        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <Badge variant="outline" className="font-mono text-[11px] uppercase tracking-wider">
                REST + SSE Email Delivery
              </Badge>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-foreground leading-[1.04]">
                Transactional email through your own SMTP senders.
              </h1>
              <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-xl">
                SMTPLite puts an async worker queue, AES-256-GCM credential vault, reusable
                templates, and live Server-Sent Events telemetry in front of your SMTP accounts.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link to={user ? "/dashboard" : "/register"}>
                    {user ? "Open dashboard" : "Start for free"}
                    <IconArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/docs">Read API docs</Link>
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  className="text-muted-foreground hover:text-foreground gap-2"
                  onClick={() => setTesterOpen(true)}
                >
                  <IconTerminal2 className="size-4" />
                  Test live endpoint
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
                <Tabs
                  value={activeSnippet}
                  onValueChange={(val) =>
                    setParams({ snippet: val === "curl" ? null : val })
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 mb-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      POST /api/email/send
                    </span>
                    <TabsList>
                      <TabsTrigger value="curl" className="font-mono text-xs">
                        cURL
                      </TabsTrigger>
                      <TabsTrigger value="node" className="font-mono text-xs">
                        Node.js
                      </TabsTrigger>
                      <TabsTrigger value="python" className="font-mono text-xs">
                        Python
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  <TabsContent value="curl" className="mt-0">
                    <CodeBlock code={SNIPPETS.curl} language="bash" />
                  </TabsContent>
                  <TabsContent value="node" className="mt-0">
                    <CodeBlock code={SNIPPETS.node} language="javascript" />
                  </TabsContent>
                  <TabsContent value="python" className="mt-0">
                    <CodeBlock code={SNIPPETS.python} language="python" />
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Step-by-step flow */}
      <Section divider>
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
            How it works
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
            Four steps from credentials to verified delivery.
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-border pt-8">
          {PIPELINE_STEPS.map((item) => (
            <li key={item.step} className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs px-2 py-0.5 rounded border border-border bg-muted text-foreground">
                  {item.step}
                </span>
                <div className="h-px flex-1 bg-border hidden lg:block" />
              </div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                {item.title}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {item.detail}
              </p>
            </li>
          ))}
        </ol>
      </Section>

      {/* Alternating feature rows */}
      <Section divider>
        <div className="space-y-16 md:space-y-20">
          {/* Row 1 */}
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                Multi-credential routing
              </p>
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
                Bind every API key to the exact sender account it needs.
              </h2>
              <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
                Separate authentication emails, customer receipts, and internal alerts across
                multiple SMTP App Credentials under one workspace. Rotate or deactivate an
                individual key at any time without touching your application secrets.
              </p>
              <ul className="space-y-2 pt-1 text-sm text-foreground">
                <li className="flex items-center gap-2">
                  <IconCheck className="size-4 text-muted-foreground shrink-0" />
                  <span>AES-256-GCM encryption at rest with random IVs</span>
                </li>
                <li className="flex items-center gap-2">
                  <IconCheck className="size-4 text-muted-foreground shrink-0" />
                  <span>Ownership enforced between API keys and App Credentials</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-border bg-muted/40 p-5 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-border pb-2.5 text-muted-foreground">
                  <span>Key Binding Overview</span>
                  <span>AES-256-GCM</span>
                </div>
                <div className="rounded-lg border border-border bg-card p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <IconKey className="size-4 text-muted-foreground shrink-0" />
                    <div className="truncate">
                      <p className="font-semibold text-foreground">auth-production</p>
                      <p className="text-[11px] text-muted-foreground">lite_9fA3...xQ81</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded border border-border bg-muted">
                    <IconLock className="size-3" />
                    <span>auth@acme.io</span>
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-card p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <IconKey className="size-4 text-muted-foreground shrink-0" />
                    <div className="truncate">
                      <p className="font-semibold text-foreground">billing-worker</p>
                      <p className="text-[11px] text-muted-foreground">lite_4kT7...mN20</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded border border-border bg-muted">
                    <IconLock className="size-3" />
                    <span>billing@acme.io</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2 (Reversed on desktop) */}
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 lg:order-2 space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                Reusable templates
              </p>
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
                Versioned HTML templates with runtime variable injection.
              </h2>
              <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
                Keep markup out of your backend codebase. Build templates in the split-screen HTML
                editor, inspect detected placeholders automatically, or save independent private
                copies from the public gallery under your own UUID.
              </p>
              <div className="pt-1">
                <Button asChild variant="outline" size="sm">
                  <Link to="/email-template">
                    Browse template gallery <IconArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6 lg:order-1">
              <div className="rounded-xl border border-border bg-muted/40 p-5 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-border pb-2.5 text-muted-foreground">
                  <span>Template Resolution</span>
                  <span>UUID Immutable</span>
                </div>
                <div className="rounded-lg border border-border bg-card p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-foreground font-semibold">
                    <IconMail className="size-4 text-muted-foreground" />
                    <span>Verify your account — {`{{companyName}}`}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Detected placeholders: {`{{name}}`}, {`{{otp}}`}, {`{{companyName}}`}
                  </p>
                  <div className="rounded border border-border bg-muted/50 p-2.5 text-[11px] text-foreground">
                    templateId: b4a906a5-5fb8-43e8-9c5d-84025a0d442d
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3 */}
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                Live telemetry
              </p>
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
                Inspect every hop from queue claim to recipient inbox.
              </h2>
              <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
                Subscribe directly to delivery progress over Server-Sent Events or monitor delivery
                trends, error breakdowns, and credential volume from your customizable dashboard.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-border bg-muted/40 p-5 space-y-2.5 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-border pb-2.5 text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <IconRadio className="size-3.5" />
                    GET /api/email/events/:id
                  </span>
                  <span>text/event-stream</span>
                </div>
                {[
                  ["10:30:00.104", "pending", "Email queued · MX cache hit"],
                  ["10:30:00.289", "sending", "Claimed by worker · TLS handshake"],
                  ["10:30:00.842", "sent", "250 2.0.0 OK · Delivered"],
                ].map(([time, state, note]) => (
                  <div
                    key={state}
                    className="rounded-lg border border-border bg-card px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[11px] text-muted-foreground shrink-0">{time}</span>
                      <Badge variant="outline" className="text-[10px] uppercase shrink-0">
                        {state}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-muted-foreground truncate">{note}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Closing CTA */}
      <CTABanner
        eyebrow="Production ready"
        title="Deploy transactional email without managing mail servers."
        body="Create an account, connect your first SMTP App Credential, and ship verified emails in minutes."
        primary={{
          label: user ? "Go to dashboard" : "Create free account",
          href: user ? "/dashboard" : "/register",
        }}
        secondary={{ label: "Read documentation", href: "/docs" }}
      />
    </div>
  );
}
