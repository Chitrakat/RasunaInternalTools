import "server-only";

import { randomUUID } from "node:crypto";
import { google } from "googleapis";

import { getGoogleCredentials, getSpreadsheetId } from "./config";
import {
  assignmentHeaders,
  ensureHeaders,
  followUpHeaders,
  parseAssignment,
  parseFollowUp,
  rowRecord,
  viewDefinitions,
  type ViewDefinition,
} from "./sheet-schema";
import type {
  Assignment,
  AssignmentStatus,
  FollowUp,
  OperationsData,
  SubjectOption,
  WorkbookRow,
  WorkbookView,
  WorkbookViewKey,
} from "./types";

type RawTable = {
  name: string;
  headers: string[];
  rows: Array<{ sourceRow: number; values: string[] }>;
};

export type RecordInput = {
  view: WorkbookViewKey;
  values: Record<string, string>;
};

export type TransitionInput = {
  id: string;
  from: WorkbookViewKey;
  to: WorkbookViewKey;
  expectedVersion: string;
};

export type AssignmentInput = Omit<Assignment, "id" | "sourceRow" | "updatedAt" | "version">;

export async function getSheetsOperationsData(): Promise<OperationsData> {
  const warnings: string[] = [];
  const tables = new Map<string, RawTable | null>();
  for (const definition of viewDefinitions) {
    const table = await getTable(definition.sheetName, definition.optional);
    tables.set(definition.sheetName, table);
    if (table) {
      validateViewTable(definition, table);
      assertNonBlankIds(definition.sheetName, table, definition.idHeader);
    } else {
      warnings.push(`Optional tab "${definition.sheetName}" has not been created.`);
    }
  }

  const followUpTable = await getTable("DAILY FOLLOW-UP");
  if (!followUpTable) throw new Error('Required tab "DAILY FOLLOW-UP" is missing.');
  ensureHeaders("DAILY FOLLOW-UP", followUpTable.headers, [
    "Follow-Up ID",
    "Date",
    "Type",
    "Action / Note",
    "Action Required",
    "Owner",
    "Due / Follow-Up",
    "Status",
  ]);
  assertNonBlankIds("DAILY FOLLOW-UP", followUpTable, "Follow-Up ID");

  const assignmentTable = await getTable("ASSIGNMENT HISTORY", true);
  if (!assignmentTable) {
    warnings.push('Optional tab "ASSIGNMENT HISTORY" has not been created.');
  } else {
    ensureHeaders("ASSIGNMENT HISTORY", assignmentTable.headers, assignmentHeaders);
  }

  const followUps = followUpTable.rows
    .map(({ sourceRow, values }) => parseFollowUp(rowRecord(followUpTable.headers, values), sourceRow))
    .filter((item): item is FollowUp => Boolean(item));
  assertUniqueIds("follow-ups", followUps);
  assertCompleteIds("follow-ups", followUps);

  const views = Object.fromEntries(viewDefinitions.map((definition) => [
    definition.key,
    toWorkbookView(definition, tables.get(definition.sheetName) || null),
  ])) as Record<WorkbookViewKey, WorkbookView>;

  const assignments = assignmentTable?.rows
    .map(({ sourceRow, values }) => parseAssignment(rowRecord(assignmentTable.headers, values), sourceRow))
    .filter((item): item is Assignment => Boolean(item)) || [];
  assertUniqueIds("assignments", assignments);

  const subjects = Object.values(views)
    .flatMap((view) => view.rows.flatMap((row): SubjectOption[] => {
      const id = row.values["Internal Client ID"] || row.values["Internal HCA ID"];
      const name = row.values["Client Name"] || row.values["HCA Name"];
      if (!id || !name) return [];
      return [{
        id,
        name,
        type: row.values["Internal Client ID"] ? "Client" : "HCA",
        stage: view.title,
        reference: row.values["Client ID"] || row.values["Employee ID"] || row.values.SN || "",
      }];
    }))
    .filter((subject, index, all) => all.findIndex((candidate) => candidate.id === subject.id) === index)
    .sort((left, right) => left.name.localeCompare(right.name));

  const owners = [...new Set([
    ...followUps.map((item) => item.owner),
    ...Object.values(views).flatMap((view) => view.rows.map((row) => row.values.Owner || "")),
  ])].filter(Boolean).sort();

  return {
    followUps,
    views,
    assignments,
    subjects,
    owners,
    loadedAt: new Date().toISOString(),
    sourceFile: "Google Sheets",
    sourceKind: "sheet",
    writable: true,
    warnings,
  };
}

