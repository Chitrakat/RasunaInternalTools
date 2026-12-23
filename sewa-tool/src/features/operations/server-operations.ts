import "server-only";

import { auth, operationsAuthEnabled } from "@/auth";
import { getSheetsOperationsData } from "./google-sheets";
import { getOperationsData as getWorkbookOperationsData } from "./server-workbook";
import { usesGoogleSheets } from "./config";

export async function getOperationsData() {
  return usesGoogleSheets()
    ? getSheetsOperationsData()
    : getWorkbookOperationsData();
}

export async function getOperationsActor() {
  if (!usesGoogleSheets()) {
    throw new Error("This operation is read-only until Google Sheets mode is configured.");
  }
  if (!operationsAuthEnabled()) {
    throw new Error("Individual staff authentication must be enabled before writing to Google Sheets.");
  }

  const session = await auth();
  if (!session?.user?.email) throw new Error("Sign in with an approved staff account.");
  return session.user.email;
}
