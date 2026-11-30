import React from "react";
import { ShieldCheck, FileText, Activity, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import PageHeader from "@/components/site/page-header";

const CONTENT = {
  "/privacy": {
    title: "Privacy Policy",
    eyebrow: "Legal",
    description: "Your data, handled carefully. Last updated November 24, 2026.",
    icon: ShieldCheck,
    sections: [
      ["What we collect", "We collect the account details, delivery metadata, and configuration data needed to provide SMTPLite. Email content is used only to process the send request and show delivery history."],
      ["How we use it", "We use this information to authenticate requests, deliver messages, secure the service, troubleshoot failures, and improve reliability. We do not sell personal information."],
      ["Your choices", "You can review or remove credentials and API keys from your profile. Contact support if you need help with an account data request."],
    ],
  },
  "/terms": {
    title: "Terms of Service",
    eyebrow: "Legal",
    description: "Simple rules for dependable sending. Last updated November 24, 2026.",
    icon: FileText,
    sections: [
      ["Use responsibly", "Use SMTPLite only for lawful, permission-based email. You are responsible for your recipients, content, sender identity, and compliance with applicable email laws."],
      ["Keep access private", "Protect API keys and app credentials. Rotate them immediately if exposed. We may rate-limit or suspend abusive traffic to protect the service and its users."],
      ["Service expectations", "We work to keep the service available and delivery reliable, but third-party SMTP providers and recipient networks can affect final delivery."],
    ],
  },
};

export const InformationPage = ({ type = "/privacy" }) => {
  const page = CONTENT[type] || CONTENT["/privacy"];
  const Icon = page.icon;

  return (
    <div className="bg-background min-h-screen">
      <PageHeader
        eyebrow={page.eyebrow}
        title={page.title}
        description={page.description}
      />
      <div className="mx-auto w-full max-w-2xl px-4 sm:px-6 py-16 space-y-4">
        {page.sections.map(([heading, body]) => (
          <Card key={heading} className="hover:border-foreground/20 transition-colors">
            <CardContent className="pt-6">
              <h2 className="text-base font-semibold tracking-tight text-foreground mb-2">{heading}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const SystemStatus = () => (
  <div className="bg-background min-h-screen">
    <PageHeader
      eyebrow="Infrastructure"
      title="System Status"
      description="Current availability for all SMTPLite components."
    />
    <div className="mx-auto w-full max-w-2xl px-4 sm:px-6 py-16 space-y-6">
      {/* Overall */}
      <Card>
        <CardContent className="pt-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 size={20} className="text-green-500" />
          </div>
          <div>
            <p className="font-semibold text-foreground">All systems operational</p>
            <p className="text-sm text-muted-foreground">API, dashboard, and email queue are operating normally.</p>
          </div>
          <Badge variant="outline" className="ml-auto text-green-600 border-green-500/40">
            Operational
          </Badge>
        </CardContent>
      </Card>

      <Separator />

      {/* Per-service breakdown */}
      <div className="grid sm:grid-cols-3 gap-4">
        {["API", "Dashboard", "Email delivery"].map((label) => (
          <Card key={label} className="text-center">
            <CardContent className="pt-6 pb-6">
              <span className="inline-block w-2 h-2 rounded-full bg-green-500 mb-3" />
              <p className="text-sm font-semibold text-foreground">{label}</p>
              <p className="text-xs text-muted-foreground mt-1">Operational</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </div>
);
