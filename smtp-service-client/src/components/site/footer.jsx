import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Separator } from "@/components/ui/separator";

const FOOTER_LINKS = {
  Explore: [
    { name: "Documentation", href: "/docs" },
    { name: "Quick start", href: "/quick-start" },
    { name: "Templates", href: "/email-template" },
  ],
  Company: [
    { name: "Privacy", href: "/privacy" },
    { name: "Terms", href: "/terms" },
    { name: "System status", href: "/status" },
  ],
  "Say hello": [
    { name: "smtplitee@gmail.com", href: "mailto:smtplitee@gmail.com", external: true },
  ],
};

export default function SiteFooter() {
  return (
    <footer className="bg-background border-t border-border mt-auto">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Top */}
        <div className="flex flex-col sm:flex-row justify-between gap-10 py-14">
          {/* Brand blurb */}
          <div className="flex-shrink-0">
            <Link to="/" className="inline-flex items-center gap-2.5 no-underline group">
              <span className="grid place-items-center w-8 h-8 rounded-[9px_9px_9px_3px] bg-foreground text-background text-[15px] font-black tracking-tighter select-none">
                S<span className="font-light">.</span>
              </span>
              <span className="text-[17px] font-bold tracking-tight text-foreground">
                smtp<span className="text-muted-foreground font-normal">lite</span>
              </span>
            </Link>
            <p className="mt-4 text-sm text-muted-foreground leading-relaxed max-w-[200px]">
              Send what matters.<br />We'll handle the rest.
            </p>
          </div>

          {/* Link columns */}
          <div className="flex flex-wrap gap-x-16 gap-y-8">
            {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
              <div key={heading} className="flex flex-col gap-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
                  {heading}
                </span>
                {links.map((link) =>
                  link.external ? (
                    <a
                      key={link.name}
                      href={link.href}
                      className="inline-flex items-center gap-1 text-[13px] text-muted-foreground no-underline hover:text-foreground transition-colors group"
                    >
                      {link.name}
                      <ArrowUpRight
                        size={12}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                    </a>
                  ) : (
                    <Link
                      key={link.name}
                      to={link.href}
                      className="inline-flex items-center gap-1 text-[13px] text-muted-foreground no-underline hover:text-foreground transition-colors group"
                    >
                      {link.name}
                      <ArrowUpRight
                        size={12}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                    </Link>
                  )
                )}
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Bottom bar */}
        <div className="flex flex-wrap items-center gap-4 py-4 text-[11px] text-muted-foreground">
          <span>© {new Date().getFullYear()} SMTPLite</span>
          <span className="sm:mx-auto">
            Built for the messages that move things forward{" "}
            <span className="text-foreground">✳</span>
          </span>
          <Link to="/status" className="text-muted-foreground no-underline hover:text-foreground transition-colors">
            All systems operational
          </Link>
        </div>
      </div>
    </footer>
  );
}
