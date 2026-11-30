import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Copy,
  Check,
  Mail,
  Key,
  Send,
  AlertCircle,
  HelpCircle,
  Code,
  ExternalLink,
  Zap,
  Radio,
  Lock,
  ChevronDown,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/site/page-header";
import DocumentationSearch from "../components/DocumentationSearch";
import { useTheme } from "../context/ThemeContext";
import ScrollSearchOverlay from "../components/ScrollSearchOverlay";
import CodeBlock from "../components/CodeBlock";
import { examples, documentationSections } from "../mockData/docsData";

const API_BASE_URL =
  import.meta.env.VITE_SMTP_SERVER_API_BASE_URL || "http://localhost:5000";

const Documentations = () => {
  const { isSearchOpen, setIsSearchOpen } = useTheme();

  const scrollToSection = (e, id) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  

  const fixBarItems = [
    { id: "overview", icon: <HelpCircle size={16} />, label: "Overview" },
    {
      id: "app-credentials",
      icon: <Lock size={16} />,
      label: "APP Credentials",
    },
    { id: "auth", icon: <Key size={16} />, label: "Authentication" },
    { id: "send", icon: <Send size={16} />, label: "Send Email API" },
    {
      id: "template-sending",
      icon: <FileText size={16} />,
      label: "Template Sending",
    },
    { id: "tracking", icon: <Zap size={16} />, label: "Email Tracking API" },
    {
      id: "sse-events",
      icon: <Radio size={16} />,
      label: "Real-Time Events (SSE)",
    },
    { id: "examples", icon: <Code size={16} />, label: "Code Examples" },
    { id: "responses", icon: <AlertCircle size={16} />, label: "Responses" },
  ];

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ScrollSearchOverlay />
      <PageHeader
        eyebrow="Documentation"
        title="API Documentation"
        description="Integrate, send, and monitor transactional emails with SMTPLite REST endpoints and SSE streams."
      />
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap gap-3 items-center mb-8">
          <Button asChild size="sm">
            <Link to="/apikeys">
              <Key size={14} className="mr-1.5" /> Get API Key
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/quick-start">
              <Code size="14" className="mr-1.5" /> Quick Start
            </Link>
          </Button>
        </div>

        <main className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Sidebar */}
          <nav className="md:col-span-1 md:sticky md:top-20 self-start">
            <div className="rounded-lg border border-border bg-card p-2 shadow-xs">
              <ul className="space-y-0.5 text-xs">
                {fixBarItems.map(({ id, icon, label }) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={(e) => scrollToSection(e, id)}
                      className="w-full cursor-pointer flex items-center gap-2.5 py-2 px-3 rounded-md text-left text-muted-foreground hover:text-foreground hover:bg-muted transition-colors font-medium"
                    >
                      <span className="flex-shrink-0" aria-hidden="true">{icon}</span>
                      <span>{label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          {/* Content */}
          <article className="md:col-span-3 space-y-8">
            {/* Overview */}
            <section
              id="overview"
              className="rounded-lg border border-border bg-card p-6 md:p-8 space-y-4 shadow-xs"
            >
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <HelpCircle className="text-blue-600" />
                Overview
              </h2>
              <p
                className="leading-relaxed mb-3 text-muted-foreground"
              >
                RESEND is a worker-driven email API service that provides
                email sending functionality with minimal configuration. Our
                system is fully worker-based, selecting the latest emails and
                delivering them efficiently to recipients.
              </p>
              <div
                className="p-4 rounded-lg mt-4 bg-muted/60 border border-border border-l-2 border-l-foreground text-foreground"
              >
                <h3
                  className="font-semibold mb-2 text-foreground"
                >
                  Key Features:
                </h3>
                <ul
                  className="space-y-1 text-sm list-disc list-inside text-muted-foreground"
                >
                  <li>Real-time email status updates</li>
                  <li>Simple REST API with JSON payloads</li>
                  <li>
                    Works with Node.js, Python, PHP, ASP.NET, and browsers
                  </li>
                  <li>Worker-driven architecture for scalability</li>
                </ul>
              </div>
            </section>

            {/* APP Credentials */}
            <section
              id="app-credentials"
              className="rounded-lg border border-border bg-card p-6 md:p-8 space-y-4 shadow-xs mt-10"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <Lock className="text-foreground" />
                App Credentials (SMTP Access)
              </h2>

              <p
                className="leading-relaxed mb-4 text-muted-foreground"
              >
                To send emails securely using your own Google account, you need
                to set up <strong>App Credentials</strong>. These credentials
                consist of your <strong>App Name</strong>,{" "}
                <strong>Google Account Email</strong>, and a{" "}
                <strong>Google App Password</strong>. This password is{" "}
                <em>not your normal Gmail password</em> — it’s a special one
                generated by Google for third-party apps like this system.
              </p>

              {/* How to Create Google App Password */}
              <div
                className="p-4 rounded-lg mb-4 bg-muted/60 border border-border border-l-2 border-l-foreground text-foreground"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  🧭 How to Create a Google App Password
                </h4>
                <ol className="list-decimal list-inside text-sm space-y-1">
                  <li>
                    Go to manage your google account and Enable{" "}
                    <strong>2-Step Verification</strong> if not already enabled.
                  </li>
                  <li>
                    Visit{" "}
                    <a
                      href="https://myaccount.google.com/apppasswords"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline inline-flex items-center gap-1 transition-colors duration-200 text-link"
                    >
                      Create and manage your app password{" "}
                      <ExternalLink size={14} />
                    </a>
                  </li>
                  <li>
                    Give it app name then click <strong>Create</strong>.
                  </li>
                  <li>
                    Copy the generated app password (looks like{" "}
                    <code
                      className="px-2 py-1 rounded text-sm bg-muted text-muted-foreground"
                    >
                      flxi ayoi tfmt vlam
                    </code>{" "}
                    ) and paste it when creating your App Credentials in our
                    website.
                  </li>
                </ol>
              </div>

              {/* Security Info */}
              <div
                className="p-4 rounded transition-colors duration-300 p-4 rounded-lg bg-muted border border-border border-l-2 border-l-foreground text-foreground my-3"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  🔐 Security & Encryption
                </h4>
                <p className="text-sm text-muted-foreground">
                  Your app password is <strong>securely encrypted</strong> using
                  industry-grade AES-256 encryption before being stored. Even if
                  our database is compromised, your credentials remain
                  unreadable. They’re only decrypted temporarily and securely
                  inside our mail worker when sending emails.
                </p>
              </div>

              {/* Link to Manage App Credentials */}
              <div
                className="mt-4 p-4 rounded transition-colors duration-300 p-4 rounded-lg bg-muted border border-border border-l-2 border-l-foreground text-foreground my-3"
              >
                <p className="text-sm text-foreground">
                  <strong>Manage your App Credentials:</strong> Visit{" "}
                  <Link
                    to="/app-credentials"
                    className="inline-flex underline items-center gap-1 transition-colors duration-200 text-link underline"
                  >
                    App Credentials Setup <ExternalLink size={14} />
                  </Link>
                </p>
              </div>
            </section>

            {/* Authentication */}
            <section
              id="auth"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <Key className="text-foreground" />
                Authentication
              </h2>

              <p
                className="leading-relaxed mb-4 text-muted-foreground"
              >
                All API requests require an API key. Include it in the{" "}
                <code
                  className="px-2 py-1 rounded text-sm bg-muted text-muted-foreground"
                >
                  x-api-key
                </code>{" "}
                header of every request.
              </p>

              {/* Info Box */}
              <div
                className="p-4 rounded transition-colors duration-300 p-4 rounded-lg bg-muted border border-border border-l-2 border-l-foreground text-foreground my-3"
              >
                <p className="text-sm text-foreground">
                  <strong>Get your API key:</strong> Visit{" "}
                  <Link
                    to="/apikeys"
                    className="inline-flex items-center gap-1 transition-colors duration-200 text-link underline"
                  >
                    API Keys Management <ExternalLink size={14} />
                  </Link>
                </p>
              </div>

              {/* New Notice: App Credentials Requirement */}
              <div
                className="mt-4 p-4 rounded flex items-start gap-2 transition-colors duration-300 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 border-l-2 border-l-amber-500 text-amber-900 dark:text-amber-200 my-3"
              >
                <span className="text-xl">⚠️</span>
                <div>
                  <h4
                    className="font-semibold mb-1 text-amber-600 dark:text-amber-400"
                  >
                    App Credentials Required
                  </h4>
                  <p
                    className="text-sm leading-relaxed text-amber-700 dark:text-amber-300"
                  >
                    Before creating an API key, please add your App Credentials
                    under{" "}
                    <Link
                      to="/app-credentials"
                      className="underline font-medium transition-colors duration-200 text-link"
                    >
                      SMTP App Credentials
                    </Link>
                    . Only users with valid credentials can generate API keys.
                  </p>
                </div>
              </div>

              {/* Security Warning Box */}
              <div
                className="mt-4 p-4 rounded transition-colors duration-300 p-4 rounded-lg bg-muted border border-border border-l-2 border-l-foreground text-foreground my-3"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  🔒 Security Note:
                </h4>
                <p className="text-sm text-muted-foreground">
                  Never expose your API key in client-side code. Use environment
                  variables and make API calls from your backend server.
                </p>
              </div>
            </section>

            {/* Send Email API */}
            <section
              id="send"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <Send className="text-foreground" />
                Send Email API
              </h2>

              {/* Endpoint Section */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Endpoint
                </h3>
                <div
                  className="p-4 rounded-lg font-mono text-sm bg-muted text-foreground border border-border rounded-lg"
                >
                  POST {API_BASE_URL}/api/email/send
                </div>
              </div>

              {/* Headers Table */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Headers
                </h3>
                <table
                  className="w-full border-collapse text-sm rounded overflow-hidden border border-border p-2.5 text-xs"
                >
                  <thead>
                    <tr
                      className="bg-muted text-foreground"
                    >
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Header
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Value
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Required
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      className="bg-card text-card-foreground"
                    >
                      <td
                        className="p-3 font-mono border border-border p-2.5 text-xs"
                      >
                        Content-Type
                      </td>
                      <td
                        className="p-3 font-mono border border-border p-2.5 text-xs"
                      >
                        application/json
                      </td>
                      <td
                        className="p-3 font-semibold border border-border p-2.5 text-xs font-mono font-medium text-foreground"
                      >
                        Yes
                      </td>
                    </tr>
                    <tr
                      className="bg-card text-card-foreground"
                    >
                      <td
                        className="p-3 font-mono border border-border p-2.5 text-xs"
                      >
                        x-api-key
                      </td>
                      <td
                        className="p-3 border border-border p-2.5 text-xs"
                      >
                        Your API key
                      </td>
                      <td
                        className="p-3 font-semibold border border-border p-2.5 text-xs font-mono font-medium text-foreground"
                      >
                        Yes
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Request Body Table */}
              <div>
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Request Body
                </h3>
                <table
                  className="w-full border-collapse text-sm rounded overflow-hidden border border-border p-2.5 text-xs"
                >
                  <thead>
                    <tr
                      className="bg-muted text-foreground"
                    >
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Field
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Type
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Required
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Description
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        field: "to",
                        type: "string",
                        desc: "Recipient email address",
                      },
                      {
                        field: "subject",
                        type: "string",
                        desc: "Email subject line",
                      },
                      {
                        field: "html",
                        type: "string",
                        desc: "HTML email body",
                      },
                    ].map((row, index) => (
                      <tr
                        key={index}
                        className="bg-card text-card-foreground"
                      >
                        <td
                          className="p-3 font-mono border border-border p-2.5 text-xs"
                        >
                          {row.field}
                        </td>
                        <td
                          className="p-3 border border-border p-2.5 text-xs"
                        >
                          {row.type}
                        </td>
                        <td
                          className="p-3 font-semibold border border-border p-2.5 text-xs font-mono font-medium text-foreground"
                        >
                          Yes
                        </td>
                        <td
                          className="p-3 border border-border p-2.5 text-xs"
                        >
                          {row.desc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Template Based Email Sending */}
            <section
              id="template-sending"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <FileText className="text-foreground" />
                Template Based Email Sending
              </h2>

              <p
                className="leading-relaxed mb-4 text-muted-foreground"
              >
                Create and manage HTML templates in the <strong>Email Template Builder</strong>. 
                Each template has a unique <strong>Template ID</strong> (UUID) and supports 
                <strong>dynamic variables</strong> that are replaced at runtime.
              </p>

              {/* Endpoint Section */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Endpoint
                </h3>
                <div
                  className="p-4 rounded-lg font-mono text-sm bg-muted text-foreground border border-border rounded-lg"
                >
                  POST {API_BASE_URL}/api/email/send
                </div>
              </div>

              {/* Request Body Table for Template */}
              <div>
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Request Body (Template Mode)
                </h3>
                <table
                  className="w-full border-collapse text-sm rounded overflow-hidden border border-border p-2.5 text-xs"
                >
                  <thead>
                    <tr
                      className="bg-muted text-foreground"
                    >
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Field
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Type
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Required
                      </th>
                      <th
                        className="p-3 text-left border border-border p-2.5 text-xs"
                      >
                        Description
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        field: "to",
                        type: "string",
                        required: "Yes",
                        desc: "Recipient email address",
                      },
                      {
                        field: "templateId",
                        type: "string (UUID)",
                        required: "Yes",
                        desc: "The unique ID of your created template",
                      },
                      {
                        field: "variables",
                        type: "object",
                        required: "No",
                        desc: "Key-value pairs for template placeholders (e.g., {{name}})",
                      },
                      {
                        field: "subject",
                        type: "string",
                        required: "No",
                        desc: "Override the default template subject",
                      },
                    ].map((row, index) => (
                      <tr
                        key={index}
                        className="bg-card text-card-foreground"
                      >
                        <td
                          className="p-3 font-mono border border-border p-2.5 text-xs"
                        >
                          {row.field}
                        </td>
                        <td
                          className="p-3 border border-border p-2.5 text-xs"
                        >
                          {row.type}
                        </td>
                        <td
                          className="p-3 font-semibold border border-border p-2.5 text-xs font-mono font-medium"
                        >
                          {row.required}
                        </td>
                        <td
                          className="p-3 border border-border p-2.5 text-xs"
                        >
                          {row.desc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Example JSON Payload */}
              <div className="mt-8">
                <h3
                  className="text-lg font-semibold mb-3 text-foreground"
                >
                  Example JSON Payload
                </h3>
                <p
                  className="text-sm mb-4 text-muted-foreground"
                >
                  This example demonstrates a complete request body using a <strong>templateId</strong> and <strong>dynamic variables</strong>.
                </p>
                <CodeBlock
                  id="template-json-example"
                  language="json"
                  code={`{
  "to": "gmakwana989@rku.ac.in",
  "subject": "Hello",
  "templateId": "b4a906a5-5fb8-43e8-9c5d-84025a0d442d",
  "variables": {
    "companyName": "RKU",
    "name": "Gautam"
  },
  "html": "Optional: Custom HTML content"
}`}
                />
              </div>
            </section>

            {/* tracking Endpoint */}
            <section
              id="tracking"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <Zap className="text-foreground" />
                Email Tracking Endpoint
              </h2>

              {/* Endpoint Section */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Endpoint
                </h3>
                <div
                  className="p-4 rounded-lg font-mono text-sm bg-muted/70 text-muted-foreground border border-border rounded-lg"
                >
                  GET {API_BASE_URL}/api/email/status/:id
                </div>
                <p
                  className="text-sm mt-2 text-muted-foreground"
                >
                  Replace{" "}
                  <code
                    className="px-2 py-1 rounded bg-muted text-foreground"
                  >
                    :id
                  </code>{" "}
                  with the email ID returned from the send endpoint.
                </p>
              </div>

              {/* Event Stream Format */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Event Stream Format
                </h3>
                <p className="mb-3 text-muted-foreground">
                  The server will send JSON events as the email status changes:
                </p>
                <CodeBlock
                  code={`// Status updates sent via SSE
{"id": "68ff93116cd6d04590c93716","status": "pending", "timestamp": "2025-01-15T10:30:00Z"}
{"id": "68ff93116cd6d04590c93716","status": "sending", "timestamp": "2025-01-15T10:30:05Z"}
{"id": "68ff93116cd6d04590c93716","status": "sent", "timestamp": "2025-01-15T10:30:10Z"}`}
                  language="json"
                  id="sse-format"
                />
              </div>

              {/* Status Flow */}
              <div
                className="p-4 rounded border-l-4 bg-muted border border-border"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  Status Flow:
                </h4>
                <div
                  className="flex items-center gap-2 text-sm flex-wrap text-foreground"
                >
                  <span
                    className="px-3 py-1 rounded bg-muted text-muted-foreground"
                  >
                    pending
                  </span>
                  <span>→</span>
                  <span
                    className="px-3 py-1 rounded bg-muted text-foreground"
                  >
                    sending
                  </span>
                  <span>→</span>
                  <span
                    className="px-3 py-1 rounded bg-primary text-primary-foreground"
                  >
                    sent
                  </span>
                  <span>/</span>
                  <span
                    className="px-3 py-1 rounded bg-muted text-foreground"
                  >
                    failed
                  </span>
                </div>
              </div>
            </section>

            {/* Real-Time Email Events (SSE) */}
            <section
              id="sse-events"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <Radio className="text-foreground" />
                Real-Time Email Events (SSE)
              </h2>

              <p
                className="leading-relaxed mb-4 text-muted-foreground"
              >
                Server-Sent Events (SSE) provide real-time email delivery status
                updates without the need for polling. Connect to the events
                endpoint and receive automatic status updates as your email
                progresses through the delivery pipeline.
              </p>

              {/* Endpoint Section */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Endpoint
                </h3>
                <div
                  className="p-4 rounded-lg font-mono text-sm bg-muted text-foreground border border-border rounded-lg"
                >
                  GET {API_BASE_URL}/api/email/events/:id
                </div>
                <p
                  className="text-sm mt-2 text-muted-foreground"
                >
                  Replace{" "}
                  <code
                    className="px-2 py-1 rounded bg-muted text-muted-foreground"
                  >
                    :id
                  </code>{" "}
                  with the email ID returned from the send endpoint.
                </p>
              </div>

              {/* How It Works */}
              <div
                className="p-4 rounded mb-6 transition-colors duration-300 p-4 rounded-lg bg-muted border border-border border-l-2 border-l-foreground text-foreground my-3"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  🔄 How It Works
                </h4>
                <ol className="list-decimal list-inside text-sm space-y-2">
                  <li>
                    Send email via <code>/api/email/send</code> and receive
                    email ID
                  </li>
                  <li>
                    Connect to <code>/api/email/events/:id</code> to start
                    listening
                  </li>
                  <li>Receive real-time status updates as they occur</li>
                  <li>
                    Connection automatically closes when email reaches final
                    status (sent/failed)
                  </li>
                </ol>
              </div>

              {/* Event Stream Format */}
              <div className="mb-6">
                <h3
                  className="text-lg font-semibold mb-2 text-foreground"
                >
                  Event Stream Format
                </h3>
                <p
                  className="mb-3 text-sm text-muted-foreground"
                >
                  The server sends JSON events in SSE format. Each event
                  contains the email status:
                </p>
                <CodeBlock
                  code={`data: {"id": "68ff93116cd6d04590c93716","status": "pending", "timestamp": "2025-01-15T10:30:00Z"}

data: {"id": "68ff93116cd6d04590c93716","status": "sending", "timestamp": "2025-01-15T10:30:05Z"}

data: {"id": "68ff93116cd6d04590c93716","status": "sent", "timestamp": "2025-01-15T10:30:10Z"}`}
                  language="text"
                  id="sse-format"
                />
              </div>

              {/* Status Flow */}
              <div
                className="p-4 rounded border-l-4 mb-6 bg-muted border border-border"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  📊 Status Flow:
                </h4>
                <div
                  className="flex items-center gap-2 text-sm flex-wrap text-foreground"
                >
                  <span
                    className="px-3 py-1 rounded bg-muted text-muted-foreground"
                  >
                    pending
                  </span>
                  <span>→</span>
                  <span
                    className="px-3 py-1 rounded bg-muted text-foreground"
                  >
                    sending
                  </span>
                  <span>→</span>
                  <span
                    className="px-3 py-1 rounded bg-primary text-primary-foreground"
                  >
                    sent
                  </span>
                  <span>/</span>
                  <span
                    className="px-3 py-1 rounded bg-muted text-foreground"
                  >
                    failed
                  </span>
                </div>
              </div>

              {/* Benefits */}
              <div
                className="mt-6 p-4 rounded transition-colors duration-300 p-4 rounded-lg bg-muted border border-border border-l-2 border-l-foreground text-foreground my-3"
              >
                <h4
                  className="font-semibold mb-2 text-foreground"
                >
                  ✨ Benefits of SSE vs Polling
                </h4>
                <ul className="text-sm space-y-1 list-disc list-inside">
                  <li>
                    No need to repeatedly call the API - server pushes updates
                    to you
                  </li>
                  <li>Real-time updates with minimal latency</li>
                  <li>Reduced server load and API calls</li>
                  <li>Automatic connection management</li>
                  <li>Native browser support with simple fetch API</li>
                </ul>
              </div>
            </section>

            {/* Examples */}
            <section
              id="examples"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-6 flex items-center gap-2 text-foreground"
              >
                <Code className="text-foreground" />
                Code Examples
              </h2>

              <div className="space-y-8">
                {/* Basic Email Sending */}
                <div>
                  <h3
                    className="text-xl font-semibold mb-4 text-foreground"
                  >
                    Basic Email Sending
                  </h3>

                  <div className="space-y-6">
                    <div>
                      <h4
                        className="text-lg font-semibold mb-3 text-foreground"
                      >
                        PHP
                      </h4>
                      <CodeBlock code={examples.php} language="php" id="php" />
                    </div>

                    <div>
                      <h4
                        className="text-lg font-semibold mb-3 text-foreground"
                      >
                        ASP.NET (C#)
                      </h4>
                      <CodeBlock
                        code={examples.aspnet}
                        language="csharp"
                        id="aspnet"
                      />
                    </div>
                  </div>
                </div>

                {/* Real-Time Tracking */}
                <div>
                  <div className="space-y-6">
                    <div>
                      <h4
                        className="text-lg font-semibold mb-3 text-foreground"
                      >
                        Node.js
                      </h4>
                      <CodeBlock
                        code={examples.node}
                        language="javascript"
                        id="sse-node"
                      />
                    </div>

                    <div>
                      <h4
                        className="text-lg font-semibold mb-3 text-foreground"
                      >
                        Browser with EventSource
                      </h4>
                      <CodeBlock
                        code={examples.browser}
                        language="javascript"
                        id="sse-browser"
                      />
                    </div>

                    <div>
                      <h4
                        className="text-lg font-semibold mb-3 text-foreground"
                      >
                        Python
                      </h4>
                      <CodeBlock
                        code={examples.python}
                        language="python"
                        id="sse-python"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Responses */}
            <section
              id="responses"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-4 flex items-center gap-2 text-foreground"
              >
                <AlertCircle className="text-foreground" />
                API Responses
              </h2>

              <div className="space-y-6">
                <div>
                  <h3
                    className="text-lg font-semibold mb-2 text-emerald-500"
                  >
                    Success Response (200)
                  </h3>
                  <p
                    className="text-sm mb-2 text-muted-foreground"
                  >
                    When email is successfully queued:
                  </p>
                  <CodeBlock
                    code={`{
  "success": true,
  "id": "507f1f77bcf86cd799439011",
  "message": "Email queued successfully"
}`}
                    language="json"
                    id="success-response"
                  />
                </div>

                <div>
                  <h3
                    className="text-lg font-semibold mb-2 text-red-500"
                  >
                    Error Response (400/401/500)
                  </h3>
                  <CodeBlock
                    code={`{
  "success": false,
  "error": "Invalid API key"
}`}
                    language="json"
                    id="error-response"
                  />
                </div>

                <div>
                  <h3
                    className="text-lg font-semibold mb-2 text-foreground"
                  >
                    Email Status Updates
                  </h3>
                  <p
                    className="text-sm mb-2 text-muted-foreground"
                  >
                    Events sent during email delivery:
                  </p>
                  <CodeBlock
                    code={`// Event 1: Email is queued
{"status": "pending", "id": "507f1f77bcf86cd799439011"}

// Event 2: Email is being sent
{"status": "sending", "id": "507f1f77bcf86cd799439011"}

// Event 3: Email sent successfully
{
  "status": "sent",
  "id": "507f1f77bcf86cd799439011",
  "timestamp": "2025-10-27T10:30:00.000Z"
}
`}
                    language="json"
                    id="sse-responses"
                  />
                </div>

                <div
                  className="rounded p-4 border-l-4 bg-amber-500/10 border-l-2 border-l-amber-500 p-4 rounded-lg my-3"
                >
                  <h4
                    className="font-semibold mb-2 text-foreground"
                  >
                    Common Error Codes
                  </h4>
                  <ul className="space-y-2 text-sm">
                    {[
                      [
                        "400",
                        "Invalid request body, missing required fields (to, subject, html)",
                      ],
                      ["401", "Invalid or missing x-api-key header"],
                      ["404", "Email ID not found (for SSE endpoint)"],
                      ["500", "Server error while processing request"],
                    ].map(([code, message]) => (
                      <li key={code} className="flex items-start gap-2">
                        <strong
                          className="min-w-[3rem] text-foreground"
                        >
                          {code}:
                        </strong>
                        <span className="text-muted-foreground">
                          {message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Architecture Overview */}
            <section
              id="architecture"
              className="rounded-lg shadow p-6 transition-colors duration-300 bg-card text-card-foreground border border-border rounded-lg shadow-xs"
            >
              <h2
                className="text-2xl font-bold mb-6 flex items-center gap-2 text-foreground"
              >
                <Code className="text-foreground" />
                System Architecture
              </h2>

              <div
                className="rounded-lg p-6 mb-6 bg-muted text-muted-foreground"
              >
                <h3
                  className="font-semibold mb-4 text-foreground"
                >
                  How RESEND Works
                </h3>

                <div className="space-y-3 text-sm">
                  {[
                    "Email Queued: Your request is validated and stored in MongoDB with status 'pending'",
                    "Event Emitted: Backend EventEmitter broadcasts the queue event",
                    "Worker Processes: Background worker picks up the email and changes status to 'sending'",
                    "SMTP Delivery: Email sent via Nodemailer through configured SMTP server",
                    "Email Updates: Each status change emits on database and change it status",
                  ].map((step, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <div
                        className="rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 font-bold bg-foreground text-background"
                      >
                        {index === 5 ? "✓" : index + 1}
                      </div>
                      <div>{step}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Key Technologies */}
              <div className="rounded-lg p-4">
                <h4
                  className="font-semibold mb-3 text-foreground"
                >
                  Key Technologies
                </h4>

                <ul className="grid grid-cols-2 gap-2 text-sm">
                  {[
                    "Node.js + Express",
                    "MongoDB",
                    "Nodemailer",
                    "EventEmitter",
                    "REST API",
                  ].map((tech, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="text-emerald-500">✓</span> {tech}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </article>
        </main>
      </div>
      <DocumentationSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        sections={documentationSections}
      />
    </div>
  );
};

export default Documentations;
