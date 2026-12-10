export type ProjectTransferStatus =
  | "pending_manual_transfer"
  | "awaiting_destination_verification"
  | "cancelled";

export type ProjectTransferAction = "report_manual_transfer" | "cancel";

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

  return null;
}