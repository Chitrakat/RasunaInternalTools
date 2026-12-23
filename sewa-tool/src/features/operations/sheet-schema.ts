import type { Assignment, AssignmentStatus, FollowUp, WorkbookViewKey } from "./types";

export type ViewDefinition = {
  key: WorkbookViewKey;
  sheetName: string;
  title: string;
  description: string;
  columns: Array<{ key: string; label: string }>;
  idHeader: "Internal Client ID" | "Internal HCA ID";
  optional?: boolean;
};

export const viewDefinitions: ViewDefinition[] = [
  {
    key: "clients",
    sheetName: "CLIENT PIPELINE",
    title: "Client pipeline",
    description: "Clients currently waiting in the referral and CCU process.",
    idHeader: "Internal Client ID",
    columns: [
      { key: "Internal Client ID", label: "Internal ID" },
      { key: "SN", label: "SN" },
      { key: "Client Name", label: "Client" },
      { key: "Phone / Main Contact", label: "Phone" },
      { key: "City", label: "City" },
      { key: "ZIP", label: "ZIP" },
      { key: "Client Status", label: "Status" },
      { key: "Owner", label: "Owner" },
      { key: "Next Follow-Up", label: "Next follow-up" },
    ],
  },
  {
    key: "applicants",
    sheetName: "HCA APPLICANTS",
    title: "HCA applicants",
    description: "New caregiver applicants awaiting review or paperwork.",
    idHeader: "Internal HCA ID",
    columns: [
      { key: "Internal HCA ID", label: "Internal ID" },
      { key: "HCA Name", label: "Applicant" },
      { key: "Phone", label: "Phone" },
      { key: "ZIP / Area", label: "ZIP / area" },
      { key: "Experience", label: "Experience" },
      { key: "Employment Status", label: "Status" },
      { key: "Status Date", label: "Status date" },
      { key: "Paperwork / ID", label: "Paperwork" },
    ],
  },
  {
    key: "ready",
    sheetName: "READY TO WORK HCA",
    title: "Ready-to-work HCAs",
    description: "Caregivers ready and waiting for a client match.",
    idHeader: "Internal HCA ID",
    columns: [
      { key: "Internal HCA ID", label: "Internal ID" },
      { key: "Employee ID", label: "Employee ID" },
      { key: "HCA Name", label: "HCA" },
      { key: "Phone", label: "Phone" },
      { key: "ZIP / Area", label: "ZIP / area" },
      { key: "Availability", label: "Availability" },
      { key: "Experience", label: "Experience" },
      { key: "Employment Status", label: "Status" },
      { key: "Owner", label: "Owner" },
    ],
  },
  {
    key: "active",
    sheetName: "ACTIVE EMPLOYEES",
    title: "Active HCAs",
    description: "Caregivers currently recorded as active employees.",
    idHeader: "Internal HCA ID",
    columns: [
      { key: "Internal HCA ID", label: "Internal ID" },
      { key: "Employee ID", label: "Employee ID" },
      { key: "HCA Name", label: "HCA" },
      { key: "Availability", label: "Availability" },
      { key: "Employment Status", label: "Status" },
      { key: "TTP", label: "TTP" },
      { key: "Owner", label: "Owner" },
    ],
  },
  {
    key: "serving",
    sheetName: "SERVING CLIENTS",
    title: "Serving clients",
    description: "Clients who completed the pipeline and are receiving service.",
    idHeader: "Internal Client ID",
    optional: true,
    columns: [
      { key: "Internal Client ID", label: "Internal ID" },
      { key: "Client ID", label: "Client ID" },
      { key: "Client Name", label: "Client" },
      { key: "Phone / Main Contact", label: "Phone" },
      { key: "City", label: "City" },
      { key: "ZIP", label: "ZIP" },
      { key: "Client Status", label: "Status" },
      { key: "Owner", label: "Owner" },
      { key: "Next Follow-Up", label: "Next follow-up" },
    ],
  },
  {
    key: "archive",
    sheetName: "Archive",
    title: "Client archive",
    description: "Archived client rows retained for review and reporting.",
    idHeader: "Internal Client ID",
    columns: [
      { key: "Internal Client ID", label: "Internal ID" },
      { key: "SN", label: "SN" },
      { key: "Client Name", label: "Client" },
      { key: "Phone / Main Contact", label: "Phone" },
      { key: "City", label: "City" },
      { key: "ZIP", label: "ZIP" },
      { key: "Client Status", label: "Status" },
      { key: "Owner", label: "Owner" },
      { key: "Pertinent Note", label: "Note" },
    ],
  },
];

