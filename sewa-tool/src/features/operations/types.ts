export type FollowUpType = "Client" | "HCA" | "Assignment" | "General";
export type FollowUpStatus = "Open" | "In Progress" | "Done" | "Cancelled";

export type FollowUp = {
  id: string;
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
  source: "workbook" | "demo";
  sourceRow?: number;
};

export type WorkbookRow = {
  id: string;
  sourceRow: number;
  values: Record<string, string>;
};

export type WorkbookViewKey = "clients" | "applicants" | "ready" | "active" | "archive";

export type WorkbookView = {
  key: WorkbookViewKey;
  sheetName: string;
  title: string;
  description: string;
  columns: Array<{ key: string; label: string }>;
  rows: WorkbookRow[];
};

export type OperationsData = {
  followUps: FollowUp[];
  views: Record<WorkbookViewKey, WorkbookView>;
  owners: string[];
  loadedAt: string;
  sourceFile: string;
};

