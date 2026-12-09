import React from "react";
import { Link } from "react-router-dom";
import { IconArrowUpRight } from "@tabler/icons-react";
import PageHeader from "@/components/site/page-header";
import { Separator } from "@/components/ui/separator";

export default function Smtplite() {
  return (
    <div className="bg-background min-h-screen">
      <PageHeader
        eyebrow="Architecture & Vision"
        title="About SMTPLite"
        description="How SMTPLite brings predictable REST delivery, isolated SMTP identities, and real-time event streaming to everyday application workflows."
      />

      <article className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8 py-10 md:py-12 space-y-10 text-sm md:text-base text-muted-foreground leading-relaxed">
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Why SMTPLite exists
          </h2>
          <p>
            Modern applications send transactional emails across almost every critical user journey:
            account verification, password resets, billing receipts, security alerts, and team
            invitations. Yet configuring raw SMTP connections directly inside application routes
            often introduces brittle blocking calls, scattered credentials across microservices, and
            zero visibility into whether a message actually left the relay or failed downstream.
          </p>
          <p>
            SMTPLite was designed to solve that problem with minimal operational overhead. Instead of
            forcing developers to abandon their existing SMTP credentials or rewrite business logic
            around proprietary mail providers, SMTPLite wraps your authenticated SMTP senders behind
            a lightweight queueing API, encrypted credential storage, reusable HTML templates, and
            live Server-Sent Events (SSE) delivery telemetry.
          </p>
        </section>

        <Separator />

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            How the delivery pipeline works
          </h2>
          <p>
            Every email submitted to the SMTPLite REST endpoint is authenticated against a scoped API
            key tied to a specific App Credential owned by your account. Rather than opening an SMTP
            handshake inline with your HTTP request, SMTPLite validates the payload, resolves any
            referenced template variables, records an immutable delivery record in MongoDB in the
            pending state, and returns a unique email identifier immediately.
          </p>
          <p>
            A background worker wakes automatically as messages enter the queue. Before attempting
            delivery, the worker performs a cached DNS MX record lookup on the recipient domain to
            fail fast on unreachable domains. It then decrypts the bound sender password inside
            memory using AES-256-GCM, retrieves or establishes a pooled TLS-encrypted Nodemailer
            transport, and dispatches the message. If a transient failure occurs, the worker applies
            exponential backoff scheduling while recording every attempt and error detail on the
            message timeline.
          </p>
          <p>
            Throughout this lifecycle, status transitions—queued, sending, sent, or failed—are
            broadcast through an event emitter directly to connected SSE subscribers and persisted
            for dashboard reporting. Applications can subscribe to real-time updates without
            implementing polling loops, while operators retain full audit history across API keys and
            sender identities.
          </p>
        </section>

        <Separator />

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Credential isolation and multi-key security
          </h2>
          <p>
            Security begins with separating how secrets are stored from how applications consume
            them. Your underlying SMTP app passwords are encrypted at rest with AES-256-GCM using a
            server-side 32-byte key, random initialization vectors, and authentication tags. Passwords
            are never exposed in API list responses or application logs, and plaintext values are
            decrypted only on explicit authenticated owner inspection or inside the isolated worker
            process during dispatch.
          </p>
          <p>
            Each account can maintain multiple independent App Credentials—for example, separating
            transactional alerts from billing notifications—and bind individual API keys to exact
            credentials. If a key is compromised or needs rotation, it can be toggled inactive or
            revoked immediately without affecting other services or exposing the underlying sender
            credentials. Sensitive account updates, such as changing your primary account email, are
            protected by short-lived, rate-limited six-digit OTP verification codes.
          </p>
        </section>

        <Separator />

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Template reusability and ownership
          </h2>
          <p>
            SMTPLite treats email templates as versioned, portable assets. Developers can author HTML
            layouts with double-curly placeholder syntax, preview live variable interpolation, and
            reference templates via immutable UUID identifiers in send payloads. When browsing shared
            community templates, saving a template creates a private, independent copy under your own
            account with a fresh identifier—ensuring your production integration remains resilient
            even if the original template is modified or removed.
          </p>
        </section>

        <Separator />

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Built by Gautam Makwana
          </h2>
          <p>
            SMTPLite is engineered and maintained by Gautam Makwana with a focus on straightforward
            developer ergonomics, high-contrast minimal interfaces, and dependable backend
            primitives. You can explore more engineering projects, write-ups, and contact details on
            the developer portfolio.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href="https://gautammakwana.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground transition-colors"
            >
              Visit gautammakwana.vercel.app
              <IconArrowUpRight className="size-4" />
            </a>
            <Link
              to="/docs"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Read API Documentation
              <IconArrowUpRight className="size-4" />
            </Link>
          </div>
        </section>
      </article>
    </div>
  );
}