export async function appendFollowUp(input: Omit<FollowUp, "id" | "source" | "sourceRow" | "updatedAt" | "version">, actor: string) {
  const table = await requireTable("DAILY FOLLOW-UP");
  ensureHeaders("DAILY FOLLOW-UP", table.headers, followUpHeaders);
  const id = `FU-${randomUUID().toUpperCase()}`;
  const now = new Date().toISOString();
  const followUp: FollowUp = {
    ...input,
    id,
    source: "sheet",
    updatedAt: now,
    version: randomUUID(),
  };
  followUp.threadId = followUp.threadId || (followUp.parentId ? followUp.threadId : id);
  if (followUp.status === "Done" && !followUp.completedDate) {
    followUp.completedDate = localIsoDate();
  }
  validateFollowUp(followUp);
  await appendRow("DAILY FOLLOW-UP", table.headers, followUpValues(followUp, actor, now));
  return followUp;
}

export async function updateFollowUp(
  id: string,
  input: Partial<FollowUp>,
  actor: string,
) {
  const table = await requireTable("DAILY FOLLOW-UP");
  ensureHeaders("DAILY FOLLOW-UP", table.headers, followUpHeaders);
  const match = findUniqueRow(table, "Follow-Up ID", id);
  const current = parseFollowUp(rowRecord(table.headers, match.values), match.sourceRow);
  if (!current) throw new Error(`Follow-up "${id}" is not valid.`);
  assertExpectedVersion(current, input.version || "");

  const now = new Date().toISOString();
  const next: FollowUp = {
    ...current,
    ...input,
    id,
    source: "sheet",
    sourceRow: match.sourceRow,
    updatedAt: now,
    version: randomUUID(),
  };
  if (next.status === "Done" && !next.completedDate) {
    next.completedDate = localIsoDate();
  }
  validateFollowUp(next);
  const nextValues = rowRecord(table.headers, match.values);
  const createdBy = nextValues["Created By"];
  const createdAt = nextValues["Created At"];
  Object.assign(nextValues, followUpValues(next, actor, now), {
    "Created By": createdBy || actor,
    "Created At": createdAt || now,
  });
  await updateRow("DAILY FOLLOW-UP", table.headers, match.sourceRow, nextValues);
  return next;
}

export async function updateFollowUpThreadStatus(
  id: string,
  status: FollowUp["status"],
  resultNote: string,
  requestedCompletedDate: string,
  actor: string,
) {
  const table = await requireTable("DAILY FOLLOW-UP");
  ensureHeaders("DAILY FOLLOW-UP", table.headers, followUpHeaders);
  const target = findUniqueRow(table, "Follow-Up ID", id);
  const targetValues = rowRecord(table.headers, target.values);
  const threadId = targetValues["Thread ID"] || targetValues["Follow-Up ID"];
  const idIndex = table.headers.indexOf("Follow-Up ID");
  const threadIndex = table.headers.indexOf("Thread ID");
  const matches = table.rows.filter(({ values }) =>
    values[idIndex] === threadId || values[threadIndex] === threadId,
  );
  if (!matches.length) throw new Error(`Follow-up thread "${threadId}" was not found.`);

  const now = new Date().toISOString();
  const completedDate = status === "Done" ? requestedCompletedDate : "";
  const updates = matches.map((match) => {
    const current = rowRecord(table.headers, match.values);
    const next: FollowUp | null = parseFollowUp(current, match.sourceRow);
    if (!next) throw new Error(`Follow-up "${current["Follow-Up ID"]}" is not valid.`);
    const updated: FollowUp = {
      ...next,
      status,
      actionRequired: status === "Done" || status === "Cancelled" ? "No" : "Yes",
      completedDate,
      resultNote: current["Follow-Up ID"] === id ? resultNote : next.resultNote,
      updatedAt: now,
      version: randomUUID(),
    };
    return rowUpdate(
      "DAILY FOLLOW-UP",
      table.headers,
      match.sourceRow,
      { ...current, ...followUpValues(updated, actor, now) },
    );
  });
  await batchUpdateRows(updates);
  return { id, threadId, status, completedDate };
}

