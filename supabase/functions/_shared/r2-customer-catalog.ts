export type CustomerMovie = {
  id: string;
  title: string;
  description: string;
  poster_url: string;
  file_size: number;
  is_premium: boolean;
  uploaded_at: string;
};

export function toCustomerMovie(row: Record<string, unknown>): CustomerMovie {
  const fileSize = Number(row.file_size);
  return {
    id: typeof row.id === "string" ? row.id : "",
    title: typeof row.title === "string" ? row.title : "",
    description: typeof row.description === "string" ? row.description : "",
    poster_url: typeof row.poster_url === "string" ? row.poster_url : "",
    file_size: Number.isSafeInteger(fileSize) && fileSize >= 0 ? fileSize : 0,
    is_premium: row.is_premium === true,
    uploaded_at: typeof row.uploaded_at === "string" ? row.uploaded_at : "",
  };
}