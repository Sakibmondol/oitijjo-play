import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { seriesData as initialData, Series, Episode } from "@/data/series";

interface SeriesContextType {
  allSeries: Series[];
  addSeries: (series: Series) => void;
  deleteSeries: (id: string) => void;
  updateSeries: (id: string, updated: Partial<Series>) => void;
}

const STORAGE_KEY = "cinestream_series_data";

const loadFromStorage = (): Series[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error("Failed to load series from storage:", e);
  }
  return initialData;
};

const SeriesContext = createContext<SeriesContextType | undefined>(undefined);

export const SeriesProvider = ({ children }: { children: ReactNode }) => {
  const [allSeries, setAllSeries] = useState<Series[]>(loadFromStorage);

  // Persist to localStorage on every change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allSeries));
  }, [allSeries]);

  const addSeries = (series: Series) => {
    setAllSeries((prev) => [series, ...prev]);
  };

  const deleteSeries = (id: string) => {
    setAllSeries((prev) => prev.filter((s) => s.id !== id));
  };

  const updateSeries = (id: string, updated: Partial<Series>) => {
    setAllSeries((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updated } : s))
    );
  };

  return (
    <SeriesContext.Provider value={{ allSeries, addSeries, deleteSeries, updateSeries }}>
      {children}
    </SeriesContext.Provider>
  );
};

export const useSeries = () => {
  const ctx = useContext(SeriesContext);
  if (!ctx) throw new Error("useSeries must be used within SeriesProvider");
  return ctx;
};
