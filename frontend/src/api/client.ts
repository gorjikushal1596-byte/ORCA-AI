import type {
  HealthResponse,
  PFZSnapshot,
  QueryLogRead,
  QueryRequest,
  QueryResponse,
  ReadyResponse,
  RestrictedZone,
  VesselProfile,
} from "../types/orca";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = (await res.json()) as { detail?: string };
      if (err.detail) detail = err.detail;
    } catch {
      // keep default status text
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const orcaApi = {
  health: () => requestJson<HealthResponse>("/health"),
  ready: () => requestJson<ReadyResponse>("/ready"),
  listVessels: () => requestJson<VesselProfile[]>(`${API_BASE}/vessels`),
  listZones: () => requestJson<RestrictedZone[]>(`${API_BASE}/zones`),
  listPfz: () => requestJson<PFZSnapshot[]>(`${API_BASE}/pfz`),
  runQuery: (payload: QueryRequest) =>
    requestJson<QueryResponse>(`${API_BASE}/query`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listQueries: (limit = 20) =>
    requestJson<QueryLogRead[]>(`${API_BASE}/queries?limit=${limit}`),
  getQuery: (id: number) =>
    requestJson<QueryLogRead>(`${API_BASE}/queries/${id}`),
  deleteQuery: (id: number) =>
    requestJson<void>(`${API_BASE}/queries/${id}`, { method: "DELETE" }),
};
