import { createContext, useContext, useState, ReactNode } from "react";
import { seriesData as initialData, Series, Episode } from "@/data/series";

interface SeriesContextType {
  allSeries: Series[];
  addSeries: (series: Series) => void;
  deleteSeries: (id: string) => void;
  updateSeries: (id: string, updated: Partial<Series>) => void;
}

const SeriesContext = createContext<SeriesContextType | undefined>(undefined);

export const SeriesProvider = ({ children }: { children: ReactNode }) => {
  const [allSeries, setAllSeries] = useState<Series[]>(initialData);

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
