import { describe, expect, it } from "vitest";
import {
  formatR2Bytes,
  getR2ReferenceRemainingBytes,
  getR2UploadValidationError,
  formatR2FunctionError,
  R2_MAX_SINGLE_UPLOAD_BYTES,
  R2_REFERENCE_STORAGE_BYTES,
} from "./r2-storage";

describe("R2 storage display and upload rules", () => {
  it("uses 20 GB only as a non-enforced remaining-space reference", () => {
    expect(R2_REFERENCE_STORAGE_BYTES).toBe(20_000_000_000);
    expect(getR2ReferenceRemainingBytes(2_500_000_000)).toBe(17_500_000_000);
    expect(getR2ReferenceRemainingBytes(21_000_000_000)).toBe(0);
  });

  it("allows video uploads through the R2 single-part 5 GiB boundary", () => {
    expect(R2_MAX_SINGLE_UPLOAD_BYTES).toBe(5 * 1024 ** 3);
    expect(getR2UploadValidationError({ name: "film.mp4", type: "video/mp4", size: R2_MAX_SINGLE_UPLOAD_BYTES })).toBeNull();
    expect(getR2UploadValidationError({ name: "film.mp4", type: "video/mp4", size: R2_MAX_SINGLE_UPLOAD_BYTES + 1 })).toBe("একটি আপলোড সর্বোচ্চ ৫ GiB হতে পারে।");
  });

  it("accepts video filename extensions even when browsers omit MIME types", () => {
    expect(getR2UploadValidationError({ name: "film.webm", type: "", size: 1 })).toBeNull();
    expect(getR2UploadValidationError({ name: "notes.txt", type: "text/plain", size: 1 })).toBe("শুধু ভিডিও ফাইল আপলোড করা যাবে।");
  });

  it("formats sizes without showing negative space", () => {
    expect(formatR2Bytes(1024 ** 2)).toBe("1.00 MB");
    expect(formatR2Bytes(-100)).toBe("0 B");
  });

  it("keeps the provider status visible when upload permissions are denied", () => {
    expect(formatR2FunctionError({ error: "Cloudflare R2 upload permission could not be changed.", status: 403, requiredPermission: "R2 bucket CORS Read/Edit", details: "Authentication error" }))
      .toBe("Cloudflare R2 upload permission could not be changed. — (403) — R2 bucket CORS Read/Edit — Authentication error");
  });
});