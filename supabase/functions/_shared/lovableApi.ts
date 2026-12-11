export type LovableProject = {
  id: string;
  name: string;
  url?: string;
};

export class LovableApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

const LOVABLE_API_BASE = "https://api.lovable.dev/v1";

/**
 * Lovable REST API client. Runs only inside authenticated Edge Functions.
 * API keys are never logged and never leave the server.
 */
export async function listLovableProjects(apiKey: string): Promise<LovableProject[]> {
  const response = await fetch(`${LOVABLE_API_BASE}/projects`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(30000),
  });

  if (response.status === 401 || response.status === 403) {
    throw new LovableApiError("API key সঠিক নয় — Lovable-এ key যাচাই করে আবার দিন।", response.status);
  }
  if (response.status === 404) {
    throw new LovableApiError("Lovable API-তে প্রজেক্ট তালিকা পাওয়া যায়নি (404)।", response.status);
  }
  if (!response.ok) {
    throw new LovableApiError(`Lovable API থেকে উত্তর পাওয়া যায়নি (${response.status})।`, response.status);
  }

  const data = await response.json().catch(() => null) as unknown;
  const list = Array.isArray(data)
    ? data
    : (data && typeof data === "object" && Array.isArray((data as { projects?: unknown }).projects)
      ? (data as { projects: unknown[] }).projects
      : null);
  if (!list) throw new LovableApiError("Lovable API-র উত্তর বোঝা যায়নি।", 502);

  const projects: LovableProject[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id : "";
    const name = typeof record.name === "string" ? record.name : "";
    if (!id || !name) continue;
    const url = typeof record.url === "string"
      ? record.url
      : (typeof record.preview_url === "string" ? record.preview_url : undefined);
    projects.push({ id, name, url });
  }
  return projects;
}
