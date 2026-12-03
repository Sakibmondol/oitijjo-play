import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/admin-auth", () => ({ adminAuth: {} }));
import { finishEpisodeUpload } from "./r2-episode-upload";

const file = new File([new Uint8Array(150)], "episode.mp4", { type: "video/mp4" });
const initial = { chunkSize: 64, partUrls: [1, 2, 3].map((partNumber) => ({ partNumber, url: `https://r2.test/${partNumber}` })) };

describe("direct R2 episode uploads", () => {
  it("returns the completed movie ID for the episode only after all three parts are saved", async () => {
    const invoke = vi.fn(async (body: Record<string, unknown>) => body.action === "upload-complete" ? { completed: true, movie: { id: "episode-movie" } } : {});
    const put = vi.fn(async () => "etag");
    expect(await finishEpisodeUpload("session", file, initial, new AbortController().signal, vi.fn(), { invoke, put })).toBe("episode-movie");
    expect(invoke.mock.calls.map(([body]) => body.action)).toEqual(["upload-part-saved", "upload-part-saved", "upload-part-saved", "upload-complete"]);
    expect(put.mock.calls).toHaveLength(3);
  });
  it("does not complete or link a failed upload", async () => {
    const invoke = vi.fn(async () => ({}));
    await expect(finishEpisodeUpload("session", file, initial, new AbortController().signal, vi.fn(), { invoke, put: vi.fn(async () => { throw new Error("network failed"); }) })).rejects.toThrow("network failed");
    expect(invoke).not.toHaveBeenCalled();
  });
  it("resumes without re-uploading server-confirmed parts", async () => {
    const invoke = vi.fn(async (body: Record<string, unknown>) => body.action === "upload-complete" ? { completed: true, movie: { id: "resumed-movie" } } : {});
    const put = vi.fn(async (_url: string, _blob: Blob) => "etag");
    const resumed = { ...initial, uploadedParts: [{ partNumber: 1, etag: "saved", size: 64 }] };
    expect(await finishEpisodeUpload("session", file, resumed, new AbortController().signal, vi.fn(), { invoke, put })).toBe("resumed-movie");
    expect(put.mock.calls).toHaveLength(2);
    expect(invoke.mock.calls[0]?.[0]).toMatchObject({ partNumber: 2, size: 64 });
  });
  it("rejects completion without a confirmed catalog ID", async () => {
    await expect(finishEpisodeUpload("session", file, initial, new AbortController().signal, vi.fn(), { invoke: vi.fn(async () => ({ completed: true })), put: vi.fn(async () => "etag") })).rejects.toThrow("নিশ্চিত উত্তর");
  });
});