"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";

import { AppShell } from "@/components/layout/AppShell";
import { clearDemoFollowUps, upsertDemoFollowUp, useDemoFollowUps } from "@/features/operations/demo-store";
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
  status: string;
  type: string;
  mode: string;
  search: string;
  subjectId: string;
};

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
  initialFilters?: Partial<FollowUpFilters>;
  initialRecordFilters?: Partial<RecordFilters>;
  openForm?: boolean;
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
}: Props) {
  const demoFollowUps = useDemoFollowUps();
  const allFollowUps = useMemo(
    () => mergeFollowUps(data.followUps, demoFollowUps),
    [data.followUps, demoFollowUps],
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
        />
      ) : null}
      {view === "records" && recordView ? (
        <WorkbookDataView view={data.views[recordView]} initialFilters={initialRecordFilters} />
      ) : null}
    </AppShell>
  );
}

function OperationsDashboard({ data, followUps }: { data: OperationsData; followUps: FollowUp[] }) {
  const [owner, setOwner] = useState(allStaff);
  const visibleFollowUps = filterFollowUps(followUps, { owner });
  const metrics = getFollowUpMetrics(visibleFollowUps);
  const activeFollowUps = filterFollowUps(visibleFollowUps, { activeOnly: true }).slice(0, 8);
  const clientStatuses = countValues(data.views.clients.rows, "Client Status");
  const clientCount = data.views.clients.rows.length;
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
        <Link className="button compact" href="/operations/follow-ups?new=1">Add follow-up</Link>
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
          <FollowUpTable followUps={activeFollowUps} compact />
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
}: {
  data: OperationsData;
  followUps: FollowUp[];
  initialFilters?: Partial<FollowUpFilters>;
  openForm: boolean;
}) {
  const [showForm, setShowForm] = useState(openForm);
  const [editingFollowUp, setEditingFollowUp] = useState<FollowUp | null>(null);
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState<FollowUpFilters>({
    owner: initialFilters?.owner || allStaff,
    status: initialFilters?.status || "All statuses",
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
    if (filters.mode === "completed") result = result.filter((item) => item.status === "Done");
    if (filters.mode === "missing-owner") result = result.filter((item) => isActiveFollowUp(item) && !item.owner);
    if (filters.mode === "missing-due") result = result.filter((item) => isActiveFollowUp(item) && !item.dueDate);
    return result;
  }, [filters, followUps]);

  const demoCount = followUps.filter((followUp) => followUp.source === "demo" || followUp.edited).length;

  const handleStatusUpdate = (id: string, status: FollowUpStatus) => {
    const current = followUps.find((followUp) => followUp.id === id);
    if (!current) return;
    upsertDemoFollowUp({
      ...current,
      status,
      actionRequired: status === "Done" || status === "Cancelled" ? "No" : "Yes",
      completedDate: status === "Done" ? localDateString() : "",
      edited: true,
      updatedAt: new Date().toISOString(),
    });
    setNotice(`Follow-up marked ${status.toLowerCase()}. This change is stored in this browser only.`);
  };

  return (
    <div className="operations-page">
      <header className="ops-page-header">
        <div>
          <h2>Follow-ups</h2>
          <p>Review daily notes, keep actions moving, and record a clear outcome.</p>
        </div>
        <button type="button" className="button compact" onClick={() => {
          setEditingFollowUp(null);
          setShowForm((shown) => !shown);
        }}>
          {showForm ? "Close form" : "Add follow-up"}
        </button>
      </header>

      <SourceNotice data={data} />

      {showForm ? (
        <FollowUpForm
          key={editingFollowUp?.id || "new-follow-up"}
          data={data}
          initialFollowUp={editingFollowUp}
          onSaved={(followUp) => {
            upsertDemoFollowUp(followUp);
            setShowForm(false);
            setEditingFollowUp(null);
            setNotice(editingFollowUp
              ? "Follow-up updated in this browser. The source workbook was not changed."
              : "Follow-up added to this browser. The source workbook was not changed.");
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

        <div className="ops-filters">
          <label>
            Search
            <input className="input" type="search" value={filters.search} placeholder="Name, note, or result" onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
          </label>
          <label>
            Person
            <select className="select" value={filters.subjectId} onChange={(event) => setFilters({ ...filters, subjectId: event.target.value })}>
              <option>All people</option>
              {data.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.name} · {subject.stage}</option>
              ))}
            </select>
          </label>
          <label>
            Owner
            <select className="select" value={filters.owner} onChange={(event) => setFilters({ ...filters, owner: event.target.value })}>
              {[allStaff, ...data.owners].map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label>
            Status
            <select className="select" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
              {["All statuses", ...statuses].map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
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

      {demoCount > 0 ? (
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
  onSaved: (followUp: FollowUp) => void;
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
  const peopleForType = useMemo(
    () => data.subjects.filter((subject) => subject.type === form.type),
    [data.subjects, form.type],
  );

  function setValue<Key extends keyof typeof form>(key: Key, value: (typeof form)[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!form.note.trim()) {
      setError("Add a note so staff can understand this follow-up.");
      return;
    }
    if ((form.type === "Client" || form.type === "HCA") && !form.subjectId) {
      setError(`Choose the ${form.type.toLowerCase()} this follow-up belongs to.`);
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

    onSaved({
      id: initialFollowUp?.id || `demo-${crypto.randomUUID()}`,
      ...form,
      subjectId: form.subjectId,
      subjectType: (form.subjectId ? form.type === "Client" ? "Client" : "HCA" : "General") as FollowUp["subjectType"],
      actionRequired: form.actionRequired,
      name: form.name.trim(),
      note: form.note.trim(),
      resultNote: form.resultNote.trim(),
      source: initialFollowUp?.source || "demo",
      sourceRow: initialFollowUp?.sourceRow,
      edited: true,
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <form className="ops-section followup-form" onSubmit={submit}>
      <div className="ops-section-heading">
        <div>
          <h3>{initialFollowUp ? "Edit follow-up" : "New follow-up"}</h3>
          <p>{initialFollowUp ? `Editing ${initialFollowUp.id}.` : "One update per row makes history clear and easy to find."}</p>
        </div>
        <span className="source-badge demo">Demo entry</span>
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
              subjectType: event.target.value === "General" ? "General" : event.target.value === "Assignment" ? "" : event.target.value as "Client" | "HCA",
              name: event.target.value === "Client" || event.target.value === "HCA" ? "" : current.name,
            }));
          }}>
            {types.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="span-two">
          {form.type === "Client" || form.type === "HCA" ? `Select ${form.type}` : "Client, HCA, or general item"}
          {form.type === "Client" || form.type === "HCA" ? (
            <select className="input" value={form.subjectId} required onChange={(event) => {
              const subject = data.subjects.find((candidate) => candidate.id === event.target.value);
              setForm((current) => ({
                ...current,
                subjectId: subject?.id || "",
                subjectType: subject?.type || "",
                name: subject?.name || "",
              }));
            }}>
              <option value="">Choose a person</option>
              {peopleForType.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.name} · {subject.stage}</option>
              ))}
            </select>
          ) : (
            <input className="input" value={form.name} required placeholder="General item or assignment" onChange={(event) => setValue("name", event.target.value)} />
          )}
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
          <select className="select" value={form.status} onChange={(event) => setValue("status", event.target.value as FollowUpStatus)}>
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
        <button type="submit" className="button compact">{initialFollowUp ? "Save changes" : "Save demo follow-up"}</button>
        <span>Saved only in this browser. It does not edit the workbook.</span>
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
      <table className={`ops-table ${compact ? "compact" : ""}`}>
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
                <td>
                  <div className="date-stack">
                    <strong>{formatDate(followUp.dueDate)}</strong>
                    {overdue ? <span className="due-label">Overdue</span> : null}
                  </div>
                </td>
                <td>
                  {followUp.subjectId ? (
                    <Link className="person-link" href={`/operations/follow-ups?subject=${encodeURIComponent(followUp.subjectId)}`}>{followUp.name || "General"}</Link>
                  ) : <strong>{followUp.name || "General"}</strong>}
                  <span className="cell-secondary">{followUp.type}</span>
                </td>
                <td>
                  <p className={compact ? "cell-clamp" : ""}>{followUp.note || followUp.resultNote || "—"}</p>
                  {followUp.resultNote && !compact ? <span className="cell-result">Result: {followUp.resultNote}</span> : null}
                </td>
                <td>{followUp.owner || <span className="missing-value">No owner</span>}</td>
                <td><StatusBadge status={followUp.status} /></td>
                {!compact ? (
                  <td>
                    <span className={`source-badge ${followUp.source}`}>{followUp.edited ? "Demo edit" : followUp.source === "demo" ? "Demo" : "Workbook"}</span>
                  </td>
                ) : null}
                {!compact ? (
                  <td className="row-actions">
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
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function WorkbookDataView({ view, initialFilters }: { view: WorkbookView; initialFilters?: Partial<RecordFilters> }) {
  const [search, setSearch] = useState(initialFilters?.search || "");
  const [status, setStatus] = useState(initialFilters?.status || "All statuses");
  const [owner, setOwner] = useState(initialFilters?.owner || allStaff);
  const [quality, setQuality] = useState(initialFilters?.quality || "");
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
        <Link className="button compact secondary" href="/operations">Dashboard</Link>
      </header>

      <div className="ops-toolbar compact-toolbar">
        <span className="source-badge workbook">Workbook snapshot</span>
        <p className="ops-toolbar-note">Read-only in this demo · {view.rows.length} records</p>
      </div>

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
        <WorkbookTable view={view} rows={rows} />
      </section>
    </div>
  );
}

function WorkbookTable({ view, rows }: { view: WorkbookView; rows: WorkbookRow[] }) {
  if (!rows.length) {
    return <div className="empty-state"><strong>No matching records</strong><p>Try clearing one of the filters.</p></div>;
  }

  return (
    <div className="table-scroll">
      <table className="ops-table records-table">
        <thead>
          <tr>{view.columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {view.columns.map((column) => {
                const value = row.values[column.key] || "";
                const subjectId = row.values["Internal Client ID"] || row.values["Internal HCA ID"] || "";
                const isName = column.key === "Client Name" || column.key === "HCA Name";
                return (
                <td key={column.key}>
                  {isName && subjectId ? (
                    <Link className="person-link" href={`/operations/follow-ups?subject=${encodeURIComponent(subjectId)}`}>{value}</Link>
                  ) : value || <span className="missing-value">—</span>}
                </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SourceNotice({ data }: { data: OperationsData }) {
  return (
    <div className="source-notice">
      <span className="source-dot" aria-hidden="true" />
      <p>
        <strong>Excel-backed demo:</strong> imported {data.followUps.length} follow-ups from {data.sourceFile}.
        New follow-ups stay in this browser and do not modify the workbook.
      </p>
      <span className="source-time">Read-only workbook data</span>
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

