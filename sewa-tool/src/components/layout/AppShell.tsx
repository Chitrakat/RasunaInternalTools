"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <p className="eyebrow">Rasuna</p>
          <h1>INTERNAL TOOLS</h1>
        </div>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-tool-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            {mobileMenuOpen ? (
              <path d="m6 6 12 12M18 6 6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
        <nav
          id="mobile-tool-navigation"
          className={`mobile-nav-panel${mobileMenuOpen ? " open" : ""}`}
          aria-label="Mobile tools by category"
        >
          <section className="mobile-nav-group">
            <p className="nav-label">Documents</p>
            {documentLinks.map((link) => (
              <Link
                className={`nav-item ${isActive(link.href) ? "active" : ""}`}
                href={link.href}
                key={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </section>
          <section className="mobile-nav-group">
            <p className="nav-label">Operations</p>
            {operationsLinks.map((link) => (
              <Link
                className={`nav-item ${isActive(link.href, link.exact) ? "active" : ""}`}
                href={link.href}
                key={link.href}
                aria-current={isActive(link.href, link.exact) ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </section>
        </nav>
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
