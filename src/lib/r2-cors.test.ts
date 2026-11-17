import { describe, expect, it } from "vitest";
import { allowsR2Upload, appendR2UploadOrigin, type R2CorsRule } from "../../supabase/functions/_shared/r2-cors";

describe("R2 upload CORS policy updates", () => {
  it("adds the site upload rule without removing existing bucket rules", () => {
    const existing: R2CorsRule[] = [
      { id: "legacy-site", allowed: { origins: ["https://old.example"], methods: ["GET"], headers: ["Authorization"] }, maxAgeSeconds: 120 },
    ];
    const updated = appendR2UploadOrigin(existing, "https://oitijjo-play.lovable.app");
    expect(updated).toHaveLength(2);
    expect(updated[0]).toEqual(existing[0]);
    expect(allowsR2Upload(updated, "https://oitijjo-play.lovable.app")).toBe(true);
    expect(updated[1]?.allowed?.methods).toEqual(["PUT", "GET", "HEAD"]);
  });

  it("does not duplicate an upload rule that already allows the site", () => {
    const existing: R2CorsRule[] = [
      { allowed: { origins: ["https://oitijjo-play.lovable.app"], methods: ["PUT", "GET"] } },
    ];
    expect(appendR2UploadOrigin(existing, "https://oitijjo-play.lovable.app")).toBe(existing);
  });

  it("does not permit uploads when the site has no PUT rule", () => {
    const rules: R2CorsRule[] = [
      { allowed: { origins: ["https://oitijjo-play.lovable.app"], methods: ["GET", "HEAD"] } },
    ];
    expect(allowsR2Upload(rules, "https://oitijjo-play.lovable.app")).toBe(false);
    expect(allowsR2Upload(rules, "https://unapproved.example")).toBe(false);
  });
});