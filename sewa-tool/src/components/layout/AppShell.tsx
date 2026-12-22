"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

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
          <p className="nav-label">DOCUMENTS</p>
          <Link className={`nav-item ${pathname === "/" ? "active" : ""}`} href="/">Monthly Phone Monitoring</Link>
          <Link className={`nav-item ${pathname === "/quarterly-conference" ? "active" : ""}`} href="/quarterly-conference">Quarterly Conference</Link>
          <p className="nav-label muted">OPERATIONS</p>
          <Link className={`nav-item ${pathname === "/operations" ? "active" : ""}`} href="/operations">Dashboard</Link>
          <Link className={`nav-item ${pathname === "/operations/follow-ups" ? "active" : ""}`} href="/operations/follow-ups">Follow-Ups</Link>
          <Link className={`nav-item ${pathname === "/operations/records/clients" ? "active" : ""}`} href="/operations/records/clients">Client Pipeline</Link>
          <Link className={`nav-item ${pathname === "/operations/records/applicants" ? "active" : ""}`} href="/operations/records/applicants">HCA Applicants</Link>
          <Link className={`nav-item ${pathname === "/operations/records/ready" ? "active" : ""}`} href="/operations/records/ready">Ready-to-Work HCAs</Link>
          <Link className={`nav-item ${pathname === "/operations/records/active" ? "active" : ""}`} href="/operations/records/active">Active HCAs</Link>
          <Link className={`nav-item ${pathname === "/operations/records/archive" ? "active" : ""}`} href="/operations/records/archive">Client Archive</Link>
          <Link className={`nav-item ${pathname === "/assignment-history" ? "active" : ""}`} href="/assignment-history">Assignment History (Prototype)</Link>
        </aside>

        <main className="main-panel">{children}</main>
      </div>
    </div>
  );
}
