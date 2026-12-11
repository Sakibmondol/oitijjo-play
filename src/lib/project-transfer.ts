import { adminAuth } from "@/lib/admin-auth";

export type TransferStatus =
  | "pending_manual_transfer"
  | "awaiting_destination_verification"
  | "cancelled"
  | "verified"
  | "verification_failed";

export type TransferEventType =
  | "created"
  | "manual_transfer_reported"
  | "cancelled"
  | "account_connected"
  | "account_removed"
  | "destination_verified"
  | "verification_failed"
  | "verification_retried"
  | "transfer_verified";

export type TransferRecord = {
  id: string;
  project_name: string;
  project_id: string | null;
  destination_email: string;
  status: TransferStatus;
  source_account_id: string | null;
  destination_account_id: string | null;
  error_detail: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TransferEvent = {
  id: string;
  transfer_id: string;
  event_type: TransferEventType;
  created_at: string;
};

export type LovableAccount = {
  id: string;
  label: string;
  email: string;
  key_last4: string | null;
  status: "connected" | "error";
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type LovableProject = {
  id: string;
  name: string;
  url?: string;
};

type ManagerResponse = {
  records?: TransferRecord[];
  events?: TransferEvent[];
  record?: TransferRecord;
  accounts?: LovableAccount[];
  account?: LovableAccount;
  projects?: LovableProject[];
  projectCount?: number;
  verified?: boolean;
  ok?: boolean;
  error?: string;
};

export async function callTransferManager(body: Record<string, string>): Promise<ManagerResponse> {
  const { data: { session } } = await adminAuth.auth.getSession();
  if (!session?.access_token) throw new Error("অ্যাডমিন হিসেবে আবার প্রবেশ করুন।");

  const { data, error } = await adminAuth.functions.invoke("project-transfer-manager", {
    body,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) {
    if ("context" in error && error.context instanceof Response) {
      const details = await error.context.clone().json().catch(() => null) as { error?: string } | null;
      throw new Error(details?.error || error.message);
    }
    throw new Error(error.message);
  }

  const result = data as ManagerResponse | null;
  if (!result || result.error) throw new Error(result?.error || "স্থানান্তরের তথ্য পাওয়া যায়নি।");
  return result;
}

export async function listTransferRecords() {
  const result = await callTransferManager({ action: "list" });
  return {
    records: Array.isArray(result.records) ? result.records : [],
    events: Array.isArray(result.events) ? result.events : [],
  };
}

export async function createTransferRecord(input: {
  projectName: string;
  projectId: string;
  destinationEmail: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
}) {
  const result = await callTransferManager({
    action: "create",
    projectName: input.projectName,
    projectId: input.projectId,
    destinationEmail: input.destinationEmail,
    ...(input.sourceAccountId ? { sourceAccountId: input.sourceAccountId } : {}),
    ...(input.destinationAccountId ? { destinationAccountId: input.destinationAccountId } : {}),
  });
  if (!result.record) throw new Error("স্থানান্তরের রেকর্ড সংরক্ষণ করা যায়নি।");
  return result.record;
}

export async function reportManualTransfer(transferId: string) {
  const result = await callTransferManager({ action: "report_manual_transfer", transferId });
  if (!result.record) throw new Error("রেকর্ডটি আপডেট করা যায়নি।");
  return result.record;
}

export async function cancelTransferRecord(transferId: string) {
  const result = await callTransferManager({ action: "cancel", transferId });
  if (!result.record) throw new Error("রেকর্ডটি আপডেট করা যায়নি।");
  return result.record;
}

export async function listLovableAccounts() {
  const result = await callTransferManager({ action: "list_accounts" });
  return Array.isArray(result.accounts) ? result.accounts : [];
}

export async function connectLovableAccount(input: { label: string; email: string; apiKey: string }) {
  const result = await callTransferManager({
    action: "connect_account",
    label: input.label,
    email: input.email,
    apiKey: input.apiKey,
  });
  if (!result.account) throw new Error("অ্যাকাউント সংযোগ করা যায়নি।");
  return result.account;
}

export async function removeLovableAccount(accountId: string) {
  await callTransferManager({ action: "remove_account", accountId });
}

export async function listLovableProjects(accountId: string) {
  const result = await callTransferManager({ action: "list_projects", accountId });
  return Array.isArray(result.projects) ? result.projects : [];
}

export async function verifyDestinationAccount(accountId: string) {
  const result = await callTransferManager({ action: "verify_destination", accountId });
  return { ok: result.ok === true, projectCount: result.projectCount ?? 0 };
}

export async function verifyTransfer(transferId: string) {
  const result = await callTransferManager({ action: "verify_transfer", transferId });
  if (!result.record) throw new Error("যাচাই করা যায়নি।");
  return { record: result.record, verified: result.verified === true };
}

export async function retryTransferVerification(transferId: string) {
  const result = await callTransferManager({ action: "retry_verification", transferId });
  if (!result.record) throw new Error("আবার যাচাইয়ের জন্য রাখা যায়নি।");
  return result.record;
}
