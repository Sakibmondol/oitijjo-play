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
    expect(updated[1]?.allowed?.headers).toEqual(["*"]);
    expect(updated[1]?.exposeHeaders).toContain("ETag");
  });

  it("does not duplicate an upload rule that already allows the site", () => {
    const existing: R2CorsRule[] = [
      { allowed: { origins: ["https://oitijjo-play.lovable.app"], methods: ["PUT", "GET", "HEAD"], headers: ["*"] }, exposeHeaders: ["ETag"] },
    ];
    expect(appendR2UploadOrigin(existing, "https://oitijjo-play.lovable.app")).toBe(existing);
  });

  it("repairs a partial rule for this site while preserving its existing settings and other sites", () => {
    const existing: R2CorsRule[] = [
      { id: "shared", allowed: { origins: ["https://oitijjo-play.lovable.app", "https://legacy.example"], methods: ["GET"], headers: ["Authorization"] }, exposeHeaders: ["x-trace"] },
    ];
    const updated = appendR2UploadOrigin(existing, "https://oitijjo-play.lovable.app");
    expect(updated).toHaveLength(2);
    expect(updated[0]?.allowed?.origins).toEqual(["https://legacy.example"]);
    expect(updated[0]?.allowed?.methods).toEqual(["GET"]);
    expect(updated[0]?.id).toBe("shared");
    expect(updated[0]?.allowed?.origins).toEqual(["https://legacy.example"]);
    expect(updated[0]?.allowed?.methods).toEqual(["GET"]);
    expect(updated[0]?.exposeHeaders).toEqual(["x-trace"]);
    expect(updated[1]?.allowed?.origins).toEqual(["https://oitijjo-play.lovable.app"]);
    expect(updated[1]?.allowed?.methods).toEqual(["PUT", "GET", "HEAD"]);
    expect(updated[1]?.allowed?.headers).toEqual(["*"]);
    expect(updated[1]?.exposeHeaders).toEqual(["ETag"]);
    expect(allowsR2Upload(updated, "https://oitijjo-play.lovable.app")).toBe(true);
  });

  it("does not permit uploads when the site has no PUT rule", () => {
    const rules: R2CorsRule[] = [
      { allowed: { origins: ["https://oitijjo-play.lovable.app"], methods: ["GET", "HEAD"], headers: ["*"] }, exposeHeaders: ["ETag"] },
    ];
    expect(allowsR2Upload(rules, "https://oitijjo-play.lovable.app")).toBe(false);
    expect(allowsR2Upload(rules, "https://unapproved.example")).toBe(false);
  });

  it("requires ETag exposure and request headers as well as the allowed origin and methods", () => {
    expect(allowsR2Upload([
      { allowed: { origins: ["https://oitijjo-play.lovable.app"], methods: ["PUT", "GET", "HEAD"], headers: ["*"] } },
    ], "https://oitijjo-play.lovable.app")).toBe(false);
    expect(allowsR2Upload([
      { allowed: { origins: ["https://oitijjo-play.lovable.app"], methods: ["PUT", "GET", "HEAD"], headers: ["Content-Type"] }, exposeHeaders: ["ETag"] },
    ], "https://oitijjo-play.lovable.app")).toBe(true);
  });
});