export async function appendRecord(input: RecordInput, actor: string) {
  const definition = definitionFor(input.view);
  const table = await requireTable(definition.sheetName);
  validateWritableViewTable(definition, table);
  const idHeader = definition.idHeader;
  const nameHeader = definition.idHeader === "Internal Client ID" ? "Client Name" : "HCA Name";
  if (!input.values[nameHeader]?.trim()) throw new Error(`${nameHeader} is required.`);
  const generatedId = input.values[idHeader] || createRecordId(idHeader);
  const duplicate = findRow(table, idHeader, generatedId);
  if (duplicate) throw new Error(`${idHeader} "${generatedId}" already exists in ${definition.sheetName}.`);

  const now = new Date().toISOString();
  const values = {
    ...input.values,
    [idHeader]: generatedId,
    Version: randomUUID(),
    "Created By": actor,
    "Created At": now,
    "Updated By": actor,
    "Updated At": now,
  };
  await appendRow(definition.sheetName, table.headers, values);
  return { id: generatedId, view: definition.key, values };
}

export async function updateRecord(
  view: WorkbookViewKey,
  id: string,
  input: Record<string, string>,
  expectedVersion: string,
  actor: string,
) {
  const definition = definitionFor(view);
  const table = await requireTable(definition.sheetName);
  validateWritableViewTable(definition, table);
  const match = findUniqueRow(table, definition.idHeader, id);
  const current = rowRecord(table.headers, match.values);
  assertExpectedVersion({ version: current.Version || current["Updated At"] }, expectedVersion);
  const now = new Date().toISOString();
  const next = {
    ...current,
    ...input,
    [definition.idHeader]: id,
    Version: randomUUID(),
    "Updated By": actor,
    "Updated At": now,
  };
  await updateRow(definition.sheetName, table.headers, match.sourceRow, next);
  return { id, view, values: next };
}

export async function transitionRecord(input: TransitionInput, actor: string) {
  if (input.from === input.to) throw new Error("Choose a different destination stage.");
  const source = definitionFor(input.from);
  const target = definitionFor(input.to);
  if (source.idHeader !== target.idHeader) {
    throw new Error("Client and HCA records cannot be moved into each other's workflow.");
  }

  const [sourceTable, targetTable] = await Promise.all([
    requireTable(source.sheetName),
    requireTable(target.sheetName),
  ]);
  validateWritableViewTable(source, sourceTable);
  validateWritableViewTable(target, targetTable);
  const sourceMatch = findUniqueRow(sourceTable, source.idHeader, input.id);
  const sourceValues = rowRecord(sourceTable.headers, sourceMatch.values);
  assertExpectedVersion({ version: sourceValues.Version || sourceValues["Updated At"] }, input.expectedVersion);
  if (findRow(targetTable, target.idHeader, input.id)) {
    throw new Error(`Record "${input.id}" already exists in ${target.sheetName}.`);
  }

  const now = new Date().toISOString();
  const version = randomUUID();
  const targetValues = { ...sourceValues };
  targetValues.Version = version;
  targetValues["Created By"] = sourceValues["Created By"] || actor;
  targetValues["Created At"] = sourceValues["Created At"] || now;
  targetValues["Updated By"] = actor;
  targetValues["Updated At"] = now;
  targetValues["Lifecycle Stage"] = target.sheetName;

  const movedSource = {
    ...sourceValues,
    "Lifecycle Stage": target.sheetName,
    "Record Status": "Moved",
    Version: version,
    "Updated By": actor,
    "Updated At": now,
  };

  await batchUpdateRows([
    rowUpdate(source.sheetName, sourceTable.headers, sourceMatch.sourceRow, movedSource),
    {
      range: `${quoteSheet(target.sheetName)}!A${targetTable.rows.length + 2}`,
      values: [orderedValues(targetTable.headers, targetValues)],
    },
  ]);

  return { id: input.id, from: input.from, to: input.to, version };
}

export async function createAssignment(input: AssignmentInput, actor: string) {
  const table = await requireTable("ASSIGNMENT HISTORY");
  ensureHeaders("ASSIGNMENT HISTORY", table.headers, assignmentHeaders);
  validateAssignment(input);
  const existing = table.rows
    .map(({ sourceRow, values }) => ({ sourceRow, values: rowRecord(table.headers, values) }))
    .filter(({ values }) =>
      values.Status === "Active"
      && (values["HCA Internal ID"] === input.hcaId || values["Client Internal ID"] === input.clientId));
  if (existing.length) {
    const names = existing.map(({ values }) => values["Assignment ID"]).join(", ");
    throw new Error(`End the current active assignment before creating another one (${names}).`);
  }

  const now = new Date().toISOString();
  const assignment: Assignment = {
    ...input,
    id: `ASG-${randomUUID().toUpperCase()}`,
    recordedBy: actor,
    updatedAt: now,
    version: randomUUID(),
  };
  await appendRow("ASSIGNMENT HISTORY", table.headers, assignmentValues(assignment));
  return assignment;
}

