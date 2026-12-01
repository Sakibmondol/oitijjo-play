import { describe, expect, it } from "vitest";
import { toCustomerMovie } from "../../supabase/functions/_shared/r2-customer-catalog";

describe("customer R2 movie projection", () => {
  it("returns only display-safe movie fields and excludes storage locations and credentials", () => {
    const movie = toCustomerMovie({
      id: "movie-id",
      title: "Sample film",
      description: "A description",
      poster_url: "https://example.com/poster.jpg",
      file_size: 1024,
      is_premium: false,
      uploaded_at: "2026-12-01T00:00:00.000Z",
      bucket_name: "private-bucket",
      object_key: "videos/private-film.mp4",
      storage_connection_id: "private-connection",
      encrypted_credentials: "never-return-this",
    });

    expect(movie).toEqual({
      id: "movie-id",
      title: "Sample film",
      description: "A description",
      poster_url: "https://example.com/poster.jpg",
      file_size: 1024,
      is_premium: false,
      uploaded_at: "2026-12-01T00:00:00.000Z",
    });
    expect("object_key" in movie).toBe(false);
    expect("bucket_name" in movie).toBe(false);
    expect("encrypted_credentials" in movie).toBe(false);
  });
});