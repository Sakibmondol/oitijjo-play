import { describe, expect, it } from "vitest";
import { resolveProjectTransferStatus } from "../../supabase/functions/_shared/projectTransferState";

describe("project transfer status transitions", () => {
  it("keeps a manually reported transfer unverified until destination visibility is checked", () => {
    expect(resolveProjectTransferStatus("pending_manual_transfer", "report_manual_transfer"))
      .toBe("awaiting_destination_verification");
    expect(resolveProjectTransferStatus("awaiting_destination_verification", "verify"))
      .toBeNull();
  });

  it("does not reopen a cancelled transfer", () => {
    expect(resolveProjectTransferStatus("cancelled", "report_manual_transfer")).toBeNull();
    expect(resolveProjectTransferStatus("cancelled", "cancel")).toBeNull();
  });
});