"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/layout/AppShell";
import { operationsMutation } from "@/features/operations/client-api";
import { localDateString } from "@/features/operations/logic";
import type {
  Assignment,
  AssignmentStatus,
  OperationsData,
} from "@/features/operations/types";

type AssignmentForm = {
  hcaId: string;
  clientId: string;
  assignedDate: string;
  startDate: string;
  endDate: string;
  status: AssignmentStatus;
  notes: string;
};

const statuses: AssignmentStatus[] = ["Active", "Ended", "Cancelled"];
const emptyForm = (): AssignmentForm => ({
  hcaId: "",
  clientId: "",
  assignedDate: localDateString(),
  startDate: localDateString(),
  endDate: "",
  status: "Active",
  notes: "",
});

export function AssignmentHistoryPage({ data }: { data: OperationsData }) {
  const router = useRouter();
  const [rows, setRows] = useState(data.assignments);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<"All" | AssignmentStatus>("All");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const hcas = data.subjects.filter((subject) => subject.type === "HCA");
  const clients = data.subjects.filter((subject) => subject.type === "Client");
  const visible = filter === "All" ? rows : rows.filter((row) => row.status === filter);
  const duplicateLabels = useMemo(() => {
    const hca = hcas.find((item) => item.id === form.hcaId);
    const client = clients.find((item) => item.id === form.clientId);
    return { hca: hca?.name || "", client: client?.name || "" };
  }, [clients, form.clientId, form.hcaId, hcas]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data.writable) return;
    if (!form.hcaId || !form.clientId) {
      setNotice("Select both an HCA and a client.");
      return;
    }
    setSaving(true);
    try {
      const assignment = await operationsMutation<Assignment>({
        action: "create-assignment",
        assignment: {
          ...form,
          hcaName: duplicateLabels.hca,
          clientName: duplicateLabels.client,
          recordedBy: "",
        },
      });
      setRows((current) => [assignment, ...current]);
      setForm(emptyForm());
      setNotice("Assignment saved to the Google Sheet.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The assignment could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function setRowStatus(row: Assignment, status: AssignmentStatus) {
    if (!data.writable) return;
    const endDate = status === "Active" ? "" : row.endDate || localDateString();
    try {
      const updated = await operationsMutation<Assignment>({
        action: "update-assignment",
        id: row.id,
        status,
        endDate,
        expectedVersion: row.version || "",
      });
      setRows((current) => current.map((item) => item.id === row.id ? updated : item));
      setNotice(`Assignment marked ${status.toLowerCase()} in Google Sheets.`);
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The assignment could not be updated.");
    }
  }

  return (
    <AppShell>
      <div className="operations-page">
        <header className="ops-page-header">
          <div>
            <h2>Assignment History</h2>
            <p>Keep one durable record for every HCA-client assignment.</p>
          </div>
          <a className="button compact secondary" href="/api/operations/export?view=assignments&format=xlsx">Export Excel</a>
        </header>

        <div className="source-notice">
          <span className="source-dot" aria-hidden="true" />
          <p>
            <strong>{data.sourceKind === "sheet" ? "Google Sheets source:" : "Workbook demo:"}</strong>{" "}
            assignments are separate from daily follow-up notes.
            {data.warnings.some((warning) => warning.includes("ASSIGNMENT")) ? " The ASSIGNMENT HISTORY tab still needs to be added to the authoritative Sheet." : ""}
          </p>
        </div>

        {notice ? <p className="ops-notice" role="status">{notice}</p> : null}

        {data.writable ? (
          <form className="ops-section followup-form" onSubmit={add}>
            <div className="ops-section-heading">
              <div>
                <h3>New assignment</h3>
                <p>The current active assignment must be ended before either person can be reassigned.</p>
              </div>
            </div>
            <div className="form-grid">
              <label>
                HCA
                <select className="select" required value={form.hcaId} onChange={(event) => setForm((current) => ({ ...current, hcaId: event.target.value }))}>
                  <option value="">Select HCA</option>
                  {hcas.map((subject) => <option key={subject.id} value={subject.id}>{subject.name} · {subject.stage}</option>)}
                </select>
              </label>
              <label>
                Client
                <select className="select" required value={form.clientId} onChange={(event) => setForm((current) => ({ ...current, clientId: event.target.value }))}>
                  <option value="">Select client</option>
                  {clients.map((subject) => <option key={subject.id} value={subject.id}>{subject.name} · {subject.stage}</option>)}
                </select>
              </label>
              <label>Assigned date<input className="input" type="date" value={form.assignedDate} required onChange={(event) => setForm((current) => ({ ...current, assignedDate: event.target.value }))} /></label>
              <label>Start date<input className="input" type="date" value={form.startDate} required onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))} /></label>
              <label>End date<input className="input" type="date" value={form.endDate} onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))} /></label>
              <label>
                Status
                <select className="select" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as AssignmentStatus }))}>
                  {statuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
              <label className="span-full">Notes<input className="input" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            </div>
            <div className="form-actions">
              <button className="button compact" type="submit" disabled={saving}>{saving ? "Saving…" : "Add assignment"}</button>
            </div>
          </form>
        ) : null}

        <section className="ops-section">
          <div className="ops-section-heading">
            <div>
              <h3>History</h3>
              <p>{visible.length} assignments match the filter.</p>
            </div>
            <label>
              <span className="sr-only">Filter assignment status</span>
              <select className="select" value={filter} onChange={(event) => setFilter(event.target.value as "All" | AssignmentStatus)}>
                <option>All</option>
                {statuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>
          {visible.length ? (
            <div className="table-scroll">
              <table className="ops-table records-table">
                <thead>
                  <tr>
                    <th>Assignment ID</th>
                    <th>HCA</th>
                    <th>Client</th>
                    <th>Assigned</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Status</th>
                    <th>Recorded by</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.id}>
                      <td data-label="Assignment ID">{row.id}</td>
                      <td data-label="HCA">{row.hcaName || row.hcaId}</td>
                      <td data-label="Client">{row.clientName || row.clientId}</td>
                      <td data-label="Assigned">{row.assignedDate}</td>
                      <td data-label="Start">{row.startDate}</td>
                      <td data-label="End">{row.endDate || "—"}</td>
                      <td data-label="Status">
                        {data.writable ? (
                          <select className="select compact-select" value={row.status} onChange={(event) => setRowStatus(row, event.target.value as AssignmentStatus)}>
                            {statuses.map((status) => <option key={status}>{status}</option>)}
                          </select>
                        ) : row.status}
                      </td>
                      <td data-label="Recorded by">{row.recordedBy}</td>
                      <td data-label="Notes">{row.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state"><strong>No assignments yet</strong><p>New assignments will appear here without deleting prior history.</p></div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
