import { describe, expect, it } from "vitest";
import { excludeEpisodeMovies, toCustomerMovie } from "../../supabase/functions/_shared/r2-customer-catalog";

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
      genre: null,
      uploaded_at: "2026-12-01T00:00:00.000Z",
    });
    expect("object_key" in movie).toBe(false);
    expect("bucket_name" in movie).toBe(false);
    expect("encrypted_credentials" in movie).toBe(false);
  });

  it("carries the admin-assigned genre, trimmed, or null when unassigned", () => {
    expect(toCustomerMovie({ id: "a", genre: " Action " }).genre).toBe("Action");
    expect(toCustomerMovie({ id: "b", genre: "  " }).genre).toBeNull();
    expect(toCustomerMovie({ id: "c", genre: null }).genre).toBeNull();
    expect(toCustomerMovie({ id: "d" }).genre).toBeNull();
  });
});
describe("customer movie listing separation", () => {
  it("keeps standalone movies and drops catalog items linked as series episodes", () => {
    const movies = [{ id: "movie-1" }, { id: "episode-file-1" }, { id: "movie-2" }, { id: "episode-file-2" }];
    expect(excludeEpisodeMovies(movies, ["episode-file-1", null, "episode-file-2", undefined, ""])).toEqual([
      { id: "movie-1" },
      { id: "movie-2" },
    ]);
  });

  it("returns the listing unchanged when no episodes are linked", () => {
    const movies = [{ id: "movie-1" }];
    expect(excludeEpisodeMovies(movies, [])).toEqual(movies);
    expect(excludeEpisodeMovies(movies, [null, undefined])).toEqual(movies);
  });
});
