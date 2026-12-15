import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconMail,
  IconMessage,
  IconSend,
  IconShieldCheck,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import PageHeader from "@/components/site/page-header";
import { useAuthStore, selectUser } from "@/stores/useAuthStore";
import { useContactMutation } from "@/hooks/useSupportQueries";

const CATEGORIES = [
  { value: "general", label: "General question" },
  { value: "delivery", label: "Email delivery" },
  { value: "account", label: "Account or access" },
  { value: "billing", label: "Billing" },
  { value: "security", label: "Security report" },
  { value: "bug", label: "Bug report" },
  { value: "urgent", label: "Urgent outage" },
];

const FAQ = [
  {
    question: "Where can I follow up on my request?",
    answer:
      "Every signed-in request appears on your Support page with its ticket number, status, priority, and replies. Administrators also receive an email notification.",
  },
  {
    question: "What counts as an urgent incident?",
    answer:
      "Use urgent or security categories when email delivery is down, credentials may be compromised, or a critical workflow is blocked. These open an incident and notify every administrator immediately.",
  },
  {
    question: "How quickly will I hear back?",
    answer:
      "Critical and urgent requests are triaged first. Normal delivery or account questions are usually answered within one business day. You will receive an acknowledgment email immediately.",
  },
  {
    question: "Should I include email IDs?",
    answer:
      "Yes. Add the email ID or request ID from your dashboard. It lets the team trace the exact queue entry, delivery events, and SMTP response without asking for follow-up details.",
  },
];

export default function Contact() {
  const user = useAuthStore(selectUser);
  const mutation = useContactMutation();
  const [submitted, setSubmitted] = useState(null);
  const requestIdRef = useRef(null);
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    subject: "",
    category: "general",
    message: "",
    urgent: false,
    website: "",
  });

  const update = (key, value) => {
    requestIdRef.current = null;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (mutation.isPending) return;

    // Keep one idempotency key per submission attempt. If the response is lost
    // in transit, sending again returns the original ticket instead of a copy.
    if (!requestIdRef.current) {
      requestIdRef.current = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `contact-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    try {
      const result = await mutation.mutateAsync({
        ...form,
        email: form.email.trim().toLowerCase(),
        urgent: form.urgent || form.category === "urgent" || form.category === "security",
        clientRequestId: requestIdRef.current,
      });
      requestIdRef.current = null;
      setSubmitted(result);
      setForm((current) => ({
        ...current,
        subject: "",
        message: "",
        urgent: false,
        category: "general",
      }));
    } catch {
      // The mutation cache shows a toast and the inline alert renders the error.
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Talk to the team"
        description="Report a delivery problem, ask an account question, or escalate a critical incident. Every request gets a ticket number."
      />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="shadow-xs">
            <CardHeader className="border-b border-border">
              <CardTitle className="text-base">Send a request</CardTitle>
              <p className="text-xs text-muted-foreground">
                Anonymous requests are accepted. Sign in to see the ticket and reply from your
                Support page.
              </p>
            </CardHeader>
            <CardContent className="pt-5">
              {submitted ? (
                <div className="space-y-4">
                  <Alert>
                    <IconCheck className="size-4" />
                    <AlertTitle>Request received</AlertTitle>
                    <AlertDescription>
                      {submitted.ticket?.ticketNumber ? (
                        <>
                          Ticket <strong>{submitted.ticket.ticketNumber}</strong> is open with{" "}
                          <strong>{submitted.ticket.priority}</strong> priority. A confirmation
                          email is on its way.
                        </>
                      ) : (
                        submitted.message || "We will follow up by email."
                      )}
                    </AlertDescription>
                  </Alert>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link to={user ? "/support" : "/login?redirect=/support"}>
                        {user ? "Open my support page" : "Sign in to track tickets"}
                      </Link>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setSubmitted(null)}>
                      Send another request
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="contact-name">Name</Label>
                      <Input
                        id="contact-name"
                        value={form.name}
                        onChange={(event) => update("name", event.target.value)}
                        autoComplete="name"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contact-email">Email</Label>
                      <Input
                        id="contact-email"
                        type="email"
                        value={form.email}
                        onChange={(event) => update("email", event.target.value)}
                        autoComplete="email"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="contact-subject">Subject</Label>
                      <Input
                        id="contact-subject"
                        value={form.subject}
                        onChange={(event) => update("subject", event.target.value)}
                        placeholder="Short summary"
                        maxLength={200}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select
                        value={form.category}
                        onValueChange={(value) => update("category", value)}
                      >
                        <SelectTrigger aria-label="Request category">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map((category) => (
                            <SelectItem key={category.value} value={category.value}>
                              {category.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="contact-message">Details</Label>
                    <Textarea
                      id="contact-message"
                      value={form.message}
                      onChange={(event) => update("message", event.target.value)}
                      placeholder="What happened, which email ID or request is affected, and what you expected…"
                      rows={7}
                      minLength={10}
                      required
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Include the email ID from your dashboard to speed up delivery investigations.
                    </p>
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
                    <Checkbox
                      id="contact-urgent"
                      checked={form.urgent}
                      onCheckedChange={(checked) => update("urgent", checked === true)}
                    />
                    <div className="space-y-0.5">
                      <Label htmlFor="contact-urgent" className="text-xs">
                        This is urgent or security-sensitive
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Opens a critical incident and alerts every administrator. Use only for real
                        outages or suspected compromise.
                      </p>
                    </div>
                  </div>

                  <input
                    type="text"
                    name="website"
                    value={form.website}
                    onChange={(event) => update("website", event.target.value)}
                    className="hidden"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                  />

                  {mutation.isError && (
                    <Alert variant="destructive">
                      <AlertDescription>
                        {mutation.error?.message || "Unable to send your request."}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button type="submit" className="gap-1.5" disabled={mutation.isPending}>
                    <IconSend className="size-3.5" />
                    {mutation.isPending ? "Sending…" : "Send request"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <aside className="space-y-4">
            <Card className="shadow-xs">
              <CardHeader className="border-b border-border">
                <CardTitle className="text-sm">Response targets</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <IconAlertTriangle className="mt-0.5 size-4 text-destructive" />
                  <div>
                    <p className="font-medium">Critical outage</p>
                    <p className="text-muted-foreground">Immediate incident, admin alert email</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <IconClock className="mt-0.5 size-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Delivery or billing</p>
                    <p className="text-muted-foreground">High priority, same business day</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <IconMessage className="mt-0.5 size-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium">General question</p>
                    <p className="text-muted-foreground">One business day</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader className="border-b border-border">
                <CardTitle className="text-sm">Direct channels</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-xs">
                <div className="flex items-center gap-2">
                  <IconMail className="size-4 text-muted-foreground" />
                  <span className="font-mono">smtplitee@gmail.com</span>
                </div>
                <div className="flex items-center gap-2">
                  <IconShieldCheck className="size-4 text-muted-foreground" />
                  <span>Security reports are triaged first</span>
                </div>
                <div className="flex items-center gap-2">
                  <IconMessage className="size-4 text-muted-foreground" />
                  <Link to="/support" className="text-foreground underline underline-offset-4">
                    Existing ticket? Open support
                  </Link>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader className="border-b border-border">
                <CardTitle className="text-sm">Before you write</CardTitle>
              </CardHeader>
              <CardContent className="pt-2">
                <Accordion type="single" collapsible className="w-full">
                  {FAQ.map((item, index) => (
                    <AccordionItem key={item.question} value={`item-${index}`}>
                      <AccordionTrigger className="text-left text-xs">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-[11px] leading-relaxed text-muted-foreground">
                        {item.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </>
  );
}
