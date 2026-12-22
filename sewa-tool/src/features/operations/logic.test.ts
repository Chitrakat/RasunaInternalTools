import { describe, expect, it } from "vitest";

import { filterFollowUps, getFollowUpMetrics, isActiveFollowUp } from "./logic";
import type { FollowUp } from "./types";

const rows: FollowUp[] = [
  {
    id: "1",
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
      completedThisWeek: 1,
      missingOwner: 0,
      missingDueDate: 0,
    });
    expect(isActiveFollowUp(rows[3])).toBe(false);
  });

  it("filters by owner and search without mutating source rows", () => {
    const originalOrder = rows.map((row) => row.id);
    const result = filterFollowUps(rows, { owner: "Kathleen", search: "paperwork" });
    expect(result.map((row) => row.id)).toEqual(["2"]);
    expect(rows.map((row) => row.id)).toEqual(originalOrder);
  });

  it("puts undated follow-ups after dated follow-ups", () => {
    const result = filterFollowUps(rows, { activeOnly: false });
    expect(result.map((row) => row.id)).toEqual(["1", "2", "3", "4"]);
  });
});
