"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const documentLinks = [
    { href: "/", label: "Monthly Phone Monitoring" },
    { href: "/quarterly-conference", label: "Quarterly Conference" },
  ];
  const operationsLinks = [
    { href: "/operations", label: "Dashboard", exact: true },
    { href: "/operations/follow-ups", label: "Follow-Ups" },
    { href: "/operations/records/clients", label: "Client Pipeline" },
    { href: "/operations/records/serving", label: "Serving Clients" },
    { href: "/operations/records/applicants", label: "HCA Applicants" },
    { href: "/operations/records/ready", label: "Ready-to-Work HCAs" },
    { href: "/operations/records/active", label: "Active HCAs" },
    { href: "/operations/records/archive", label: "Client Archive" },
    { href: "/operations/assignments", label: "Assignment History" },
  ];

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Rasuna</p>
          <h1>INTERNAL TOOLS</h1>
        </div>
      </header>

      <div className="workspace-shell">
        <aside className="sidebar" aria-label="Tool navigation">
          <nav className="nav-groups" aria-label="Tools by category">
            <section className="nav-group">
              <p className="nav-label">Documents</p>
              <div className="nav-tabs">
                {documentLinks.map((link) => (
                  <Link
                    className={`nav-item ${isActive(link.href) ? "active" : ""}`}
                    href={link.href}
                    key={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </section>
            <section className="nav-group">
              <p className="nav-label">Operations</p>
              <div className="nav-tabs">
                {operationsLinks.map((link) => (
                  <Link
                    className={`nav-item ${isActive(link.href, link.exact) ? "active" : ""}`}
                    href={link.href}
                    key={link.href}
                    aria-current={isActive(link.href, link.exact) ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </section>
          </nav>
        </aside>

        <main className="main-panel">{children}</main>
      </div>
    </div>
  );
}
