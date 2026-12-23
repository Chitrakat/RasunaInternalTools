export type FollowUpType = "Client" | "HCA" | "Assignment" | "General";
export type FollowUpStatus = "Open" | "In Progress" | "Done" | "Cancelled";

export type FollowUp = {
  id: string;
  parentId?: string;
  threadId?: string;
  subjectId: string;
  subjectType: "Client" | "HCA" | "General" | "";
  date: string;
  type: string;
  name: string;
  note: string;
  owner: string;
  dueDate: string;
  status: string;
  resultNote: string;
  actionRequired: "Yes" | "No";
  completedDate: string;
  source: "workbook" | "sheet" | "demo";
  sourceRow?: number;
  edited?: boolean;
  updatedAt?: string;
  version?: string;
};

export type WorkbookRow = {
  id: string;
  sourceRow: number;
  values: Record<string, string>;
};

export type WorkbookViewKey = "clients" | "applicants" | "ready" | "active" | "serving" | "archive";

export type WorkbookView = {
  key: WorkbookViewKey;
  sheetName: string;
  title: string;
  description: string;
  columns: Array<{ key: string; label: string }>;
  rows: WorkbookRow[];
};

export type AssignmentStatus = "Active" | "Ended" | "Cancelled";

export type Assignment = {
  id: string;
  hcaId: string;
  hcaName: string;
  clientId: string;
  clientName: string;
  assignedDate: string;
  startDate: string;
  endDate: string;
  status: AssignmentStatus;
  recordedBy: string;
  notes: string;
  sourceRow?: number;
  updatedAt?: string;
  version?: string;
};

export type SubjectOption = {
  id: string;
  name: string;
  type: "Client" | "HCA";
  stage: string;
  reference: string;
};

export type OperationsData = {
  followUps: FollowUp[];
  views: Record<WorkbookViewKey, WorkbookView>;
  assignments: Assignment[];
  subjects: SubjectOption[];
  owners: string[];
  loadedAt: string;
  sourceFile: string;
  sourceKind: "workbook" | "sheet";
  writable: boolean;
  warnings: string[];
};

