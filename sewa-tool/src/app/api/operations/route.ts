import { NextResponse } from "next/server";

import {
  appendFollowUp,
  appendRecord,
  createAssignment,
  transitionRecord,
  updateAssignment,
  updateFollowUp,
  updateFollowUpThreadStatus,
  updateRecord,
  type AssignmentInput,
  type RecordInput,
  type TransitionInput,
} from "@/features/operations/google-sheets";
import { getOperationsActor } from "@/features/operations/server-operations";
import type { AssignmentStatus, FollowUp, WorkbookViewKey } from "@/features/operations/types";

type MutationBody =
  | { action: "create-follow-up"; followUp: Omit<FollowUp, "id" | "source" | "sourceRow" | "updatedAt" | "version"> }
  | { action: "update-follow-up"; id: string; changes: Partial<FollowUp> }
  | { action: "update-thread-status"; id: string; status: FollowUp["status"]; resultNote: string; completedDate: string }
  | { action: "create-record"; record: RecordInput }
  | { action: "update-record"; view: WorkbookViewKey; id: string; values: Record<string, string>; expectedVersion: string }
  | { action: "transition-record"; transition: TransitionInput }
  | { action: "create-assignment"; assignment: AssignmentInput }
  | { action: "update-assignment"; id: string; status: AssignmentStatus; endDate: string; expectedVersion: string };

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== new URL(request.url).host) {
      return NextResponse.json({ error: "Cross-origin operations requests are not allowed." }, { status: 403 });
    }
    const actor = await getOperationsActor();
    const body = await request.json() as MutationBody;
    let result: unknown;

    switch (body.action) {
      case "create-follow-up":
        result = await appendFollowUp(body.followUp, actor);
        break;
      case "update-follow-up":
        result = await updateFollowUp(body.id, body.changes, actor);
        break;
      case "update-thread-status":
        result = await updateFollowUpThreadStatus(body.id, body.status, body.resultNote, body.completedDate, actor);
        break;
      case "create-record":
        result = await appendRecord(body.record, actor);
        break;
      case "update-record":
        result = await updateRecord(body.view, body.id, body.values, body.expectedVersion, actor);
        break;
      case "transition-record":
        result = await transitionRecord(body.transition, actor);
        break;
      case "create-assignment":
        result = await createAssignment(body.assignment, actor);
        break;
      case "update-assignment":
        result = await updateAssignment(body.id, body.status, body.endDate, body.expectedVersion, actor);
        break;
      default:
        return NextResponse.json({ error: "Unknown operations action." }, { status: 400 });
    }

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The operation failed.";
    const unauthorized = /sign in|authentication|approved staff/i.test(message);
    return NextResponse.json({ error: message }, { status: unauthorized ? 401 : 400 });
  }
}
