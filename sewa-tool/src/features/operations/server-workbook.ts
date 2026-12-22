import "server-only";

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

import type {
  FollowUp,
  OperationsData,
  SubjectOption,
  WorkbookRow,
  WorkbookView,
  WorkbookViewKey,
} from "./types";

const workbookPath = path.join(process.cwd(), "template", "RASUNA Master Operations.xlsx");

let cached: OperationsData | null = null;
let cachedMtime = 0;
let pending: Promise<OperationsData> | null = null;

const viewDefinitions: Array<{
  key: WorkbookViewKey;
  sheetName: string;
  title: string;
  description: string;
  columns: Array<{ key: string; label: string }>;
}> = [
  {
    key: "clients",
    sheetName: "CLIENT PIPELINE",
    title: "Client pipeline",
    description: "Clients currently waiting in the referral and CCU process.",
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
    key: "archive",
    sheetName: "Archive",
    title: "Client archive",
    description: "Archived client rows retained from the workbook for review.",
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

export async function getOperationsData() {
  const workbookStat = await stat(workbookPath);
  if (cached && cachedMtime === workbookStat.mtimeMs) return cached;
  if (pending) return pending;

  pending = loadWorkbook();
  try {
    cached = await pending;
    cachedMtime = workbookStat.mtimeMs;
    return cached;
  } finally {
    pending = null;
  }
}

async function loadWorkbook(): Promise<OperationsData> {
  const workbookBuffer = await readFile(workbookPath);
  const workbook = await JSZip.loadAsync(workbookBuffer);
  const sharedStrings = await readSharedStrings(workbook);
  const sheets = await readSheetPaths(workbook);

  const followUps = readFollowUps(
    await readWorksheet(workbook, sheets["DAILY FOLLOW-UP"], sharedStrings),
  );
  const views = Object.fromEntries(
    await Promise.all(viewDefinitions.map(async (definition) => [
      definition.key,
      readView(
        await readWorksheet(workbook, sheets[definition.sheetName], sharedStrings),
        definition,
      ),
    ])),
  ) as Record<WorkbookViewKey, WorkbookView>;

  const owners = [...new Set([
    ...followUps.map((followUp) => followUp.owner),
    ...Object.values(views).flatMap((view) => view.rows.map((row) => row.values.Owner || "")),
  ])]
    .filter(Boolean)
    .sort();

  const subjects = Object.values(views)
    .flatMap((view) => view.rows.flatMap((row): SubjectOption[] => {
      if (view.key === "clients" || view.key === "archive") {
        const id = row.values["Internal Client ID"];
        const name = row.values["Client Name"];
        return id && name ? [{ id, name, type: "Client", stage: view.title, reference: row.values.SN || "" }] : [];
      }
      const id = row.values["Internal HCA ID"];
      const name = row.values["HCA Name"];
      return id && name ? [{
        id,
        name,
        type: "HCA",
        stage: view.title,
        reference: row.values["Employee ID"] || "",
      }] : [];
    }))
    .filter((subject, index, all) => all.findIndex((candidate) => candidate.id === subject.id) === index)
    .sort((left, right) => left.name.localeCompare(right.name));

  return {
    followUps,
    views,
    subjects,
    owners,
    loadedAt: new Date().toISOString(),
    sourceFile: path.basename(workbookPath),
  };
}

type ParsedWorksheet = {
  name: string;
  rows: Array<{ rowNumber: number; cells: Map<number, string> }>;
};

function readFollowUps(worksheet: ParsedWorksheet): FollowUp[] {
  const rows = readRows(worksheet);
  return rows
    .filter((row) => row.values.Type || row.values.Name || row.values.Owner || row.values.Status)
    .map((row) => {
      const status = row.values.Status || "Open";
      return {
        id: row.id,
        subjectId: row.values["Subject ID"] || "",
        subjectType: (row.values["Subject Type"] || "") as FollowUp["subjectType"],
        date: toDateKey(row.values.Date),
        type: row.values.Type || "General",
        name: row.values["Subject Name"] || row.values.Name || "General follow-up",
        note: row.values["Action / Note"] || "",
        owner: row.values.Owner || "",
        dueDate: toDateKey(row.values["Due / Follow-Up"]),
        status,
        resultNote: row.values["Result / Follow-Up Note"] || "",
        actionRequired: row.values["Action Required"] === "No" || status === "Done" || status === "Cancelled" ? "No" : "Yes",
        completedDate: toDateKey(row.values["Completed Date"] || (status === "Done" ? row.values.Date : "")),
        source: "workbook",
        sourceRow: row.sourceRow,
        updatedAt: row.values["Updated At"] || "",
      };
    });
}

function readView(
  worksheet: ParsedWorksheet,
  definition: (typeof viewDefinitions)[number],
): WorkbookView {
  const identityColumn = definition.key === "clients" || definition.key === "archive"
    ? "Client Name"
    : "HCA Name";

  return {
    ...definition,
    rows: readRows(worksheet)
      .filter((row) => Boolean(row.values[identityColumn]))
      .map((row) => ({
        ...row,
        values: Object.fromEntries(
          definition.columns
            .filter((column) => column.key in row.values)
            .map((column) => [column.key, row.values[column.key]]),
        ),
      })),
  };
}

function readRows(worksheet: ParsedWorksheet) {
  const headers: string[] = [];
  const headerRow = worksheet.rows.find((row) => row.rowNumber === 1);
  headerRow?.cells.forEach((value, columnNumber) => {
    headers[columnNumber - 1] = value;
  });

  const rows: WorkbookRow[] = [];
  worksheet.rows.forEach(({ rowNumber, cells }) => {
    if (rowNumber === 1) return;
    const values: Record<string, string> = {};
    headers.forEach((header, index) => {
      if (!header) return;
      const rawValue = cells.get(index + 1) || "";
      values[header] = isDateField(header)
        ? toDateKey(rawValue)
        : isStatusField(header) && /^\d+(?:\.\d+)?$/.test(rawValue)
          ? ""
          : rawValue;
    });
    if (!Object.values(values).some(Boolean)) return;
    rows.push({
      id: `${slug(worksheet.name)}-${rowNumber}`,
      sourceRow: rowNumber,
      values,
    });
  });
  return rows;
}

async function readSheetPaths(workbook: JSZip) {
  const workbookXml = await readZipText(workbook, "xl/workbook.xml");
  const relationshipsXml = await readZipText(workbook, "xl/_rels/workbook.xml.rels");
  const targets = new Map(
    [...relationshipsXml.matchAll(/<Relationship\b([^>]*)\/>/g)].map((match) => [
      attribute(match[1], "Id"),
      attribute(match[1], "Target"),
    ] as const),
  );
  return Object.fromEntries(
    [...workbookXml.matchAll(/<sheet\b([^>]*)\/?>/g)].map((match) => {
      const name = decodeXml(attribute(match[1], "name"));
      const relationship = attribute(match[1], "r:id");
      const target = targets.get(relationship);
      if (!target) throw new Error(`The workbook relationship for "${name}" is missing.`);
      return [name, target.replace(/^\/?xl\//, "xl/").replace(/^worksheets\//, "xl/worksheets/")];
    }),
  ) as Record<string, string>;
}

async function readSharedStrings(workbook: JSZip) {
  const file = workbook.file("xl/sharedStrings.xml");
  if (!file) return [];
  const xml = (await file.async("text")).replace(/<si\s*\/>/g, "<si></si>");
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((match) =>
    [...match[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
      .map((text) => decodeXml(stripXmlTags(text[1])))
      .join(""),
  );
}

async function readWorksheet(
  workbook: JSZip,
  sheetPath: string | undefined,
  sharedStrings: string[],
): Promise<ParsedWorksheet> {
  if (!sheetPath) throw new Error("A required workbook sheet is missing.");
  const xml = await readZipText(workbook, sheetPath);
  const rows = [...xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)].map((rowMatch) => {
    const cells = new Map<number, string>();
    for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const reference = attribute(cellMatch[1], "r");
      const column = columnNumber(reference);
      if (column === 0) continue;
      cells.set(column, parseCell(cellMatch[1], cellMatch[2] || "", sharedStrings));
    }
    return { rowNumber: Number(attribute(rowMatch[1], "r")), cells };
  });
  const name = Object.entries(await readSheetPaths(workbook)).find(([, value]) => value === sheetPath)?.[0] || sheetPath;
  return { name, rows };
}

function parseCell(
  cellAttributes: string,
  body: string,
  sharedStrings: string[],
) {
  const type = attribute(cellAttributes, "t");
  if (type === "inlineStr") {
    return [...body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
      .map((match) => decodeXml(stripXmlTags(match[1])))
      .join("");
  }

  const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1] || "";
  if (type === "s") return sharedStrings[Number(raw)] || "";
  if (type === "b") return raw === "1" ? "TRUE" : "FALSE";
  if (type === "str") return decodeXml(stripXmlTags(raw));
  if (!raw || type === "e") return "";
  return raw;
}

async function readZipText(workbook: JSZip, filePath: string) {
  const file = workbook.file(filePath);
  if (!file) throw new Error(`The workbook file "${filePath}" is missing.`);
  return file.async("text");
}

function attribute(attributes: string, name: string) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return attributes.match(new RegExp(`\\b${escapedName}="([^"]*)"`))?.[1] || "";
}

function columnNumber(reference: string) {
  const letters = reference.match(/^[A-Z]+/)?.[0];
  if (!letters) return 0;
  return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);
}

function excelDate(serial: number) {
  return new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000).toISOString().slice(0, 10);
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function stripXmlTags(value: string) {
  return value.replace(/<[^>]+>/g, "");
}

function toDateKey(value: string) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const serial = Number(value);
    if (serial > 0 && serial < 100_000) return validDateKey(excelDate(serial));
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return validDateKey(parsed.toISOString().slice(0, 10));
}

function validDateKey(value: string) {
  return Number(value.slice(0, 4)) >= 2000 ? value : "";
}

function isDateField(header: string) {
  return header === "Date" || header.includes("Date") || header.includes("Follow-Up");
}

function isStatusField(header: string) {
  return header === "Status" || header.endsWith(" Status") || header === "TTP";
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

