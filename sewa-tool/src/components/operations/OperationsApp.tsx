"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { AppShell } from "@/components/layout/AppShell";
import { clearDemoFollowUps, upsertDemoFollowUp, useDemoFollowUps } from "@/features/operations/demo-store";
import { operationsMutation } from "@/features/operations/client-api";
import {
  filterFollowUps,
  formatDate,
  getFollowUpMetrics,
  isActiveFollowUp,
  localDateString,
  mergeFollowUps,
} from "@/features/operations/logic";
import type {
  FollowUp,
  FollowUpStatus,
  OperationsData,
  WorkbookRow,
  WorkbookView,
  WorkbookViewKey,
} from "@/features/operations/types";

type OperationsView = "dashboard" | "follow-ups" | "records";

type FollowUpFilters = {
  owner: string;
  status: FollowUpStatus[];
  type: string;
  mode: string;
  search: string;
  subjectId: string;
};

type InitialFollowUpFilters = Omit<FollowUpFilters, "status"> & { status: string };

type RecordFilters = {
  owner: string;
  status: string;
  quality: string;
  search: string;
};

type Props = {
  data: OperationsData;
  view: OperationsView;
  recordView?: WorkbookViewKey;
  initialFilters?: Partial<InitialFollowUpFilters>;
  initialRecordFilters?: Partial<RecordFilters>;
  openForm?: boolean;
  initialEditId?: string;
};

const statuses: FollowUpStatus[] = ["Open", "In Progress", "Done", "Cancelled"];
const types = ["Client", "HCA", "Assignment", "General"];
const allStaff = "All staff";

export function OperationsApp({
  data,
  view,
  recordView,
  initialFilters,
  initialRecordFilters,
  openForm = false,
  initialEditId,
}: Props) {
  const demoFollowUps = useDemoFollowUps();
  const allFollowUps = useMemo(
    () => data.writable ? data.followUps : mergeFollowUps(data.followUps, demoFollowUps),
    [data.followUps, data.writable, demoFollowUps],
  );

  return (
    <AppShell>
      {view === "dashboard" ? (
        <OperationsDashboard data={data} followUps={allFollowUps} />
      ) : null}
      {view === "follow-ups" ? (
        <FollowUpWorkspace
          data={data}
          followUps={allFollowUps}
          initialFilters={initialFilters}
          openForm={openForm}
          initialEditId={initialEditId}
        />
      ) : null}
      {view === "records" && recordView ? (
        <WorkbookDataView data={data} view={data.views[recordView]} initialFilters={initialRecordFilters} />
      ) : null}
    </AppShell>
  );
}

