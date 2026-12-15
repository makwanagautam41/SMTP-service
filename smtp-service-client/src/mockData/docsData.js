import {
  IconAlertCircle,
  IconCode,
  IconFileText,
  IconHelpCircle,
  IconKey,
  IconLock,
  IconRadio,
  IconSend,
  IconServer,
  IconBolt,
} from "@tabler/icons-react";
import { SMTP_API_BASE_URL } from "../lib/api-client";
import { PUBLIC_DEPLOYMENT } from "../lib/public-config";

export const examples = {
  curl: `# 1) Queue an email
curl -X POST "${SMTP_API_BASE_URL}/api/email/send" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{
    "to": "recipient@example.com",
    "subject": "Hello from SMTPLite",
    "html": "<strong>This email was delivered via SMTPLite.</strong>"
  }'

# 2) Subscribe to real-time SSE status events
curl -N "${SMTP_API_BASE_URL}/api/email/events/<EMAIL_ID>?apiKey=YOUR_API_KEY"`,

  template: `curl -X POST "${SMTP_API_BASE_URL}/api/email/send" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{
    "to": "recipient@example.com",
    "templateId": "YOUR_TEMPLATE_ID",
    "variables": {
      "name": "Alex Morgan",
      "otp": "123456"
    }
  }'`,

  templatePayload: `{
  "to": "recipient@example.com",
  "subject": "Verify your account",
  "templateId": "b4a906a5-5fb8-43e8-9c5d-84025a0d442d",
  "variables": {
    "companyName": "Acme Corp",
    "name": "Alex"
  }
}`,

  node: `const API_URL = "${SMTP_API_BASE_URL}";
const API_KEY = process.env.SMTPLITE_API_KEY;

async function sendEmail() {
  const res = await fetch(\`\${API_URL}/api/email/send\`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
    },
    body: JSON.stringify({
      to: "recipient@example.com",
      subject: "Hello from SMTPLite (Node.js)",
      html: "<strong>Delivered via SMTPLite REST API</strong>",
    }),
  });
  const data = await res.json();
  return data.id;
}

async function listenForUpdates(emailId) {
  const response = await fetch(\`\${API_URL}/api/email/events/\${emailId}\`, {
    headers: { "x-api-key": API_KEY },
  });

  if (!response.ok || !response.body) {
    throw new Error(\`SSE connection failed: \${response.status}\`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\\n\\n");
    buffer = parts.pop() || "";

    for (const chunk of parts) {
      const line = chunk.split("\\n").find((l) => l.startsWith("data:"));
      if (!line) continue;
      const event = JSON.parse(line.replace("data:", "").trim());
      console.log("Status:", event.status);
      if (event.status === "sent" || event.status === "failed") {
        await reader.cancel();
        return event;
      }
    }
  }
}

(async () => {
  const id = await sendEmail();
  if (id) await listenForUpdates(id);
})();`,

  browser: `async function sendAndTrackEmail() {
  const res = await fetch("${SMTP_API_BASE_URL}/api/email/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": "YOUR_API_KEY",
    },
    body: JSON.stringify({
      to: "recipient@example.com",
      subject: "Hello from SMTPLite",
      html: "<strong>Browser delivery test</strong>",
    }),
  });

  const data = await res.json();
  const url = \`${SMTP_API_BASE_URL}/api/email/events/\${data.id}?apiKey=YOUR_API_KEY\`;
  const es = new EventSource(url);

  es.onmessage = (e) => {
    const statusData = JSON.parse(e.data);
    console.log("Status update:", statusData.status);
    if (statusData.status === "sent" || statusData.status === "failed") {
      es.close();
    }
  };

  es.onerror = () => es.close();
}`,

  python: `import json
import requests

API_URL = "${SMTP_API_BASE_URL}"
API_KEY = "YOUR_API_KEY"

resp = requests.post(
    f"{API_URL}/api/email/send",
    json={
        "to": "recipient@example.com",
        "subject": "Hello from SMTPLite (Python)",
        "html": "<strong>Python integration</strong>",
    },
    headers={"Content-Type": "application/json", "x-api-key": API_KEY},
    timeout=15,
)
resp.raise_for_status()
email_id = resp.json().get("id")

with requests.get(
    f"{API_URL}/api/email/events/{email_id}",
    headers={"x-api-key": API_KEY},
    stream=True,
) as r:
    r.raise_for_status()
    for raw_line in r.iter_lines():
        if not raw_line:
            continue
        line = raw_line.decode("utf-8")
        if line.startswith("data: "):
            event = json.loads(line[len("data: "):])
            print("Status:", event.get("status"))
            if event.get("status") in ("sent", "failed"):
                break`,

  php: `<?php
$apiUrl = '${SMTP_API_BASE_URL}/api/email/send';
$apiKey = 'YOUR_API_KEY';

$payload = json_encode([
  'to' => 'recipient@example.com',
  'subject' => 'Hello from SMTPLite (PHP)',
  'html' => '<strong>PHP integration</strong>'
]);

$ch = curl_init($apiUrl);
curl_setopt($ch, CURLOPT_POST, 1);
curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  'Content-Type: application/json',
  'x-api-key: ' . $apiKey
]);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
$result = curl_exec($ch);
curl_close($ch);

$response = json_decode($result, true);
$emailId = $response['id'] ?? null;
echo "Email queued: " . $emailId . PHP_EOL;`,

  aspnet: `using System;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

class Program
{
    private static readonly HttpClient client = new HttpClient();
    private const string API_URL = "${SMTP_API_BASE_URL}";
    private const string API_KEY = "YOUR_API_KEY";

    static async Task Main()
    {
        var url = $"{API_URL}/api/email/send";
        client.DefaultRequestHeaders.Remove("x-api-key");
        client.DefaultRequestHeaders.Add("x-api-key", API_KEY);

        var payload = new {
            to = "recipient@example.com",
            subject = "Hello from SMTPLite (.NET)",
            html = "<strong>C# integration</strong>"
        };
        var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
        var resp = await client.PostAsync(url, content);
        resp.EnsureSuccessStatusCode();
        Console.WriteLine(await resp.Content.ReadAsStringAsync());
    }
}`,
};