export const followUpHeaders = [
  "Follow-Up ID",
  "Parent Follow-Up ID",
  "Thread ID",
  "Date",
  "Type",
  "Subject ID",
  "Subject Type",
  "Subject Name",
  "Name",
  "Action / Note",
  "Action Required",
  "Owner",
  "Due / Follow-Up",
  "Status",
  "Result / Follow-Up Note",
  "Completed Date",
  "Created By",
  "Created At",
  "Updated By",
  "Updated At",
  "Version",
];

export const assignmentHeaders = [
  "Assignment ID",
  "HCA Internal ID",
  "HCA Name",
  "Client Internal ID",
  "Client Name",
  "Assigned Date",
  "Start Date",
  "End Date",
  "Status",
  "Recorded By",
  "Notes",
  "Created At",
  "Updated At",
  "Version",
];

export function cellString(value: unknown) {
  if (value === null || value === undefined) return "";
  return String(value);
}

export function rowRecord(headers: string[], row: unknown[]) {
  return Object.fromEntries(headers.map((header, index) => [header, cellString(row[index])]));
}

export function parseFollowUp(values: Record<string, string>, sourceRow: number): FollowUp | null {
  if (![values.Type, values.Name, values["Subject Name"], values.Owner, values.Status].some(Boolean)) return null;
  const status = values.Status || "Open";
  return {
    id: values["Follow-Up ID"] || `daily-follow-up-${sourceRow}`,
    parentId: values["Parent Follow-Up ID"] || "",
    threadId: values["Thread ID"] || "",
    subjectId: values["Subject ID"] || "",
    subjectType: (values["Subject Type"] || "") as FollowUp["subjectType"],
    date: normalizeSheetDate(values.Date),
    type: values.Type || "General",
    name: values["Subject Name"] || values.Name || "General follow-up",
    note: values["Action / Note"] || "",
    owner: values.Owner || "",
    dueDate: normalizeSheetDate(values["Due / Follow-Up"]),
    status,
    resultNote: values["Result / Follow-Up Note"] || "",
    actionRequired: values["Action Required"] === "No" || status === "Done" || status === "Cancelled" ? "No" : "Yes",
    completedDate: normalizeSheetDate(values["Completed Date"] || (status === "Done" ? values.Date : "")),
    source: "sheet",
    sourceRow,
    updatedAt: values["Updated At"] || "",
    version: values.Version || values["Updated At"] || "",
  };
}

export function parseAssignment(values: Record<string, string>, sourceRow: number): Assignment | null {
  if (!values["Assignment ID"] || !values["HCA Internal ID"] || !values["Client Internal ID"]) return null;
  return {
    id: values["Assignment ID"],
    hcaId: values["HCA Internal ID"],
    hcaName: values["HCA Name"] || "",
    clientId: values["Client Internal ID"],
    clientName: values["Client Name"] || "",
    assignedDate: normalizeSheetDate(values["Assigned Date"]),
    startDate: normalizeSheetDate(values["Start Date"]),
    endDate: normalizeSheetDate(values["End Date"]),
    status: (values.Status || "Active") as AssignmentStatus,
    recordedBy: values["Recorded By"] || "",
    notes: values.Notes || "",
    sourceRow,
    updatedAt: values["Updated At"] || "",
    version: values.Version || values["Updated At"] || "",
  };
}

export function normalizeSheetDate(value: string) {
  if (!value) return "";
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

export function ensureHeaders(
  sheetName: string,
  actual: string[],
  required: string[],
) {
  const missing = required.filter((header) => !actual.includes(header));
  if (missing.length) {
    throw new Error(`Sheet "${sheetName}" is missing required columns: ${missing.join(", ")}.`);
  }
}
