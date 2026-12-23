import { describe, expect, it } from "vitest";

import { filterFollowUps, getFollowUpMetrics, getFollowUpThread, isActiveFollowUp, mergeFollowUps } from "./logic";
import type { FollowUp } from "./types";

const rows: FollowUp[] = [
  {
    id: "1",
    subjectId: "CL-000001",
    subjectType: "Client",
    date: "2026-12-18",
    type: "Client",
    name: "Open item",
    note: "Call client",
    owner: "Kathleen",
    dueDate: "2026-12-17",
    status: "Open",
    resultNote: "",
    actionRequired: "Yes",
    completedDate: "",
    source: "workbook",
  },
  {
    id: "2",
    subjectId: "HCA-000001",
    subjectType: "HCA",
    date: "2026-12-22",
    type: "HCA",
    name: "Due today",
    note: "Review paperwork",
    owner: "Kathleen",
    dueDate: "2026-12-22",
    status: "In Progress",
    resultNote: "",
    actionRequired: "Yes",
    completedDate: "",
    source: "demo",
  },
  {
    id: "3",
    subjectId: "",
    subjectType: "General",
    date: "2026-12-21",
    type: "General",
    name: "Done item",
    note: "Updated account",
    owner: "Rajan",
    dueDate: "",
    status: "Done",
    resultNote: "",
    actionRequired: "Yes",
    completedDate: "2026-12-21",
    source: "demo",
  },
  {
    id: "4",
    subjectId: "",
    subjectType: "General",
    date: "2026-12-18",
    type: "General",
    name: "Note only",
    note: "Historical note",
    owner: "",
    dueDate: "",
    status: "Open",
    resultNote: "",
    actionRequired: "No",
    completedDate: "",
    source: "demo",
  },
];

describe("operations follow-up logic", () => {
  it("counts only actionable work as active, due today, or overdue", () => {
    expect(getFollowUpMetrics(rows, "2026-12-22")).toMatchObject({
      active: 2,
      dueToday: 1,
      overdue: 1,
      completedToday: 0,
      completedThisWeek: 1,
      missingOwner: 0,
      missingDueDate: 0,
    });
    expect(isActiveFollowUp(rows[3])).toBe(false);
  });

  it("counts follow-ups completed today", () => {
    expect(getFollowUpMetrics([
      ...rows,
      { ...rows[2], id: "5", completedDate: "2026-12-22" },
    ], "2026-12-22").completedToday).toBe(1);
  });

  it("filters by owner and search without mutating source rows", () => {
    const originalOrder = rows.map((row) => row.id);
    const result = filterFollowUps(rows, { owner: "Kathleen", search: "paperwork" });
    expect(result.map((row) => row.id)).toEqual(["2"]);
    expect(rows.map((row) => row.id)).toEqual(originalOrder);
  });

  it("filters by multiple selected statuses", () => {
    expect(filterFollowUps(rows, { status: ["Open", "In Progress"] }).map((row) => row.id))
      .toEqual(["1", "2", "4"]);
  });

  it("returns linked follow-up chains in parent-first order", () => {
    const child = { ...rows[0], id: "child", parentId: "1", threadId: "1", date: "2026-12-23" };
    const grandchild = { ...rows[0], id: "grandchild", parentId: "child", threadId: "1", date: "2026-12-24" };
    expect(getFollowUpThread([...rows, child, grandchild], grandchild).map((item) => item.id))
      .toEqual(["1", "child", "grandchild"]);
  });

  it("puts undated follow-ups after dated follow-ups", () => {
    const result = filterFollowUps(rows, { activeOnly: false });
    expect(result.map((row) => row.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("replaces workbook follow-ups with browser edits and keeps new rows once", () => {
    const edited = { ...rows[0], note: "Updated note", edited: true };
    const newRow = { ...rows[1], id: "demo-1" };
    expect(mergeFollowUps(rows, [edited, newRow])).toEqual([
      edited,
      rows[1],
      rows[2],
      rows[3],
      newRow,
    ]);
  });
});
