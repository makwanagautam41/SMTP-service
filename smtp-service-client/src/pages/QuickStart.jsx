import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Zap, ArrowRight, CheckCircle, Code, Key, Mail,
  Lock, ExternalLink, Copy, Check, FileText,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import PageHeader from "@/components/site/page-header";
import CTABanner from "@/components/site/cta-banner";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

const API_BASE_URL = import.meta.env.VITE_SMTP_SERVER_API_BASE_URL || "http://localhost:5000";

const STEPS = [
  {
    number: "01",
    title: "Set up app credentials",
    description: "Configure your Google SMTP credentials to send emails.",
    icon: Lock,
    action: "Go to App Credentials",
    link: "/app-credentials",
    details: [
      "Enable 2-Step Verification in Google",
      "Generate an App Password",
      "Add credentials securely (AES-256 encrypted)",
    ],
    code: null,
  },
  {
    number: "02",
    title: "Generate your API key",
    description: "Create an API key to authenticate your requests.",
    icon: Key,
    action: "Get API Key",
    link: "/apikeys",
    details: [
      "Navigate to API Keys Management",
      "Click 'Create New API Key'",
      "Copy and store it securely",
    ],
    code: null,
  },
  {
    number: "03",
    title: "Send your first email",
    description: "Make a POST request to send an email.",
    icon: Mail,
    action: "View full docs",
    link: "/docs#overview",
    details: [
      "Include x-api-key header",
      "Provide to, subject, and html fields",
      "Receive email ID in response",
    ],
    code: `curl -X POST ${API_BASE_URL}/api/email/send \\
  -H 'Content-Type: application/json' \\
  -H 'x-api-key: YOUR_API_KEY_HERE' \\
  -d '{
    "to": "recipient@example.com",
    "subject": "Hello World",
    "html": "<h1>My first email!</h1>"
  }'`,
  },
  {
    number: "04",
    title: "Track email status",
    description: "Connect to the event stream endpoint to check email status in real time.",
    icon: Zap,
    action: "Learn more",
    link: "/docs#sse-events",
    details: [
      "Use the email ID from step 3",
      "Connect to the events route to listen for updates",
      "Status: pending → sending → sent/failed",
    ],
    code: `// Connect to the event stream for live updates
const eventSource = new EventSource(
  \`${API_BASE_URL}/api/email/events/\${emailId}\`
);

eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Email Status:', data.status);
  if (data.status === 'sent' || data.status === 'failed') {
    eventSource.close();
  }
};`,
  },
  {
    number: "05",
    title: "Send with templates",
    description: "Use pre-built HTML templates for professional, consistent emails.",
    icon: FileText,
    action: "Template Builder",
    link: "/email-template",
    details: [
      "Create templates in the Template Builder",
      "Pass dynamic variables via API",
      "Consistent branding across all emails",
    ],
    code: `{
  "to": "recipient@example.com",
  "templateId": "b4a906a5-5fb8-43e8-9c5d-84025a0d442d",
  "variables": {
    "name": "Gautam",
    "companyName": "RKU"
  }
}`,
  },
];

export default function QuickStart() {
  const [copiedCode, setCopiedCode] = useState(null);
  const cardsRef = useRef([]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      cardsRef.current.forEach((card, i) => {
        if (!card) return;
        gsap.from(card, {
          scrollTrigger: { trigger: card, start: "top 82%", toggleActions: "play none none reverse" },
          opacity: 0,
          x: i % 2 === 0 ? -40 : 40,
          duration: 0.55,
          ease: "power2.out",
        });
      });
    });
    return () => ctx.revert();
  }, []);

  const copyCode = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="bg-background min-h-screen">
      <PageHeader
        eyebrow="Getting started"
        title="Get started in 5 simple steps."
        description="Send your first email with SMTPLite in under 5 minutes. No complex setup required."
      />

      {/* Steps */}
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <Card
              key={index}
              ref={(el) => (cardsRef.current[index] = el)}
              className="hover:border-foreground/20 hover:shadow-xs transition-all duration-200"
            >
              <CardContent className="pt-6">
                <div className="flex flex-col lg:flex-row gap-8">
                  {/* Left — info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-4 mb-5">
                      <div className="w-12 h-12 rounded-lg bg-muted border border-border flex items-center justify-center flex-shrink-0">
                        <Icon size={20} className="text-foreground" />
                      </div>
                      <div>
                        <p className="font-mono text-xs text-muted-foreground mb-1">{step.number}</p>
                        <h3 className="text-xl font-semibold tracking-tight text-foreground">{step.title}</h3>
                        <p className="text-sm text-muted-foreground mt-1">{step.description}</p>
                      </div>
                    </div>

                    <ul className="space-y-2 ml-16 mb-5">
                      {step.details.map((detail, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <CheckCircle size={14} className="flex-shrink-0 mt-0.5 text-green-500" />
                          {detail}
                        </li>
                      ))}
                    </ul>

                    <div className="ml-16">
                      <Button asChild size="sm">
                        <Link to={step.link}>
                          {step.action} <ExternalLink size={13} />
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {/* Right — code block */}
                  {step.code && (
                    <div className="flex-1 min-w-0">
                      <div className="relative">
                        <button
                          onClick={() => copyCode(step.code, index)}
                          className="absolute top-3 right-3 p-1.5 rounded border border-border bg-background text-muted-foreground hover:text-foreground transition-colors z-10"
                          aria-label="Copy code"
                        >
                          {copiedCode === index ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
                        </button>
                        <pre className="p-4 rounded-lg bg-muted border border-border overflow-x-auto text-xs font-mono text-muted-foreground leading-relaxed">
                          <code>{step.code}</code>
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <CTABanner
        eyebrow="Ready?"
        title="Start sending emails now."
        body="All 5 steps take less than 5 minutes to complete."
        primary={{ label: "Create account", href: "/register" }}
        secondary={{ label: "Read the docs", href: "/docs" }}
      />
    </div>
  );
}