export async function updateAssignment(
  id: string,
  status: AssignmentStatus,
  endDate: string,
  expectedVersion: string,
  actor: string,
) {
  const table = await requireTable("ASSIGNMENT HISTORY");
  ensureHeaders("ASSIGNMENT HISTORY", table.headers, assignmentHeaders);
  const match = findUniqueRow(table, "Assignment ID", id);
  const current = parseAssignment(rowRecord(table.headers, match.values), match.sourceRow);
  if (!current) throw new Error(`Assignment "${id}" is not valid.`);
  assertExpectedVersion(current, expectedVersion);
  const now = new Date().toISOString();
  const next: Assignment = {
    ...current,
    status,
    endDate: endDate || current.endDate,
    recordedBy: actor,
    updatedAt: now,
    version: randomUUID(),
  };
  validateAssignment(next);
  const previous = rowRecord(table.headers, match.values);
  await updateRow(
    "ASSIGNMENT HISTORY",
    table.headers,
    match.sourceRow,
    {
      ...previous,
      ...assignmentValues(next),
      "Created At": previous["Created At"] || now,
    },
  );
  return next;
}

async function getTable(name: string, optional = false): Promise<RawTable | null> {
  try {
    const response = await sheets().spreadsheets.values.get({
      spreadsheetId: getSpreadsheetId(),
      range: `${quoteSheet(name)}!A:ZZ`,
      valueRenderOption: "FORMATTED_VALUE",
      dateTimeRenderOption: "FORMATTED_STRING",
    });
    const allRows = response.data.values || [];
    const headers = (allRows[0] || []).map(String);
    return {
      name,
      headers,
      rows: allRows.slice(1)
        .map((values, index) => ({ sourceRow: index + 2, values: values.map(String) }))
        .filter(({ values }) => values.some(Boolean)),
    };
  } catch (error) {
    if (optional && isMissingSheetError(error)) return null;
    throw wrapGoogleError(`read "${name}"`, error);
  }
}

async function requireTable(name: string) {
  const table = await getTable(name);
  if (!table) throw new Error(`Required tab "${name}" is missing.`);
  return table;
}

function validateViewTable(definition: ViewDefinition, table: RawTable) {
  ensureHeaders(
    definition.sheetName,
    table.headers,
    [definition.idHeader, definition.idHeader === "Internal Client ID" ? "Client Name" : "HCA Name"],
  );
  assertNoDuplicateValues(definition.sheetName, table, definition.idHeader);
}

function validateWritableViewTable(definition: ViewDefinition, table: RawTable) {
  validateViewTable(definition, table);
  ensureHeaders(definition.sheetName, table.headers, [
    "Lifecycle Stage",
    "Record Status",
    "Created By",
    "Created At",
    "Updated By",
    "Updated At",
    "Version",
  ]);
}

function toWorkbookView(definition: ViewDefinition, table: RawTable | null): WorkbookView {
  if (!table) return { key: definition.key, sheetName: definition.sheetName, title: definition.title, description: definition.description, columns: definition.columns, rows: [] };
  const nameHeader = definition.idHeader === "Internal Client ID" ? "Client Name" : "HCA Name";
  const rows: WorkbookRow[] = table.rows.flatMap(({ sourceRow, values }) => {
    const record = rowRecord(table.headers, values);
    if (!record[nameHeader]) return [];
    if (record["Lifecycle Stage"] && record["Lifecycle Stage"] !== definition.sheetName) return [];
    if (record["Record Status"] === "Moved") return [];
    return [{
      id: record[definition.idHeader] || `${definition.key}-${sourceRow}`,
      sourceRow,
      values: record,
    }];
  });
  return {
    key: definition.key,
    sheetName: definition.sheetName,
    title: definition.title,
    description: definition.description,
    columns: definition.columns,
    rows,
  };
}

