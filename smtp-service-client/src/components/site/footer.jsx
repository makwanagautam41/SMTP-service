import React from "react";
import { Link } from "react-router-dom";
import { IconArrowUpRight, IconMail } from "@tabler/icons-react";
import { Separator } from "@/components/ui/separator";

const FOOTER_LINKS = {
  Platform: [
    { name: "Documentation", href: "/docs" },
    { name: "Templates", href: "/email-template" },
    { name: "SMTPLite", href: "/smtplite" },
  ],
  Workspace: [
    { name: "Dashboard", href: "/dashboard" },
    { name: "API Keys", href: "/apikeys" },
    { name: "App Credentials", href: "/app-credentials" },
  ],
  Contact: [
    { name: "Contact support", href: "/contact" },
    { name: "My tickets", href: "/support" },
    { name: "smtplitee@gmail.com", href: "mailto:smtplitee@gmail.com", external: true },
    { name: "Developer Portfolio", href: "https://gautammakwana.vercel.app", external: true },
  ],
};

export default function SiteFooter() {
  return (
    <footer className="bg-background border-t border-border mt-auto">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between gap-10 py-10 md:py-12">
          <div className="shrink-0">
            <Link to="/" className="inline-flex items-center gap-2.5 no-underline">
              <span className="grid place-items-center size-7 rounded-md bg-foreground text-background">
                <IconMail className="size-4" />
              </span>
              <span className="text-base font-semibold tracking-tight text-foreground">
                smtplite
              </span>
            </Link>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-[240px]">
              Transactional email API backed by encrypted SMTP relays and real-time delivery tracking.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-14 gap-y-8">
            {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
              <div key={heading} className="flex flex-col gap-2.5">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
                  {heading}
                </span>
                {links.map((link) =>
                  link.external ? (
                    <a
                      key={link.name}
                      href={link.href}
                      target={link.href.startsWith("http") ? "_blank" : undefined}
                      rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="inline-flex items-center gap-1 text-[13px] text-muted-foreground no-underline hover:text-foreground transition-colors group"
                    >
                      {link.name}
                      <IconArrowUpRight className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </a>
                  ) : (
                    <Link
                      key={link.name}
                      to={link.href}
                      className="inline-flex items-center gap-1 text-[13px] text-muted-foreground no-underline hover:text-foreground transition-colors group"
                    >
                      {link.name}
                      <IconArrowUpRight className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </Link>
                  )
                )}
              </div>
            ))}
          </div>
        </div>

        <Separator />

        <div className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs text-muted-foreground">
          <span>&copy; {new Date().getFullYear()} SMTPLite</span>
          <span>
            Engineered by{" "}
            <a
              href="https://gautammakwana.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:underline"
            >
              Gautam Makwana
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
