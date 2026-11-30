import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Mail, Zap, Shield, Code, CheckCircle, ArrowRight,
  Key, FileText, Clock, Globe, Users, Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import Section from "@/components/site/section";
import CTABanner from "@/components/site/cta-banner";
import TextType from "@/components/TextType/TextType";
import TerminalEmailTester from "@/components/TerminalEmailTester";

/* ── Animation variants ─────────────────────────────────────────── */
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
};
const stagger = {
  hidden: { opacity: 0 },
  show:   { opacity: 1, transition: { staggerChildren: 0.08 } },
};

/* ── Static data ────────────────────────────────────────────────── */
const FEATURES = [
  { icon: Zap,     title: "Lightning Fast",       description: "Send emails in milliseconds with our optimised infrastructure. No delays, no queues." },
  { icon: Shield,  title: "Secure & Reliable",    description: "Enterprise-grade security with 99.9% uptime guarantee. Your data is always protected." },
  { icon: Code,    title: "Developer Friendly",   description: "Simple REST API with comprehensive docs. Integrate in minutes with any language." },
  { icon: Globe,   title: "Global Delivery",      description: "Worldwide email delivery with smart routing for optimal performance in every region." },
  { icon: Clock,   title: "Real-time Tracking",   description: "Monitor delivery status, open rates, and engagement metrics instantaneously." },
  { icon: Users,   title: "24/7 Priority Support",description: "Our expert team is always available to help you succeed with your email capabilities." },
];

const USE_CASES = [
  { icon: Key,         title: "Password Resets",  description: "Send secure password reset emails instantly with guaranteed delivery." },
  { icon: Mail,        title: "Notifications",    description: "Alert users about important account activities the second they happen." },
  { icon: CheckCircle, title: "Transactions",     description: "Order confirmations, secure booking receipts, and verified records." },
  { icon: FileText,    title: "Invoices",         description: "Automated billing and compliant invoice delivery directly to inboxes." },
];

/* ── Component ──────────────────────────────────────────────────── */
export default function Index() {
  const [stats, setStats] = useState({ emailsSent: 0, activeUsers: 0, uptime: 0 });
  const [showTester, setShowTester] = useState(false);

  /* Animated counters */
  useEffect(() => {
    const targets = { emailsSent: 1250000, activeUsers: 5420, uptime: 99.9 };
    const steps = 60;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const p = step / steps;
      setStats({
        emailsSent:  Math.floor(targets.emailsSent * p),
        activeUsers: Math.floor(targets.activeUsers * p),
        uptime:      parseFloat((targets.uptime * p).toFixed(1)),
      });
      if (step >= steps) { clearInterval(timer); setStats(targets); }
    }, 2000 / steps);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="bg-background min-h-screen overflow-hidden">
      {showTester && (
        <TerminalEmailTester onClose={() => setShowTester(false)} />
      )}

      {/* ── Hero ──────────────────────────────────────────────── */}
      <section className="relative py-20 md:py-32 border-b border-border overflow-hidden">
        {/* Subtle dot-grid texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black, transparent)",
          }}
        />

        <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="max-w-3xl"
          >
            <motion.div variants={fadeUp}>
              <Badge variant="outline" className="mb-6 gap-2 rounded-full font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                API v1 — Now live
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              className="text-5xl md:text-7xl font-semibold tracking-tight text-foreground leading-[0.95] mb-6"
            >
              Email delivery,{" "}
              <span className="text-muted-foreground">
                <TextType
                  text={["simplified.", "reliable.", "instant.", "for devs."]}
                  typingSpeed={60}
                  deletingSpeed={40}
                  loop
                  as="span"
                />
              </span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="text-lg text-muted-foreground leading-relaxed max-w-xl mb-8"
            >
              SMTPLite is a developer-first transactional email API. Send
              password resets, notifications, and invoices with a single HTTP
              call — no mail-server headaches.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/register">
                  Start for free <ArrowRight size={16} />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/docs">Read the docs</Link>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => setShowTester(true)}
              >
                <Terminal size={16} className="mr-2" />
                Try live API
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ── Stats row ─────────────────────────────────────────── */}
      <Section divider>
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-3 gap-8 md:gap-16"
        >
          {[
            { label: "Emails delivered", value: stats.emailsSent.toLocaleString() },
            { label: "Active developers", value: stats.activeUsers.toLocaleString() },
            { label: "Uptime SLA", value: `${stats.uptime}%` },
          ].map(({ label, value }) => (
            <motion.div key={label} variants={fadeUp} className="text-center md:text-left">
              <p className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
                {value}
              </p>
              <p className="mt-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                {label}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </Section>

      {/* ── Features grid ─────────────────────────────────────── */}
      <Section divider>
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="mb-12"
        >
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
            Why SMTPLite
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground max-w-2xl">
            Everything you need to deliver email at scale.
          </h2>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <motion.div key={title} variants={fadeUp}>
              <Card className="h-full hover:border-foreground/20 hover:shadow-xs transition-all duration-200 group">
                <CardHeader className="pb-3">
                  <div className="w-10 h-10 rounded-lg border border-border bg-muted flex items-center justify-center mb-4 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground transition-colors duration-200">
                    <Icon size={18} />
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">
                    {title}
                  </h3>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </Section>

      {/* ── Use cases ─────────────────────────────────────────── */}
      <Section divider className="bg-muted/50">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="mb-12"
        >
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
            Use cases
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground max-w-2xl">
            One platform. Endless possibilities.
          </h2>
          <p className="mt-3 text-base text-muted-foreground leading-relaxed max-w-xl">
            Designed meticulously for developers to orchestrate critical product funnels.
          </p>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {USE_CASES.map(({ icon: Icon, title, description }) => (
            <motion.div key={title} variants={fadeUp}>
              <Card className="h-full hover:border-foreground/20 transition-colors duration-200 group">
                <CardContent className="pt-6">
                  <div className="w-10 h-10 rounded-full border-2 border-dashed border-border flex items-center justify-center mb-4 group-hover:bg-foreground group-hover:text-background group-hover:border-transparent transition-all duration-300">
                    <Icon size={16} />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight text-foreground mb-2">
                    {title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </Section>

      {/* ── CTA ───────────────────────────────────────────────── */}
      <CTABanner
        eyebrow="Get started"
        title="Start sending emails today."
        body="Integrate in minutes. No credit card required. Free tier included."
        primary={{ label: "Create free account", href: "/register" }}
        secondary={{ label: "Read the docs", href: "/docs" }}
      />
    </div>
  );
}
