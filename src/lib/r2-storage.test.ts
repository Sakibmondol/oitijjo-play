import { describe, expect, it } from "vitest";
import {
  formatR2Bytes,
  getR2ReferenceRemainingBytes,
  getR2UploadValidationError,
  R2_MAX_SINGLE_UPLOAD_BYTES,
  R2_REFERENCE_STORAGE_BYTES,
} from "./r2-storage";

describe("R2 storage display and upload rules", () => {
  it("uses 20 GB only as a non-enforced remaining-space reference", () => {
    expect(R2_REFERENCE_STORAGE_BYTES).toBe(20_000_000_000);
    expect(getR2ReferenceRemainingBytes(2_500_000_000)).toBe(17_500_000_000);
    expect(getR2ReferenceRemainingBytes(21_000_000_000)).toBe(0);
  });

  it("allows video uploads through the Cloudflare API 300 MB request boundary", () => {
    expect(R2_MAX_SINGLE_UPLOAD_BYTES).toBe(300 * 1024 ** 2);
    expect(getR2UploadValidationError({ name: "film.mp4", type: "video/mp4", size: R2_MAX_SINGLE_UPLOAD_BYTES })).toBeNull();
    expect(getR2UploadValidationError({ name: "film.mp4", type: "video/mp4", size: R2_MAX_SINGLE_UPLOAD_BYTES + 1 })).toBe("Cloudflare-এর এই আপলোড পদ্ধতিতে একটি ফাইল সর্বোচ্চ 300 MB হতে পারে।");
  });

  it("accepts video filename extensions even when browsers omit MIME types", () => {
    expect(getR2UploadValidationError({ name: "film.webm", type: "", size: 1 })).toBeNull();
    expect(getR2UploadValidationError({ name: "notes.txt", type: "text/plain", size: 1 })).toBe("শুধু ভিডিও ফাইল আপলোড করা যাবে।");
  });

  it("formats sizes without showing negative space", () => {
    expect(formatR2Bytes(1024 ** 2)).toBe("1.00 MB");
    expect(formatR2Bytes(-100)).toBe("0 B");
  });
});