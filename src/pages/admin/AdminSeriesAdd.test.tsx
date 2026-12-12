import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import AdminSeriesAdd from "./AdminSeriesAdd";

// Radix Switch (home-banner toggle) needs ResizeObserver, absent in jsdom.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as typeof ResizeObserver;

vi.mock("react-router-dom", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

vi.mock("@/context/SeriesContext", () => ({
  useSeries: () => ({ addSeries: vi.fn() }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/components/admin/PosterUpload", () => ({ PosterUpload: () => null }));
vi.mock("@/components/admin/BengaliSummaryDraft", () => ({ default: () => null }));
vi.mock("@/components/admin/R2MoviePicker", () => ({ R2MoviePicker: () => null }));
vi.mock("@/components/admin/B2MoviePicker", () => ({ B2MoviePicker: () => null }));
vi.mock("@/components/admin/EpisodeR2Upload", () => ({ EpisodeR2Upload: () => null }));
vi.mock("@/components/admin/BulkEpisodeUpload", () => ({ BulkEpisodeUpload: () => null }));
vi.mock("@/components/admin/StorageUploadDialog", () => ({
  StorageUploadDialog: (props: { open: boolean; withGenre?: boolean }) =>
    props.open ? <div>storage-upload-dialog withGenre={String(Boolean(props.withGenre))}</div> : null,
}));

describe("AdminSeriesAdd content type", () => {
  it("series mode shows seasons/episodes and no movie upload", () => {
    render(<AdminSeriesAdd />);
    expect(screen.getByText("সিজন ও এপিসোড")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "মুভি আপলোড করুন" })).toBeNull();
  });

  it("movie mode hides season UI and uploads a standalone movie with genre", () => {
    render(<AdminSeriesAdd defaultType="movie" />);
    expect(screen.queryByText("সিজন ও এপিসোড")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "মুভি আপলোড করুন" }));
    expect(screen.getByText("storage-upload-dialog withGenre=true")).toBeTruthy();
  });

  it("toggling মুভি/সিরিজ switches the form", () => {
    render(<AdminSeriesAdd />);
    fireEvent.click(screen.getByRole("button", { name: "মুভি" }));
    expect(screen.queryByText("সিজন ও এপিসোড")).toBeNull();
    expect(screen.getByRole("button", { name: "মুভি আপলোড করুন" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "সিরিজ" }));
    expect(screen.getByText("সিজন ও এপিসোড")).toBeTruthy();
  });
});
