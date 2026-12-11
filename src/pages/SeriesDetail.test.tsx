import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SeriesDetail from "./SeriesDetail";
import type { Series } from "@/data/series";

const mockInvoke = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());

const makeEpisode = (number: number, title: string) => ({
  id: `ep-${number}`,
  number,
  title,
  duration: "20 min",
  thumbnail: "/thumb.jpg",
  isPremium: false,
  r2MovieId: `r2-${number}`,
});

const testSeries: Series = {
  id: "s1",
  title: "Test Series",
  description: "A test series.",
  thumbnail: "/thumb.jpg",
  genre: ["Action"],
  rating: 4.5,
  releaseDate: "2026-01-01",
  status: "Running",
  views: 1000,
  isTrending: false,
  seasons: [
    {
      id: "s1-1",
      number: 1,
      title: "সিজন ১",
      episodes: [makeEpisode(1, "Episode One"), makeEpisode(2, "Episode Two"), makeEpisode(3, "Episode Three")],
    },
  ],
};

vi.mock("react-router-dom", () => ({
  useParams: () => ({ id: "s1" }),
  useNavigate: () => mockNavigate,
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/context/SeriesContext", () => ({
  useSeries: () => ({ allSeries: [testSeries] }),
}));

vi.mock("@/hooks/usePremium", () => ({
  usePremium: () => ({ isPremium: true }),
}));

vi.mock("@/hooks/useWatchlist", () => ({
  useWatchlist: () => ({ isInWatchlist: () => false, toggleWatchlist: vi.fn() }),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/AdBanner", () => ({ default: () => null }));

describe("SeriesDetail episode selection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    mockInvoke.mockResolvedValue({ data: { url: "https://signed.example/ep.mp4", subtitleUrl: null }, error: null });
  });

  it("tapping number 2 plays episode 2 in the player", async () => {
    render(<SeriesDetail />);

    fireEvent.click(screen.getByRole("button", { name: "2" }));

    await waitFor(() => expect(screen.getByText("এখন চলছে: Episode Two")).toBeInTheDocument());
    expect(mockInvoke).toHaveBeenCalledWith(
      "r2-customer-playback",
      { body: { movieId: "r2-2", episodeId: "ep-2" } },
    );
  });

  it("tapping a list row plays that episode", async () => {
    render(<SeriesDetail />);

    fireEvent.click(screen.getByText("Episode Three"));

    await waitFor(() => expect(screen.getByText("এখন চলছে: Episode Three")).toBeInTheDocument());
    expect(mockInvoke).toHaveBeenCalledWith(
      "r2-customer-playback",
      { body: { movieId: "r2-3", episodeId: "ep-3" } },
    );
  });

  it("the featured card follows the tapped episode", async () => {
    render(<SeriesDetail />);

    fireEvent.click(screen.getByRole("button", { name: "3" }));

    await waitFor(() => expect(screen.getByText("এখন চলছে: Episode Three")).toBeInTheDocument());
    expect(screen.getByText("E03")).toBeInTheDocument();
  });
});
