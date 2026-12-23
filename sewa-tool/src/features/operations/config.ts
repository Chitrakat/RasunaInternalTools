import "server-only";

export class OperationsConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OperationsConfigurationError";
  }
}

export function getSpreadsheetId() {
  const configured = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  if (!configured) {
    throw new OperationsConfigurationError(
      "GOOGLE_SHEETS_SPREADSHEET_ID is not configured.",
    );
  }
  const urlMatch = configured.match(/\/spreadsheets\/d\/([^/]+)/);
  return urlMatch?.[1] || configured;
}

export function getGoogleCredentials() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const encoded = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64?.trim();
  if (!raw && !encoded) {
    throw new OperationsConfigurationError(
      "Set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 in the server environment.",
    );
  }

  try {
    const json = encoded ? Buffer.from(encoded, "base64").toString("utf8") : raw!;
    const credentials = JSON.parse(json) as {
      client_email?: string;
      private_key?: string;
      project_id?: string;
    };
    if (!credentials.client_email || !credentials.private_key) {
      throw new Error("The credential does not contain client_email and private_key.");
    }
    return credentials;
  } catch {
    throw new OperationsConfigurationError(
      "Google service-account credentials are invalid. Store the complete server-side JSON value in the environment.",
    );
  }
}

export function usesGoogleSheets() {
  return process.env.OPERATIONS_DATA_SOURCE === "sheets"
    || Boolean(process.env.GOOGLE_SHEETS_SPREADSHEET_ID);
}