function followUpValues(followUp: FollowUp, actor: string, now: string) {
  return {
    "Follow-Up ID": followUp.id,
    "Parent Follow-Up ID": followUp.parentId || "",
    "Thread ID": followUp.threadId || followUp.id,
    Date: followUp.date,
    Type: followUp.type,
    "Subject ID": followUp.subjectId,
    "Subject Type": followUp.subjectType,
    "Subject Name": followUp.subjectId ? followUp.name : "",
    Name: followUp.subjectId ? "" : followUp.name,
    "Action / Note": followUp.note,
    "Action Required": followUp.actionRequired,
    Owner: followUp.actionRequired === "Yes" ? followUp.owner : "",
    "Due / Follow-Up": followUp.actionRequired === "Yes" ? followUp.dueDate : "",
    Status: followUp.status,
    "Result / Follow-Up Note": followUp.resultNote,
    "Completed Date": followUp.completedDate,
    "Created By": actor,
    "Created At": now,
    "Updated By": actor,
    "Updated At": now,
    Version: followUp.version,
  };
}

function assignmentValues(assignment: Assignment) {
  return {
    "Assignment ID": assignment.id,
    "HCA Internal ID": assignment.hcaId,
    "HCA Name": assignment.hcaName,
    "Client Internal ID": assignment.clientId,
    "Client Name": assignment.clientName,
    "Assigned Date": assignment.assignedDate,
    "Start Date": assignment.startDate,
    "End Date": assignment.endDate,
    Status: assignment.status,
    "Recorded By": assignment.recordedBy,
    Notes: assignment.notes,
    "Created At": assignment.updatedAt || new Date().toISOString(),
    "Updated At": assignment.updatedAt || "",
    Version: assignment.version || randomUUID(),
  };
}

async function appendRow(sheetName: string, headers: string[], values: Record<string, string | undefined>) {
  await sheets().spreadsheets.values.append({
    spreadsheetId: getSpreadsheetId(),
    range: `${quoteSheet(sheetName)}!A:A`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [orderedValues(headers, values)] },
  }).catch((error) => {
    throw wrapGoogleError(`append to "${sheetName}"`, error);
  });
}

