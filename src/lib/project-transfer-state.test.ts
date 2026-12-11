import { describe, expect, it } from "vitest";
import { resolveProjectTransferStatus } from "../../supabase/functions/_shared/projectTransferState";

describe("project transfer status transitions", () => {
  it("keeps a manually reported transfer unverified until destination visibility is checked", () => {
    expect(resolveProjectTransferStatus("pending_manual_transfer", "report_manual_transfer"))
      .toBe("awaiting_destination_verification");
    expect(resolveProjectTransferStatus("awaiting_destination_verification", "verify"))
      .toBe("verified");
  });

  it("does not reopen a cancelled transfer", () => {
    expect(resolveProjectTransferStatus("cancelled", "report_manual_transfer")).toBeNull();
    expect(resolveProjectTransferStatus("cancelled", "cancel")).toBeNull();
  });

  it("marks a transfer verified only from awaiting destination verification", () => {
    expect(resolveProjectTransferStatus("awaiting_destination_verification", "verify"))
      .toBe("verified");
    expect(resolveProjectTransferStatus("pending_manual_transfer", "verify")).toBeNull();
    expect(resolveProjectTransferStatus("verification_failed", "verify")).toBeNull();
    expect(resolveProjectTransferStatus("verified", "verify")).toBeNull();
  });

  it("marks a failed destination check and allows retry from the failed state", () => {
    expect(resolveProjectTransferStatus("awaiting_destination_verification", "mark_failed"))
      .toBe("verification_failed");
    expect(resolveProjectTransferStatus("verification_failed", "retry"))
      .toBe("awaiting_destination_verification");
    expect(resolveProjectTransferStatus("pending_manual_transfer", "mark_failed")).toBeNull();
    expect(resolveProjectTransferStatus("verified", "retry")).toBeNull();
  });

  it("does not cancel a verified or failed transfer", () => {
    expect(resolveProjectTransferStatus("verified", "cancel")).toBeNull();
    expect(resolveProjectTransferStatus("verification_failed", "cancel")).toBeNull();
  });
});
