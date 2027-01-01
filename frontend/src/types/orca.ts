// Mirrors locked contracts/openapi.json (Phase 4.4) 1:1

export type RiskLevel = "LOW" | "MODERATE" | "HIGH" | "DO_NOT_VENTURE";

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
}

export interface ReadyResponse {
  status: string;
  database: string;
}

export interface VesselProfile {
  id: number;
  code: string;
  name: string;
  max_safe_wave_m: number;
  max_caution_wave_m: number;
  max_safe_wind_kmh: number;
  max_caution_wind_kmh: number;
  max_range_nm: number;
  description: string;
}

export interface RestrictedZone {
  id: number;
  name: string;
  zone_type: string;
  buffer_nm: number;
  center_lat: number;
  center_lon: number;
  radius_nm: number;
  polygon_geojson: string;
}

export interface PFZSnapshot {
  id: number;
  name: string;
  region: string;
  lat: number;
  lon: number;
  sst_c: number;
  sst_gradient: number;
  chlorophyll_mg_m3: number;
  base_suitability_score: number;
  observed_at: string;
}

export interface PFZCandidate {
  name: string;
  lat: number;
  lon: number;
  suitability_score: number;
  sst_c: number;
  chlorophyll_mg_m3: number;
  distance_nm: number | null;
  bearing_deg: number | null;
}

export interface BoundaryCheck {
  zone_name: string;
  zone_type: string;
  distance_nm: number;
  buffer_nm: number;
  is_violation: boolean;
}

export interface RiskFactor {
  factor: string;
  contribution_pct: number;
  detail: string;
}

export interface HourlyRiskPoint {
  hour_offset: number;
  risk_score: number;
  risk_level: RiskLevel;
}

export interface Citation {
  source: string;
  timestamp: string;
  detail: string;
}

export interface AgentTraceStep {
  agent: string;
  status: string;
  duration_ms: number;
  output_summary: Record<string, unknown>;
}

export interface QueryRequest {
  query: string;
  lat: number;
  lon: number;
  vessel_code: string;
  time_window_hours: number;
  language: string;
}

export interface QueryResponse {
  query_id: number;
  verdict: string;
  risk_level: RiskLevel;
  safety_score: number;
  vessel_code: string;
  pfz_candidates: PFZCandidate[];
  boundary_checks: BoundaryCheck[];
  risk_factors: RiskFactor[];
  hourly_forecast: HourlyRiskPoint[];
  route_geojson: GeoJSON.FeatureCollection;
  citations: Citation[];
  agent_trace: AgentTraceStep[];
}

export interface QueryLogRead {
  id: number;
  query_text: string;
  vessel_code: string;
  lat: number;
  lon: number;
  language: string;
  verdict: string;
  risk_level: string;
  safety_score: number;
  created_at: string;
}