async function updateRow(
  sheetName: string,
  headers: string[],
  sourceRow: number,
  values: Record<string, string | undefined>,
) {
  await sheets().spreadsheets.values.update({
    spreadsheetId: getSpreadsheetId(),
    range: `${quoteSheet(sheetName)}!A${sourceRow}:${columnLetter(headers.length)}${sourceRow}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [orderedValues(headers, values)] },
  }).catch((error) => {
    throw wrapGoogleError(`update "${sheetName}" row ${sourceRow}`, error);
  });
}

async function batchUpdateRows(
  data: Array<{ range: string; values: Array<Array<string | undefined>> }>,
) {
  await sheets().spreadsheets.values.batchUpdate({
    spreadsheetId: getSpreadsheetId(),
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data,
    },
  }).catch((error) => {
    throw wrapGoogleError("update related Sheet rows", error);
  });
}

function rowUpdate(
  sheetName: string,
  headers: string[],
  sourceRow: number,
  values: Record<string, string | undefined>,
) {
  return {
    range: `${quoteSheet(sheetName)}!A${sourceRow}:${columnLetter(headers.length)}${sourceRow}`,
    values: [orderedValues(headers, values)],
  };
}

function orderedValues(headers: string[], values: Record<string, string | undefined>) {
  return headers.map((header) => values[header] ?? "");
}

function findRow(table: RawTable, header: string, id: string) {
  const index = table.headers.indexOf(header);
  if (index < 0) throw new Error(`Sheet "${table.name}" is missing "${header}".`);
  return table.rows.find(({ values }) => (values[index] || "") === id);
}

function findUniqueRow(table: RawTable, header: string, id: string) {
  const index = table.headers.indexOf(header);
  if (index < 0) throw new Error(`Sheet "${table.name}" is missing "${header}".`);
  const matches = table.rows.filter(({ values }) => (values[index] || "") === id);
  if (matches.length === 0) throw new Error(`Record "${id}" was not found in ${table.name}. Refresh and try again.`);
  if (matches.length > 1) throw new Error(`Record ID "${id}" occurs more than once in ${table.name}. Correct the Sheet before saving.`);
  return matches[0];
}

function assertExpectedVersion(item: { version?: string }, expected: string) {
  if (item.version && item.version !== expected) {
    throw new Error("This record changed in Google Sheets after it was loaded. Refresh and review the latest value before saving.");
  }
  if (!item.version && expected) {
    throw new Error("This record no longer matches the loaded version. Refresh and try again.");
  }
}

function assertUniqueIds(label: string, items: Array<{ id: string }>) {
  const ids = items.map((item) => item.id);
  const duplicate = ids.find((id, index) => ids.indexOf(id) !== index);
  if (duplicate) throw new Error(`Duplicate ${label} ID "${duplicate}" found in Google Sheets.`);
}

function assertCompleteIds(label: string, items: Array<{ id: string }>) {
  if (items.some((item) => !item.id)) {
    throw new Error(`Every ${label} record must have a stable ID before the Google Sheet can be used.`);
  }
}

function validateFollowUp(followUp: FollowUp) {
  if (!followUp.name.trim()) throw new Error("A follow-up subject or name is required.");
  if (!followUp.note.trim()) throw new Error("A follow-up note is required.");
  if (!followUp.date) throw new Error("A follow-up date is required.");
  if (followUp.actionRequired === "Yes" && (!followUp.owner || !followUp.dueDate)) {
    throw new Error("Actionable follow-ups require both an owner and a due date.");
  }
  if (followUp.status === "Done" && !followUp.completedDate) {
    throw new Error("Completed follow-ups require a completed date.");
  }
  if (followUp.subjectId && !followUp.subjectType) {
    throw new Error("A linked follow-up requires a subject type.");
  }
}

function validateAssignment(assignment: AssignmentInput | Assignment) {
  if (!assignment.hcaId || !assignment.clientId) {
    throw new Error("An assignment requires both a linked HCA and client.");
  }
  if (!assignment.assignedDate || !assignment.startDate) {
    throw new Error("An assignment requires assigned and start dates.");
  }
  if (assignment.endDate && assignment.startDate && assignment.endDate < assignment.startDate) {
    throw new Error("Assignment end date cannot be before its start date.");
  }
  if (assignment.status !== "Active" && !assignment.endDate) {
    throw new Error(`${assignment.status} assignments require an end date.`);
  }
}

function assertNoDuplicateValues(sheetName: string, table: RawTable, header: string) {
  const index = table.headers.indexOf(header);
  if (index < 0) return;
  const ids = table.rows.map(({ values }) => values[index] || "").filter(Boolean);
  const duplicate = ids.find((id, rowIndex) => ids.indexOf(id) !== rowIndex);
  if (duplicate) throw new Error(`Duplicate "${header}" value "${duplicate}" in ${sheetName}.`);
}

function assertNonBlankIds(sheetName: string, table: RawTable, header: string) {
  const index = table.headers.indexOf(header);
  if (index < 0) return;
  const missing = table.rows.find(({ values }) =>
    values.some(Boolean) && !(values[index] || "").trim(),
  );
  if (missing) {
    throw new Error(`Sheet "${sheetName}" has a record without "${header}" at row ${missing.sourceRow}.`);
  }
}

function definitionFor(view: WorkbookViewKey) {
  const definition = viewDefinitions.find((item) => item.key === view);
  if (!definition) throw new Error(`Unknown record view "${view}".`);
  return definition;
}

function createRecordId(header: string) {
  const prefix = header === "Internal Client ID" ? "CL" : "HCA";
  return `${prefix}-${randomUUID().toUpperCase()}`;
}

function columnLetter(number: number) {
  let value = number;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function localIsoDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function quoteSheet(name: string) {
  return `'${name.replaceAll("'", "''")}'`;
}

let sheetsClient: ReturnType<typeof google.sheets> | null = null;

function sheets() {
  if (sheetsClient) return sheetsClient;
  const auth = new google.auth.GoogleAuth({
    credentials: getGoogleCredentials(),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  sheetsClient = google.sheets({ version: "v4", auth });
  return sheetsClient;
}

function isMissingSheetError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /Unable to parse range|not found/i.test(message);
}

function wrapGoogleError(operation: string, error: unknown) {
  const original = error instanceof Error ? error.message : String(error);
  if (/forbidden|permission|insufficient/i.test(original)) {
    return new Error(`Google Sheets could not ${operation}: the service account does not have access to the Sheet.`);
  }
  if (/quota|rate limit/i.test(original)) {
    return new Error(`Google Sheets could not ${operation}: the API quota was exceeded. Try again shortly.`);
  }
  return new Error(`Google Sheets could not ${operation}: ${original}`);
}
