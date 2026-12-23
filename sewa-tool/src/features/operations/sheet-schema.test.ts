import { describe, expect, it } from "vitest";

import {
  ensureHeaders,
  normalizeSheetDate,
  parseAssignment,
  parseFollowUp,
} from "./sheet-schema";

describe("Google Sheet schema", () => {
  it("validates the complete required header contract", () => {
    expect(() => ensureHeaders("DAILY FOLLOW-UP", ["Follow-Up ID", "Date"], ["Follow-Up ID", "Status"]))
      .toThrow('Sheet "DAILY FOLLOW-UP" is missing required columns: Status.');
  });

  it("parses stable follow-up identity and version fields", () => {
    expect(parseFollowUp({
      "Follow-Up ID": "FU-001",
      Date: "12/20/2026",
      Type: "Client",
      "Subject ID": "CL-001",
      "Subject Type": "Client",
      "Subject Name": "Example Client",
      "Action / Note": "Call client",
      "Action Required": "Yes",
      Owner: "Manager",
      "Due / Follow-Up": "12/21/2026",
      Status: "Open",
      Version: "version-1",
    }, 2)).toMatchObject({
      id: "FU-001",
      subjectId: "CL-001",
      date: "2026-12-20",
      actionRequired: "Yes",
      version: "version-1",
      source: "sheet",
      sourceRow: 2,
    });
  });

  it("does not create assignments without linked IDs", () => {
    expect(parseAssignment({ "Assignment ID": "ASG-001" }, 4)).toBeNull();
  });

  it("normalizes formatted Sheet dates", () => {
    expect(normalizeSheetDate("2026-12-22")).toBe("2026-12-22");
    expect(normalizeSheetDate("")).toBe("");
    expect(normalizeSheetDate("not-a-date")).toBe("");
  });
});