export const deploymentEndpoints = [
  {
    label: "Email API",
    value: PUBLIC_DEPLOYMENT.smtpApiBaseUrl,
    description: "Send, status, and SSE endpoints",
  },
  {
    label: "User API",
    value: PUBLIC_DEPLOYMENT.userApiBaseUrl,
    description: "Authentication, dashboard, support, and console",
  },
  {
    label: "Health check",
    value: PUBLIC_DEPLOYMENT.healthUrl,
    description: "Detailed health requires x-internal-secret",
  },
  {
    label: "API host",
    value: `${PUBLIC_DEPLOYMENT.apiHost}${PUBLIC_DEPLOYMENT.smtpApiPort ? `:${PUBLIC_DEPLOYMENT.smtpApiPort}` : ""}`,
    description: "Deployment target configured through Vite environment variables",
  },
];

export const documentationSections = [
  {
    id: "overview",
    title: "Overview",
    icon: IconHelpCircle,
    description:
      "SMTPLite is a worker-driven transactional email API backed by encrypted SMTP App Credentials, scoped API keys, and real-time Server-Sent Events.",
    content: [
      "Queue-backed asynchronous dispatch with automatic retry scheduling",
      "Simple REST API with raw HTML or templateId JSON payloads",
      "Per-key binding to isolated AES-256-GCM encrypted App Credentials",
      "Real-time delivery telemetry via polling or SSE",
      `Current deployment endpoint: ${PUBLIC_DEPLOYMENT.smtpApiBaseUrl}`,
    ],
  },
  {
    id: "app-credentials",
    title: "App Credentials",
    icon: IconLock,
    description:
      "Connect one or more sender accounts using an App Name, sender email address, and 16-character Google App Password.",
    content: [
      "Enable 2-Step Verification in your Google account",
      "Generate a Google App Password from myaccount.google.com/apppasswords",
      "Passwords are encrypted at rest with AES-256-GCM and decrypted only inside the worker",
    ],
  },
  {
    id: "auth",
    title: "Authentication",
    icon: IconKey,
    description:
      "Every send or tracking API request requires an active API key passed in the x-api-key header.",
    content: [
      "Bind each API key to a specific App Credential owned by your account",
      "Toggle keys active or inactive instantly without deleting integration references",
      "Keep API keys in server-side environment variables only",
    ],
  },
  {
    id: "send",
    title: "Send Email API",
    icon: IconSend,
    description: `POST ${SMTP_API_BASE_URL}/api/email/send`,
    content: [
      "Required headers: Content-Type (application/json) and x-api-key",
      "Payload supports to, subject, html, text, or templateId + variables",
      "Returns HTTP 201 with the queued email id immediately",
    ],
  },
  {
    id: "template-sending",
    title: "Template Sending",
    icon: IconFileText,
    description: `POST ${SMTP_API_BASE_URL}/api/email/send with templateId`,
    content: [
      "Author HTML layouts with {{variable}} placeholders in the Template Builder",
      "Reference templates by immutable UUID templateId",
      "Save public gallery templates to create independent copies owned by your account",
    ],
  },
  {
    id: "tracking",
    title: "Status Polling",
    icon: IconBolt,
    description: `GET ${SMTP_API_BASE_URL}/api/email/status/:id`,
    content: [
      "Poll the status endpoint with the queued email ID returned from /send",
      "Statuses transition through pending -> sending -> sent or failed",
      "Includes attempts count, event timestamps, and lastError diagnostics",
    ],
  },
  {
    id: "sse-events",
    title: "Real-Time Events (SSE)",
    icon: IconRadio,
    description: `GET ${SMTP_API_BASE_URL}/api/email/events/:id`,
    content: [
      "Subscribe to Server-Sent Events without polling loops",
      "Pass x-api-key header (or ?apiKey= for browser EventSource)",
      "Stream closes naturally after final sent or failed event",
    ],
  },
  {
    id: "examples",
    title: "Code Examples",
    icon: IconCode,
    description:
      "Production examples across cURL, Node.js, Browser, Python, PHP, and C#.",
    subsections: [
      {
        title: "cURL & SSE",
        content: "Queue email and stream status via curl -N",
      },
      { title: "Node.js", content: "Native fetch streaming SSE client" },
      {
        title: "Python",
        content: "Requests JSON send and stream=True SSE listener",
      },
      { title: "PHP & .NET", content: "Server-side REST integration snippets" },
    ],
  },
  {
    id: "responses",
    title: "API Responses",
    icon: IconAlertCircle,
    description: "Status codes, response bodies, and troubleshooting guidance.",
    content: [
      "201 Created: Email validated and queued with unique id",
      "400 Bad Request: Missing recipient, subject/HTML, or invalid templateId",
      "401 Unauthorized: Missing x-api-key header",
      "403 Forbidden: Invalid, inactive, or misconfigured API key",
    ],
  },
  {
    id: "deliverability",
    title: "Deliverability & Spam Safety",
    icon: IconServer,
    description:
      "Every message is sent from the authenticated mailbox, with a plain-text alternative, aligned Message-ID, and sanitized HTML.",
    content: [
      "The From header always matches the authenticated SMTP account, preventing DMARC misalignment",
      "HTML is sanitized to remove scripts, iframes, forms, and javascript: URLs before delivery",
      "Transactional messages include Auto-Submitted headers; bulk sends opt into List-Unsubscribe",
      "A deliverability score is logged for each send so high-risk content can be reviewed",
      "Use a domain with SPF, DKIM, and DMARC for the best inbox placement",
    ],
  },
  {
    id: "security",
    title: "Security & Rate Limits",
    icon: IconLock,
    description:
      "Redis-backed abuse controls protect both servers without hard-capping legitimate sending volume.",
    content: [
      "Per-IP, per-user-agent, per-bot, and per-API-key sliding-window limits",
      "Adaptive abuse engine scores payloads, replays, recipient bursts, and auth failures",
      "Scanner user-agents are blocked and repeat offenders are banned temporarily",
      "All backend requests, errors, email events, and console actions are written to SystemLog with timestamps",
      `Health endpoint: ${PUBLIC_DEPLOYMENT.healthUrl}`,
    ],
  },
  {
    id: "architecture",
    title: "System Architecture",
    icon: IconServer,
    description:
      "How requests flow through API validation, MongoDB queue, MX verification, and SMTP workers.",
    content: [
      "API layer validates key ownership and persists queue document",
      "Worker claims pending jobs in atomic findOneAndUpdate batches",
      "DNS MX lookup validates recipient domain before SMTP connect",
      "Pooled Nodemailer transport dispatches and emits live SSE events",
    ],
  },
];
