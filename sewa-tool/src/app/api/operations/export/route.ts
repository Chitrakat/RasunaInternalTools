import JSZip from "jszip";
import { NextResponse } from "next/server";

import { getOperationsActor, getOperationsData } from "@/features/operations/server-operations";
import type { OperationsData, WorkbookViewKey } from "@/features/operations/types";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const view = url.searchParams.get("view") || "clients";

  try {
    const data = await getOperationsData();
    if (data.sourceKind === "sheet") await getOperationsActor();
    const table = exportTable(data, view);
    const safeName = view.replaceAll(/[^a-z0-9-]+/gi, "-").toLowerCase();

    if (format === "csv") {
      return new NextResponse(toCsv(table.headers, table.rows), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="rasuna-${safeName}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const bytes = await createXlsx(view, table.headers, table.rows);
    const body = new Uint8Array(bytes).buffer;
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="rasuna-${safeName}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The export could not be created.";
    return NextResponse.json({ error: message }, { status: /sign in|authentication/i.test(message) ? 401 : 400 });
  }
}

function exportTable(data: OperationsData, view: string) {
  if (view === "follow-ups") {
    return {
      headers: ["Follow-Up ID", "Parent Follow-Up ID", "Thread ID", "Date", "Type", "Subject ID", "Subject Type", "Name", "Action / Note", "Action Required", "Owner", "Due / Follow-Up", "Status", "Result / Follow-Up Note", "Completed Date", "Updated At"],
      rows: data.followUps.map((item) => [
        item.id,
        item.parentId || "",
        item.threadId || item.id,
        item.date,
        item.type,
        item.subjectId,
        item.subjectType,
        item.name,
        item.note,
        item.actionRequired,
        item.owner,
        item.dueDate,
        item.status,
        item.resultNote,
        item.completedDate,
        item.updatedAt || "",
      ]),
    };
  }

  if (view === "assignments") {
    return {
      headers: ["Assignment ID", "HCA Internal ID", "HCA Name", "Client Internal ID", "Client Name", "Assigned Date", "Start Date", "End Date", "Status", "Recorded By", "Notes", "Updated At"],
      rows: data.assignments.map((item) => [
        item.id,
        item.hcaId,
        item.hcaName,
        item.clientId,
        item.clientName,
        item.assignedDate,
        item.startDate,
        item.endDate,
        item.status,
        item.recordedBy,
        item.notes,
        item.updatedAt || "",
      ]),
    };
  }

  if (!["clients", "applicants", "ready", "active", "serving", "archive"].includes(view)) {
    throw new Error(`Unknown export view "${view}".`);
  }
  const selected = data.views[view as WorkbookViewKey];
  return {
    headers: selected.columns.map((column) => column.label),
    rows: selected.rows.map((row) => selected.columns.map((column) => row.values[column.key] || "")),
  };
}

function toCsv(headers: string[], rows: string[][]) {
  return [headers, ...rows]
    .map((row) => row.map((value) => `"${csvSafeValue(value).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
}

function csvSafeValue(value: string) {
  const text = String(value);
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

async function createXlsx(sheetName: string, headers: string[], rows: string[][]) {
  const zip = new JSZip();
  const sheetRows = [headers, ...rows]
    .map((row, rowIndex) => {
      const cells = row.map((value, columnIndex) => {
        const reference = `${columnLetter(columnIndex + 1)}${rowIndex + 1}`;
        return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(csvSafeValue(value))}</t></is></c>`;
      }).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  const safeSheetName = xmlEscape(sheetName.replaceAll(/[\[\]:*?\/\\]/g, "-").slice(0, 31));

  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`);
  zip.folder("_rels")?.file(".rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);
  zip.folder("xl")?.file("workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${safeSheetName}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`);
  zip.folder("xl/_rels")?.file("workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`);
  zip.folder("xl/worksheets")?.file("sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

function columnLetter(number: number) {
  let value = number;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + value % 26) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function xmlEscape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
