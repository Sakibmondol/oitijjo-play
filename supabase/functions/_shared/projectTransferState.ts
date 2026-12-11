export type ProjectTransferStatus =
  | "pending_manual_transfer"
  | "awaiting_destination_verification"
  | "cancelled"
  | "verified"
  | "verification_failed";

export type ProjectTransferAction =
  | "report_manual_transfer"
  | "cancel"
  | "verify"
  | "mark_failed"
  | "retry";

export function resolveProjectTransferStatus(
  currentStatus: string,
  action: string,
): ProjectTransferStatus | null {
  if (action === "report_manual_transfer" && currentStatus === "pending_manual_transfer") {
    return "awaiting_destination_verification";
  }

  if (
    action === "cancel" &&
    (currentStatus === "pending_manual_transfer" || currentStatus === "awaiting_destination_verification")
  ) {
    return "cancelled";
  }

  // Only destination-side visibility of the same project ID may mark a transfer verified.
  if (action === "verify" && currentStatus === "awaiting_destination_verification") {
    return "verified";
  }

  if (action === "mark_failed" && currentStatus === "awaiting_destination_verification") {
    return "verification_failed";
  }

  if (action === "retry" && currentStatus === "verification_failed") {
    return "awaiting_destination_verification";
  }

  return null;
}
