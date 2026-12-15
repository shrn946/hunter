"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/clients", label: "Clients" },
  { href: "/leads", label: "Leads" },
  { href: "/proposals", label: "Proposals" },
  { href: "/emails", label: "Emails" },
  { href: "/activity", label: "Activity" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="bg-ink">
      <div className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl justify-between gap-4 px-5 py-3 text-xs text-slate2">
          <a href="mailto:contact@nyxens.com" className="hover:text-white">contact@nyxens.com</a>
          <a href="https://nyxens.com/" className="hover:text-white">nyxens.com</a>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-4">
        <Link href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Nyxens" width={196} height={60} />
        </Link>
        <nav aria-label="Main" className="order-last flex w-full gap-7 overflow-x-auto lg:order-none lg:w-auto">
          {NAV.map(({ href, label }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`border-b-2 py-1 font-display text-base font-bold uppercase tracking-[0.1em] ${active ? "border-accent text-accent" : "border-transparent text-white hover:text-accent"}`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <Link href="/leads/create" className="btn">Create lead</Link>
      </div>
    </header>
  );
}