function MobileActionIcon({ close = false }: { close?: boolean }) {
  return (
    <svg
      className={`add-follow-up-icon${close ? " close" : ""}`}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function OperationsDashboard({ data, followUps }: { data: OperationsData; followUps: FollowUp[] }) {
  const router = useRouter();
  const [owner, setOwner] = useState(allStaff);
  const visibleFollowUps = filterFollowUps(followUps, { owner });
  const metrics = getFollowUpMetrics(visibleFollowUps);
  const activeFollowUps = filterFollowUps(visibleFollowUps, { activeOnly: true }).slice(0, 8);
  const clientStatuses = countValues(data.views.clients.rows, "Client Status");
  const clientCount = data.views.clients.rows.length;
  const servingCount = data.views.serving.rows.length;
  const applicantCount = data.views.applicants.rows.length;
  const readyCount = data.views.ready.rows.length;
  const activeCount = data.views.active.rows.length;
  const ownerLink = owner === allStaff ? "" : `&owner=${encodeURIComponent(owner)}`;

  return (
    <div className="operations-page">
      <header className="ops-page-header">
        <div>
          <h2>Operations dashboard</h2>
          <p>See what needs attention, who owns it, and where the pipeline stands.</p>
        </div>
        <Link
          className="button compact add-follow-up-button"
          href="/operations/follow-ups?new=1"
          aria-label="Add follow-up"
          title="Add follow-up"
        >
          <span className="add-follow-up-label">Add follow-up</span>
          <MobileActionIcon />
        </Link>
      </header>

      <SourceNotice data={data} />

      <div className="ops-toolbar">
        <div className="ops-owner-control">
          <label htmlFor="dashboard-owner">My view</label>
          <select id="dashboard-owner" className="select" value={owner} onChange={(event) => setOwner(event.target.value)}>
            {[allStaff, ...data.owners].map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <p className="ops-toolbar-note">
          Showing <strong>{owner}</strong> · based on the latest workbook snapshot
        </p>
      </div>

      <section className="metric-strip" aria-label="Follow-up summary">
        <MetricLink
          label="Open work"
          value={metrics.active}
          detail="Needs action"
          href={`/operations/follow-ups?mode=active${ownerLink}`}
        />
        <MetricLink
          label="Due today"
          value={metrics.dueToday}
          detail={formatDate(localDateString())}
          href={`/operations/follow-ups?mode=today${ownerLink}`}
          tone="watch"
        />
        <MetricLink
          label="Overdue"
          value={metrics.overdue}
          detail="Past due date"
          href={`/operations/follow-ups?mode=overdue${ownerLink}`}
          tone="danger"
        />
        <MetricLink
          label="Done today"
          value={metrics.completedToday}
          detail={formatDate(localDateString())}
          href={`/operations/follow-ups?mode=done-today${ownerLink}`}
          tone="success"
        />
        <MetricLink
          label="Completed"
          value={metrics.completedThisWeek}
          detail="Last 7 days"
          href={`/operations/follow-ups?mode=completed${ownerLink}`}
          tone="success"
        />
      </section>

      <div className="ops-dashboard-grid">
        <section className="ops-section queue-section">
          <div className="ops-section-heading">
            <div>
              <h3>Active follow-up queue</h3>
              <p>The next items that need action, ordered by due date.</p>
            </div>
            <Link href={`/operations/follow-ups?mode=active${ownerLink}`}>View all {metrics.active}</Link>
          </div>
          <FollowUpTable
            followUps={activeFollowUps}
            compact
            onEdit={(followUp) => {
              router.push(`/operations/follow-ups?edit=${encodeURIComponent(followUp.id)}`);
            }}
          />
        </section>

        <aside className="ops-section pipeline-section">
          <div className="ops-section-heading">
            <div>
              <h3>Pipeline snapshot</h3>
              <p>Current workbook totals.</p>
            </div>
          </div>
          <div className="pipeline-total-list">
            <Link href="/operations/records/clients"><span>Client pipeline</span><strong>{clientCount}</strong></Link>
            <Link href="/operations/records/serving"><span>Serving clients</span><strong>{servingCount}</strong></Link>
            <Link href="/operations/records/applicants"><span>HCA applicants</span><strong>{applicantCount}</strong></Link>
            <Link href="/operations/records/ready"><span>Ready to work</span><strong>{readyCount}</strong></Link>
            <Link href="/operations/records/active"><span>Active HCAs</span><strong>{activeCount}</strong></Link>
          </div>
          <div className="status-breakdown">
            <h4>Client status</h4>
            {clientStatuses.slice(0, 6).map(([status, count]) => (
              <Link key={status} href={`/operations/records/clients?status=${encodeURIComponent(status)}`}>
                <span>{status || "No status"}</span><strong>{count}</strong>
              </Link>
            ))}
          </div>
        </aside>
      </div>

      <section className="ops-section quality-section">
        <div className="ops-section-heading">
          <div>
            <h3>Needs cleanup</h3>
            <p>Small data gaps that can make daily work easy to miss.</p>
          </div>
        </div>
        <div className="quality-grid">
          <QualityItem label="Actions without an owner" value={metrics.missingOwner} href={`/operations/follow-ups?mode=missing-owner${ownerLink}`} />
          <QualityItem label="Actions without a due date" value={metrics.missingDueDate} href={`/operations/follow-ups?mode=missing-due${ownerLink}`} />
          <QualityItem label="Clients without a ZIP" value={countMissing(data.views.clients.rows, "ZIP")} href="/operations/records/clients?quality=missing-zip" />
          <QualityItem label="Applicants without a status" value={countMissing(data.views.applicants.rows, "Employment Status")} href="/operations/records/applicants?quality=missing-status" />
        </div>
      </section>
    </div>
  );
}

function FollowUpWorkspace({
  data,
  followUps,
  initialFilters,
  openForm,
  initialEditId,
}: {
  data: OperationsData;
  followUps: FollowUp[];
  initialFilters?: Partial<InitialFollowUpFilters>;
  openForm: boolean;
  initialEditId?: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(openForm || Boolean(initialEditId));
  const initialEditingFollowUp = initialEditId
    ? followUps.find((followUp) => followUp.id === initialEditId) || null
    : null;
  const [editingFollowUp, setEditingFollowUp] = useState<FollowUp | null>(initialEditingFollowUp);
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState<FollowUpFilters>({
    owner: initialFilters?.owner || allStaff,
    status: initialFilters?.status
      ? initialFilters.status.split(",").filter((status): status is FollowUpStatus =>
        statuses.includes(status as FollowUpStatus))
      : [],
    type: initialFilters?.type || "All types",
    mode: initialFilters?.mode || "all",
    search: initialFilters?.search || "",
    subjectId: initialFilters?.subjectId || "All people",
  });

  const visibleFollowUps = useMemo(() => {
    let result = filterFollowUps(followUps, {
      owner: filters.owner,
      status: filters.status,
      type: filters.type,
      search: filters.search,
      subjectId: filters.subjectId,
      activeOnly: filters.mode === "active",
    });
    const today = localDateString();
    if (filters.mode === "today") result = result.filter((item) => isActiveFollowUp(item) && item.dueDate === today);
    if (filters.mode === "overdue") result = result.filter((item) => isActiveFollowUp(item) && item.dueDate && item.dueDate < today);
    if (filters.mode === "done-today") result = result.filter((item) => item.status === "Done" && (item.completedDate || item.date) === today);
    if (filters.mode === "completed") result = result.filter((item) => item.status === "Done");
    if (filters.mode === "missing-owner") result = result.filter((item) => isActiveFollowUp(item) && !item.owner);
    if (filters.mode === "missing-due") result = result.filter((item) => isActiveFollowUp(item) && !item.dueDate);
    return result;
  }, [filters, followUps]);

  const demoCount = followUps.filter((followUp) => followUp.source === "demo" || followUp.edited).length;
  const selectedPerson = filters.subjectId === "All people"
    ? null
    : data.subjects.find((subject) => subject.id === filters.subjectId);

  useEffect(() => {
    if (!showForm) return;
    const frame = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(".followup-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [showForm]);

  const handleStatusUpdate = async (id: string, status: FollowUpStatus) => {
    const current = followUps.find((followUp) => followUp.id === id);
    if (!current) return;
    const changes = {
      ...current,
      status,
      actionRequired: status === "Done" || status === "Cancelled" ? "No" : "Yes",
      completedDate: status === "Done" ? localDateString() : "",
    } as Partial<FollowUp>;
    try {
      if (data.writable) {
        await operationsMutation({
          action: "update-follow-up",
          id,
          changes,
        });
        router.refresh();
        setNotice(`Follow-up marked ${status.toLowerCase()} in Google Sheets.`);
      } else {
        upsertDemoFollowUp({
          ...current,
          ...changes,
          edited: true,
          updatedAt: new Date().toISOString(),
        });
        setNotice(`Follow-up marked ${status.toLowerCase()}. This change is stored in this browser only.`);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The follow-up could not be saved.");
    }
  };

  return (
    <div className="operations-page">
      <header className="ops-page-header">
        <div>
          <h2>Follow-ups</h2>
          <p>Review daily notes, keep actions moving, and record a clear outcome.</p>
        </div>
        <div className="ops-header-actions">
          <a className="button compact secondary" href="/api/operations/export?view=follow-ups&format=xlsx">Export Excel</a>
          <button
            type="button"
            className="button compact add-follow-up-button"
            aria-label={showForm ? "Close follow-up form" : "Add follow-up"}
            title={showForm ? "Close form" : "Add follow-up"}
            onClick={() => {
            setEditingFollowUp(null);
            setShowForm((shown) => !shown);
            }}
          >
            <span className="add-follow-up-label">{showForm ? "Close form" : "Add follow-up"}</span>
            <MobileActionIcon close={showForm} />
          </button>
        </div>
      </header>

      <SourceNotice data={data} />

      {showForm ? (
        <FollowUpForm
          key={editingFollowUp?.id || "new-follow-up"}
          data={data}
          initialFollowUp={editingFollowUp}
          onSaved={async (followUp) => {
            if (data.writable) {
              if (editingFollowUp) {
                await operationsMutation({
                  action: "update-follow-up",
                  id: editingFollowUp.id,
                  changes: {
                    ...followUp,
                    version: editingFollowUp.version,
                  },
                });
              } else {
                await operationsMutation({
                  action: "create-follow-up",
                  followUp: {
                    subjectId: followUp.subjectId,
                    subjectType: followUp.subjectType,
                    date: followUp.date,
                    type: followUp.type,
                    name: followUp.name,
                    note: followUp.note,
                    owner: followUp.owner,
                    dueDate: followUp.dueDate,
                    status: followUp.status,
                    resultNote: followUp.resultNote,
                    actionRequired: followUp.actionRequired,
                    completedDate: followUp.completedDate,
                    edited: followUp.edited,
                  },
                });
              }

              router.refresh();
              setShowForm(false);
              setEditingFollowUp(null);
              setNotice("Follow-up saved to Google Sheets.");
            } else {
              upsertDemoFollowUp(followUp);
              setShowForm(false);
              setEditingFollowUp(null);
              setNotice(editingFollowUp
                ? "Follow-up updated in this browser. The source workbook was not changed."
                : "Follow-up added to this browser. The source workbook was not changed.");
            }
          }}
        />
      ) : null}

      {notice ? <p className="ops-notice" role="status">{notice}</p> : null}

      <section className="ops-section">
        <div className="ops-section-heading">
          <div>
            <h3>Follow-up queue</h3>
            <p>{visibleFollowUps.length} items match the current view.</p>
          </div>
          <Link href="/operations">Dashboard</Link>
        </div>
        {selectedPerson ? (
          <div className="person-history-notice">
            <span>Showing history for <strong>{selectedPerson.name}</strong> · {selectedPerson.stage}</span>
            <button type="button" className="text-button" onClick={() => setFilters({ ...filters, subjectId: "All people" })}>Show all people</button>
          </div>
        ) : null}

        <div className="ops-filters">
          <label>
            Search
            <input className="input" type="search" value={filters.search} placeholder="Name, note, or result" onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
          </label>
          <label>
            Owner
            <select className="select" value={filters.owner} onChange={(event) => setFilters({ ...filters, owner: event.target.value })}>
              {[allStaff, ...data.owners].map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <fieldset className="status-filter">
            <legend>Status <span>{filters.status.length ? `${filters.status.length} selected` : "All"}</span></legend>
            <div className="status-filter-options">
              <button
                type="button"
                className={`status-chip${filters.status.length === 0 ? " active" : ""}`}
                onClick={() => setFilters({ ...filters, status: [] })}
              >
                All
              </button>
              {statuses.map((status) => {
                const selected = filters.status.includes(status);
                return (
                  <button
                    key={status}
                    type="button"
                    className={`status-chip${selected ? " active" : ""}`}
                    aria-pressed={selected}
                    onClick={() => setFilters({
                      ...filters,
                      status: selected
                        ? filters.status.filter((item) => item !== status)
                        : [...filters.status, status],
                    })}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label>
            Type
            <select className="select" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}>
              {["All types", ...types].map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label>
            View
            <select className="select" value={filters.mode} onChange={(event) => setFilters({ ...filters, mode: event.target.value })}>
              <option value="all">All notes</option>
              <option value="active">Active work</option>
              <option value="today">Due today</option>
              <option value="overdue">Overdue</option>
              <option value="done-today">Done today</option>
              <option value="completed">Completed</option>
              <option value="missing-owner">Missing owner</option>
              <option value="missing-due">Missing due date</option>
            </select>
          </label>
        </div>

        <FollowUpTable
          followUps={visibleFollowUps}
          onStatusUpdate={handleStatusUpdate}
          onEdit={(followUp) => {
            setEditingFollowUp(followUp);
            setShowForm(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </section>

      {!data.writable && demoCount > 0 ? (
        <div className="demo-reset">
          <span>{demoCount} browser-only {demoCount === 1 ? "change is" : "changes are"} stored in this browser.</span>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              clearDemoFollowUps();
              setNotice("Browser-only demo follow-ups cleared.");
            }}
          >
            Clear browser changes
          </button>
        </div>
      ) : null}
    </div>
  );
}

function FollowUpForm({
  data,
  initialFollowUp,
  onSaved,
}: {
  data: OperationsData;
  initialFollowUp: FollowUp | null;
  onSaved: (followUp: FollowUp) => Promise<void>;
}) {
  const [form, setForm] = useState({
    date: initialFollowUp?.date || localDateString(),
    type: initialFollowUp?.type || "Client",
    subjectId: initialFollowUp?.subjectId || "",
    subjectType: initialFollowUp?.subjectType || "Client" as "Client" | "HCA" | "General" | "",
    name: initialFollowUp?.name || "",
    note: initialFollowUp?.note || "",
    actionRequired: initialFollowUp?.actionRequired || "Yes" as "Yes" | "No",
    owner: initialFollowUp?.owner || data.owners[0] || "",
    dueDate: initialFollowUp?.dueDate || "",
    status: (initialFollowUp?.status || "Open") as FollowUpStatus,
    resultNote: initialFollowUp?.resultNote || "",
    completedDate: initialFollowUp?.completedDate || "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const peopleForType = useMemo(
    () => data.subjects.filter((subject) => subject.type === form.type),
    [data.subjects, form.type],
  );

  function setValue<Key extends keyof typeof form>(key: Key, value: (typeof form)[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!form.note.trim()) {
      setError("Add a note so staff can understand this follow-up.");
      return;
    }
    if (form.actionRequired === "Yes" && (!form.owner || !form.dueDate)) {
      setError("Actionable follow-ups need both an owner and a due date.");
      return;
    }
    if (form.status === "Done" && !form.completedDate) {
      setError("Add the completed date before saving a done follow-up.");
      return;
    }

    setSaving(true);
    try {
      await onSaved({
        id: initialFollowUp?.id || `pending-${crypto.randomUUID()}`,
        ...form,
        subjectId: form.subjectId,
        subjectType: form.subjectId
          ? form.type === "Client" ? "Client" : form.type === "HCA" ? "HCA" : ""
          : "",
        actionRequired: form.actionRequired,
        name: form.name.trim(),
        note: form.note.trim(),
        resultNote: form.resultNote.trim(),
        source: data.writable ? (initialFollowUp?.source || "sheet") : "demo",
        sourceRow: initialFollowUp?.sourceRow,
        edited: Boolean(initialFollowUp),
        updatedAt: new Date().toISOString(),
        version: initialFollowUp?.version,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The follow-up could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="ops-section followup-form" onSubmit={submit}>
      <div className="ops-section-heading">
        <div>
          <h3>{initialFollowUp ? "Edit follow-up" : "New follow-up"}</h3>
          <p>{initialFollowUp ? `Editing ${initialFollowUp.id}.` : "One update per row makes history clear and easy to find."}</p>
        </div>
        <span className={`source-badge ${data.writable ? "sheet" : "demo"}`}>{data.writable ? "Google Sheet" : "Demo entry"}</span>
      </div>
      <div className="form-grid">
        <label>
          Date
          <input className="input" type="date" value={form.date} required onChange={(event) => setValue("date", event.target.value)} />
        </label>
        <label>
          Type
          <select className="select" value={form.type} onChange={(event) => {
            setForm((current) => ({
              ...current,
              type: event.target.value,
              subjectId: "",
              subjectType: event.target.value === "Client" || event.target.value === "HCA"
                ? event.target.value as "Client" | "HCA"
                : "",
            }));
          }}>
            {types.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="span-two">
          Client, HCA, or general item
          <input
            className="input"
            list="followup-subjects"
            value={form.name}
            required
            placeholder="Start typing a name"
            onChange={(event) => {
              const name = event.target.value;
              const match = peopleForType.find((subject) => subject.name.localeCompare(name, undefined, { sensitivity: "base" }) === 0);
              setForm((current) => ({
                ...current,
                name,
                subjectId: match?.id || "",
                subjectType: match?.type || "",
              }));
            }}
          />
          <datalist id="followup-subjects">
            {peopleForType.map((subject) => (
              <option key={subject.id} value={subject.name}>{subject.stage}</option>
            ))}
          </datalist>
        </label>
        <label className="span-full">
          Note or update
          <textarea className="textarea" value={form.note} required placeholder="What happened or what did staff learn?" rows={4} onChange={(event) => setValue("note", event.target.value)} />
        </label>
        <label>
          Action required
          <select className="select" value={form.actionRequired} onChange={(event) => setValue("actionRequired", event.target.value as "Yes" | "No")}>
            <option>Yes</option>
            <option>No</option>
          </select>
        </label>
        <label>
          Owner
          <select className="select" value={form.owner} disabled={form.actionRequired === "No"} onChange={(event) => setValue("owner", event.target.value)}>
            <option value="">Select owner</option>
            {data.owners.map((owner) => <option key={owner}>{owner}</option>)}
          </select>
        </label>
        <label>
          Due date
          <input className="input" type="date" value={form.dueDate} disabled={form.actionRequired === "No"} onChange={(event) => setValue("dueDate", event.target.value)} />
        </label>
        <label>
          Status
          <select className="select" value={form.status} onChange={(event) => {
            const status = event.target.value as FollowUpStatus;
            setForm((current) => ({
              ...current,
              status,
              completedDate: status === "Done" ? localDateString() : status === "Cancelled" ? current.completedDate : "",
            }));
          }}>
            {statuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label className="span-full">
          Result or follow-up note
          <textarea className="textarea small" value={form.resultNote} rows={3} placeholder="Optional: what is the next step or final result?" onChange={(event) => setValue("resultNote", event.target.value)} />
        </label>
        <label>
          Completed date
          <input className="input" type="date" value={form.completedDate} onChange={(event) => setValue("completedDate", event.target.value)} />
        </label>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="form-actions">
        <button type="submit" className="button compact" disabled={saving}>
          {saving ? "Saving…" : initialFollowUp ? "Save changes" : data.writable ? "Save follow-up" : "Save demo follow-up"}
        </button>
        <span>{data.writable ? "Confirmed after the Google Sheet write succeeds." : "Saved only in this browser. It does not edit the workbook."}</span>
      </div>
    </form>
  );
}

function FollowUpTable({
  followUps,
  compact = false,
  onStatusUpdate,
  onEdit,
}: {
  followUps: FollowUp[];
  compact?: boolean;
  onStatusUpdate?: (id: string, status: FollowUpStatus) => void;
  onEdit?: (followUp: FollowUp) => void;
}) {
  const today = localDateString();

  if (!followUps.length) {
    return (
      <div className="empty-state">
        <strong>No matching follow-ups</strong>
        <p>Try another owner, status, or search term.</p>
      </div>
    );
  }

  return (
    <div className="table-scroll">
      <table className={`ops-table followup-table ${compact ? "compact" : ""}`}>
        <thead>
          <tr>
            <th>Due</th>
            <th>Name</th>
            <th>Action / note</th>
            <th>Owner</th>
            <th>Status</th>
            {!compact ? <th>Source</th> : null}
            {!compact ? <th><span className="sr-only">Actions</span></th> : null}
          </tr>
        </thead>
        <tbody>
          {followUps.map((followUp) => {
            const overdue = isActiveFollowUp(followUp) && followUp.dueDate && followUp.dueDate < today;
            return (
              <tr key={followUp.id} className={overdue ? "row-overdue" : ""}>
                <td data-label="Due">
                  <div className="date-stack">
                    <strong>{formatDate(followUp.dueDate)}</strong>
                    {overdue ? <span className="due-label">Overdue</span> : null}
                  </div>
                </td>
                <td data-label="Name">
                  {followUp.subjectId ? (
                    <Link className="person-link" href={`/operations/follow-ups?subject=${encodeURIComponent(followUp.subjectId)}`}>{followUp.name || "General"}</Link>
                  ) : <strong>{followUp.name || "General"}</strong>}
                  <span className="cell-secondary">{followUp.type}</span>
                </td>
                <td data-label="Action / note">
                  <p className={compact ? "cell-clamp" : ""}>{followUp.note || followUp.resultNote || "—"}</p>
                  {followUp.resultNote && !compact ? <span className="cell-result">Result: {followUp.resultNote}</span> : null}
                </td>
                <td data-label="Owner">{followUp.owner || <span className="missing-value">No owner</span>}</td>
                <td data-label="Status"><StatusBadge status={followUp.status} /></td>
                {!compact ? (
                  <td data-label="Source">
                    <span className={`source-badge ${followUp.source}`}>
                      {followUp.edited ? "Demo edit" : followUp.source === "demo" ? "Demo" : followUp.source === "sheet" ? "Google Sheet" : "Workbook"}
                    </span>
                  </td>
                ) : null}
                {!compact ? (
                  <td className="row-actions" data-label="Actions">
                    <>
                      <button type="button" className="text-button" onClick={() => onEdit?.(followUp)}>Edit</button>
                      {isActiveFollowUp(followUp) ? (
                        <>
                          <button type="button" className="text-button" onClick={() => onStatusUpdate?.(followUp.id, "Done")}>Complete</button>
                          <button type="button" className="text-button muted" onClick={() => onStatusUpdate?.(followUp.id, "Cancelled")}>Cancel</button>
                        </>
                      ) : null}
                    </>
                  </td>
                ) : (
                  <td className="row-actions" data-label="Actions">
                    <button type="button" className="text-button" onClick={() => onEdit?.(followUp)}>Edit</button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function WorkbookDataView({ data, view, initialFilters }: { data: OperationsData; view: WorkbookView; initialFilters?: Partial<RecordFilters> }) {
  const router = useRouter();
  const [search, setSearch] = useState(initialFilters?.search || "");
  const [status, setStatus] = useState(initialFilters?.status || "All statuses");
  const [owner, setOwner] = useState(initialFilters?.owner || allStaff);
  const [quality, setQuality] = useState(initialFilters?.quality || "");
  const [editingRow, setEditingRow] = useState<WorkbookRow | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const statusesForView = [...new Set(view.rows.map((row) => row.values["Client Status"] || row.values["Employment Status"]).filter(Boolean))].sort();
  const owners = [...new Set(view.rows.map((row) => row.values.Owner).filter(Boolean))].sort();

  const rows = useMemo(() => {
    const searchValue = search.trim().toLocaleLowerCase();
    return view.rows.filter((row) => {
      const rowStatus = row.values["Client Status"] || row.values["Employment Status"] || "";
      const searchable = Object.values(row.values).join(" ").toLocaleLowerCase();
      const statusMatches = status === "No status" ? !rowStatus : rowStatus === status;
      if (status !== "All statuses" && !statusMatches) return false;
      if (owner !== allStaff && row.values.Owner !== owner) return false;
      if (quality === "missing-zip" && row.values.ZIP) return false;
      if (quality === "missing-status" && (row.values["Employment Status"] || row.values["Client Status"])) return false;
      return !searchValue || searchable.includes(searchValue);
    });
  }, [owner, quality, search, status, view.rows]);

  return (
    <div className="operations-page">
      <header className="ops-page-header">
        <div>
          <h2>{view.title}</h2>
          <p>{view.description}</p>
        </div>
        <div className="ops-header-actions">
          {data.writable ? (
            <button type="button" className="button compact" onClick={() => {
              setEditingRow(null);
              setShowForm((shown) => !shown);
            }}>
              {showForm ? "Close form" : view.key === "clients" || view.key === "serving" || view.key === "archive" ? "Add client" : "Add HCA"}
            </button>
          ) : null}
          <Link className="button compact secondary" href="/operations">Dashboard</Link>
        </div>
      </header>

      <div className="ops-toolbar compact-toolbar">
        <span className={`source-badge ${data.writable ? "sheet" : "workbook"}`}>{data.writable ? "Google Sheet" : "Workbook snapshot"}</span>
        <p className="ops-toolbar-note">{data.writable ? "Live records" : "Read-only in this demo"} · {view.rows.length} records</p>
        <a className="button compact secondary" href={`/api/operations/export?view=${view.key}&format=csv`}>Export CSV</a>
      </div>

      {showForm || editingRow ? (
        <RecordEditor
          view={view}
          editingRow={editingRow}
          onSaved={async () => {
            setShowForm(false);
            setEditingRow(null);
            setNotice("Record saved to Google Sheets.");
            router.refresh();
          }}
          onError={setNotice}
        />
      ) : null}
      {notice ? <p className="ops-notice" role="status">{notice}</p> : null}

      <section className="ops-section">
        <div className="ops-section-heading">
          <div>
            <h3>{view.sheetName}</h3>
            <p>{rows.length} records match the current filters.</p>
          </div>
        </div>
        <div className="ops-filters record-filters">
          <label className="wide-filter">
            Search
            <input className="input" type="search" value={search} placeholder="Name, phone, ZIP, city, or note" onChange={(event) => setSearch(event.target.value)} />
          </label>
          {statusesForView.length > 0 ? (
            <label>
              Status
              <select className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option>All statuses</option>
                {statusesForView.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          ) : null}
          {owners.length > 0 ? (
            <label>
              Owner
              <select className="select" value={owner} onChange={(event) => setOwner(event.target.value)}>
                <option>All staff</option>
                {owners.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          ) : null}
          <label>
            Data quality
            <select className="select" value={quality} onChange={(event) => setQuality(event.target.value)}>
              <option value="">All records</option>
              {view.key === "clients" ? <option value="missing-zip">Missing ZIP</option> : null}
              {view.key === "applicants" ? <option value="missing-status">Missing status</option> : null}
            </select>
          </label>
        </div>
        <WorkbookTable
          data={data}
          view={view}
          rows={rows}
          onEdit={(row) => {
            setEditingRow(row);
            setShowForm(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onTransitioned={() => {
            setNotice("Lifecycle stage updated in Google Sheets.");
            router.refresh();
          }}
          onError={setNotice}
        />
      </section>
    </div>
  );
}

function WorkbookTable({
  data,
  view,
  rows,
  onEdit,
  onTransitioned,
  onError,
}: {
  data: OperationsData;
  view: WorkbookView;
  rows: WorkbookRow[];
  onEdit: (row: WorkbookRow) => void;
  onTransitioned: () => void;
  onError: (message: string) => void;
}) {
  if (!rows.length) {
    return <div className="empty-state"><strong>No matching records</strong><p>Try clearing one of the filters.</p></div>;
  }

  return (
    <div className="table-scroll">
      <table className="ops-table records-table">
        <thead>
          <tr>
            {view.columns.map((column) => <th key={column.key}>{column.label}</th>)}
            {data.writable ? <th><span className="sr-only">Actions</span></th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {view.columns.map((column) => {
                const value = row.values[column.key] || "";
                const subjectId = row.values["Internal Client ID"] || row.values["Internal HCA ID"] || "";
                const isName = column.key === "Client Name" || column.key === "HCA Name";
                return (
                <td key={column.key} data-label={column.label}>
                  {isName && subjectId ? (
                    <Link className="person-link" href={`/operations/follow-ups?subject=${encodeURIComponent(subjectId)}`}>{value}</Link>
                  ) : value || <span className="missing-value">—</span>}
                </td>
                );
              })}
              {data.writable ? (
                <td className="row-actions" data-label="Actions">
                  <button type="button" className="text-button" onClick={() => onEdit(row)}>Edit</button>
                  <RecordTransition
                    view={view}
                    row={row}
                    onTransitioned={onTransitioned}
                    onError={onError}
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecordEditor({
  view,
  editingRow,
  onSaved,
  onError,
}: {
  view: WorkbookView;
  editingRow: WorkbookRow | null;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(editingRow?.values || {});
  const [saving, setSaving] = useState(false);
  const idHeader = view.key === "clients" || view.key === "serving" || view.key === "archive"
    ? "Internal Client ID"
    : "Internal HCA ID";
  const nameHeader = idHeader === "Internal Client ID" ? "Client Name" : "HCA Name";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values[nameHeader]?.trim()) {
      onError(`Enter a ${nameHeader === "Client Name" ? "client" : "HCA"} name.`);
      return;
    }
    setSaving(true);
    try {
      if (editingRow) {
        await operationsMutation({
          action: "update-record",
          view: view.key,
          id: editingRow.values[idHeader],
          values,
          expectedVersion: editingRow.values.Version || editingRow.values["Updated At"] || "",
        });
      } else {
        await operationsMutation({
          action: "create-record",
          record: { view: view.key, values },
        });
      }
      await onSaved();
    } catch (error) {
      onError(error instanceof Error ? error.message : "The record could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="ops-section followup-form" onSubmit={submit}>
      <div className="ops-section-heading">
        <div>
          <h3>{editingRow ? `Edit ${view.title}` : `Add to ${view.title}`}</h3>
          <p>{editingRow ? `Stable ID: ${editingRow.values[idHeader]}` : "A permanent internal ID is created on save."}</p>
        </div>
        <span className="source-badge sheet">Google Sheet</span>
      </div>
      <div className="form-grid">
        {view.columns.filter((column) => column.key !== idHeader).map((column) => (
          <label key={column.key} className={column.key === nameHeader ? "span-two" : ""}>
            {column.label}
            <input
              className="input"
              required={column.key === nameHeader}
              value={values[column.key] || ""}
              onChange={(event) => setValues((current) => ({ ...current, [column.key]: event.target.value }))}
            />
          </label>
        ))}
      </div>
      <div className="form-actions">
        <button type="submit" className="button compact" disabled={saving}>{saving ? "Saving…" : "Save record"}</button>
      </div>
    </form>
  );
}

function RecordTransition({
  view,
  row,
  onTransitioned,
  onError,
}: {
  view: WorkbookView;
  row: WorkbookRow;
  onTransitioned: () => void;
  onError: (message: string) => void;
}) {
  const [destination, setDestination] = useState("");
  const [saving, setSaving] = useState(false);
  const destinations: Partial<Record<WorkbookViewKey, WorkbookViewKey[]>> = {
    clients: ["serving", "archive"],
    serving: ["archive"],
    applicants: ["ready"],
    ready: ["active"],
  };
  const options = destinations[view.key] || [];
  if (!options.length) return null;

  const idHeader = view.key === "clients" || view.key === "serving" || view.key === "archive"
    ? "Internal Client ID"
    : "Internal HCA ID";
  async function transition() {
    if (!destination) return;
    setSaving(true);
    try {
      await operationsMutation({
        action: "transition-record",
        transition: {
          id: row.values[idHeader],
          from: view.key,
          to: destination,
          expectedVersion: row.values.Version || row.values["Updated At"] || "",
        },
      });
      onTransitioned();
    } catch (error) {
      onError(error instanceof Error ? error.message : "The record could not be moved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <select className="select compact-select" value={destination} onChange={(event) => setDestination(event.target.value)} aria-label="Move record to stage">
        <option value="">Move to…</option>
        {options.map((option) => <option key={option} value={option}>{option === "serving" ? "Serving clients" : option === "active" ? "Active HCAs" : option === "ready" ? "Ready to work" : "Archive"}</option>)}
      </select>
      <button type="button" className="text-button" disabled={!destination || saving} onClick={transition}>{saving ? "Moving…" : "Move"}</button>
    </>
  );
}

function SourceNotice({ data }: { data: OperationsData }) {
  return (
    <div className="source-notice">
      <span className="source-dot" aria-hidden="true" />
      <p>
        <strong>{data.sourceKind === "sheet" ? "Google Sheets source:" : "Excel-backed demo:"}</strong>{" "}
        loaded {data.followUps.length} follow-ups from {data.sourceFile}.
        {data.writable
          ? " Staff writes are sent to the authoritative Sheet."
          : " New follow-ups stay in this browser and do not modify the workbook."}
        {data.warnings.length ? ` Warning: ${data.warnings.join(" ")}` : ""}
      </p>
      <span className="source-time">{data.sourceKind === "sheet" ? "Live Sheet data" : "Read-only workbook data"}</span>
    </div>
  );
}

function MetricLink({ label, value, detail, href, tone = "default" }: {
  label: string;
  value: number;
  detail: string;
  href: string;
  tone?: "default" | "watch" | "danger" | "success";
}) {
  return (
    <Link className={`metric-item ${tone}`} href={href}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </Link>
  );
}

function QualityItem({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link className="quality-item" href={href}>
      <span>{label}</span>
      <strong>{value}</strong>
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone = status === "Done"
    ? "success"
    : status === "Cancelled"
      ? "muted"
      : status === "In Progress"
        ? "watch"
        : "default";
  return <span className={`status-badge ${tone}`}>{status || "Open"}</span>;
}

function countValues(rows: WorkbookRow[], key: string) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = row.values[key] || "No status";
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()].sort((left, right) => right[1] - left[1]);
}

function countMissing(rows: WorkbookRow[], key: string) {
  return rows.filter((row) => !row.values[key]).length;
}

