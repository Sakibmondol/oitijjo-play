import { describe, expect, it } from "vitest";
import {
  getCloudflareApiKeyEnvName,
  listCloudflareConnectionSlots,
  readCloudflareApiKey,
} from "../../supabase/functions/_shared/cloudflare-connector";

describe("Cloudflare connector slots", () => {
  it("maps the first and second linked accounts to their connector secret names", () => {
    expect(getCloudflareApiKeyEnvName(0)).toBe("CLOUDFLARE_API_KEY");
    expect(getCloudflareApiKeyEnvName(1)).toBe("CLOUDFLARE_API_KEY_1");
  });

  it("rejects invalid connector slots", () => {
    expect(getCloudflareApiKeyEnvName(-1)).toBeNull();
    expect(getCloudflareApiKeyEnvName(1.5)).toBeNull();
    expect(getCloudflareApiKeyEnvName(100)).toBeNull();
  });

  it("lists only configured slots and resolves the explicitly selected key", () => {
    const credentials = new Map([
      ["CLOUDFLARE_API_KEY", "first-test-key"],
      ["CLOUDFLARE_API_KEY_1", "second-test-key"],
    ]);
    const readEnv = (name: string) => credentials.get(name);

    expect(listCloudflareConnectionSlots(readEnv)).toEqual([0, 1]);
    expect(readCloudflareApiKey(1, readEnv)).toBe("second-test-key");
    expect(readCloudflareApiKey(2, readEnv)).toBeNull();
  });
});