import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Compass,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import {
  AgentPipelineLog,
  type AgentLogEntry,
  type AgentRunStatus,
} from "../components/AgentPipelineLog";
import { LiquidButton } from "../components/LiquidButton";
import { MetalButton } from "../components/MetalButton";
import type { QueryResponse, RestrictedZone, RiskLevel } from "../types/orca";
import { MarineMap } from "./MarineMap";

const RISK_META: Record<
  RiskLevel,
  { badge: string; metal: "success" | "gold" | "bronze" | "error"; label: string }
> = {
  LOW: { badge: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300", metal: "success", label: "Safe to Sail" },
  MODERATE: { badge: "border-amber-400/50 bg-amber-500/15 text-amber-300", metal: "gold", label: "Sail with Caution" },
  HIGH: { badge: "border-orange-400/50 bg-orange-500/15 text-orange-300", metal: "bronze", label: "High Risk" },
  DO_NOT_VENTURE: { badge: "border-red-400/55 bg-red-500/20 text-red-300", metal: "error", label: "Do Not Venture" },
};

const DEMO_FALLBACK: QueryResponse = {
  query_id: 0,
  verdict:
    "Sample preview — click 'Analyze Sea Conditions' above to execute all 6 LangGraph agents live against FastAPI + Open-Meteo Marine.",
  risk_level: "DO_NOT_VENTURE",
  safety_score: 25,
  vessel_code: "country_boat",
  pfz_candidates: [
    { name: "Kakinada East Shelf PFZ-1", lat: 16.96, lon: 82.58, suitability_score: 86, sst_c: 27.8, chlorophyll_mg_m3: 1.45, distance_nm: 18.9, bearing_deg: 88.2 },
    { name: "Visakhapatnam South Front PFZ-2", lat: 17.48, lon: 83.46, suitability_score: 79.5, sst_c: 27.4, chlorophyll_mg_m3: 1.18, distance_nm: 76.2, bearing_deg: 65.0 },
    { name: "Machilipatnam Outer Edge PFZ-3", lat: 16.12, lon: 81.48, suitability_score: 82, sst_c: 28.1, chlorophyll_mg_m3: 1.32, distance_nm: 66.8, bearing_deg: 221.4 },
  ],
  boundary_checks: [
    { zone_name: "Coringa Wildlife Sanctuary MPA Buffer", zone_type: "MPA", distance_nm: 3.4, buffer_nm: 3.0, is_violation: false },
    { zone_name: "Krishna Mangrove Protected Zone", zone_type: "MPA", distance_nm: 64.1, buffer_nm: 2.5, is_violation: false },
    { zone_name: "Bay of Bengal Offshore EEZ Limit", zone_type: "EEZ", distance_nm: 168.4, buffer_nm: 10.0, is_violation: false },
  ],
  risk_factors: [
    { factor: "Wave Height vs Vessel Limit", contribution_pct: 52.4, detail: "1.80m vs safe 1.0m" },
    { factor: "Wind Speed vs Vessel Limit", contribution_pct: 28.6, detail: "26.0 km/h vs safe 22 km/h" },
    { factor: "Swell Steepness", contribution_pct: 12.2, detail: "Period 7.0s" },
    { factor: "Geospatial & Range Check", contribution_pct: 6.8, detail: "Restricted zone buffer / range check" },
  ],
  hourly_forecast: Array.from({ length: 24 }, (_, i) => ({
    hour_offset: i,
    risk_score: Math.round(58 + 20 * Math.sin(i / 4) + (i > 10 && i < 16 ? 12 : 0)),
    risk_level: i > 8 && i < 17 ? "DO_NOT_VENTURE" : "HIGH",
  })),
  route_geojson: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "LineString", coordinates: [[82.25, 16.95], [82.58, 16.96]] },
        properties: { role: "recommended_route" },
      },
    ],
  },
  citations: [
    { source: "orca-preview-placeholder", timestamp: "2026-12-27T07:00:00Z", detail: "Run a live query to inspect Open-Meteo & LangGraph telemetry." },
  ],
  agent_trace: [
    { agent: "planner", status: "ok", duration_ms: 0.4, output_summary: { intent: "safety_and_pfz", vessel_code: "country_boat" } },
    { agent: "weather", status: "ok", duration_ms: 312.5, output_summary: { wave_height_m: 1.8, wind_kmh: 26.0, swell_period_s: 7.0 } },
    { agent: "ocean_intelligence", status: "ok", duration_ms: 1.2, output_summary: { top_zone_name: "Kakinada East Shelf PFZ-1", confidence: 0.86 } },
    { agent: "geospatial", status: "ok", duration_ms: 2.1, output_summary: { engine: "haversine-shapely", zone_violations: 0 } },
    { agent: "risk_assessment", status: "ok", duration_ms: 0.8, output_summary: { risk_level: "DO_NOT_VENTURE", safety_score: 25 } },
    { agent: "recommendation", status: "ok", duration_ms: 480.2, output_summary: { language: "en", citation_count: 3 } },
  ],
};

interface CommandDashboardProps {
  result: QueryResponse | null;
  zones: RestrictedZone[];
  originLat: number;
  originLon: number;
  vesselCode: string;
  onQuickVesselRun: (code: string) => void;
  loading: boolean;
  agentStatuses: Record<string, AgentRunStatus>;
  agentLogs: AgentLogEntry[];
  pipelineRunning: boolean;
  onReplayPipeline: () => void;
}

export function CommandDashboard({
  result,
  zones,
  originLat,
  originLon,
  vesselCode,
  onQuickVesselRun,
  loading,
  agentStatuses,
  agentLogs,
  pipelineRunning,
  onReplayPipeline,
}: CommandDashboardProps) {
  const [expandedAgent, setExpandedAgent] = useState<string | null>("risk_assessment");
  const data = result ?? DEMO_FALLBACK;
  const meta = RISK_META[data.risk_level];
  const isFallbackWeather = data.citations.some((c) => c.source === "open-meteo-fallback");

  return (
    <section
      id="command-results"
      className="relative z-10 mx-auto w-full max-w-[1320px] space-y-6 px-6 pb-24 pt-12 md:px-10"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-300">
            Command Center · Results View
          </p>
          <h2 className="font-display text-2xl font-bold text-white md:text-3xl">
            Live Marine Decision Dashboard
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { code: "country_boat", label: "Country Boat" },
            { code: "motorized_fiber", label: "Motorized Fiber" },
            { code: "mechanized_trawler", label: "Trawler" },
          ].map((v) => (
            <MetalButton
              key={v.code}
              variant={vesselCode === v.code ? "primary" : "default"}
              disabled={loading}
              onClick={() => onQuickVesselRun(v.code)}
            >
              {v.label}
            </MetalButton>
          ))}
        </div>
      </div>

      {/* Fallback Weather Safety Banner */}
      {isFallbackWeather && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 backdrop-blur-md">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Live Open-Meteo marine telemetry was unavailable for this query. Conservative fallback
            risk guard is active — verify IMD/Coast Guard advisories before sailing.
          </span>
        </div>
      )}

      {/* Top Row: Verdict Card + Interactive Leaflet Map */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-[22px] border border-white/20 bg-[#070d18]/74 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Compass className="h-4 w-4 text-blue-400" />
                {originLat.toFixed(2)}°N, {originLon.toFixed(2)}°E
              </span>
              <span className={`rounded-full border px-3 py-1 text-[10px] font-bold ${meta.badge}`}>
                {data.risk_level} · {meta.label}
              </span>
            </div>

            <div className="mb-3 flex items-baseline gap-2.5">
              <span className="font-display text-5xl font-bold text-white">
                {Math.round(data.safety_score)}
              </span>
              <span className="text-sm text-slate-400">/ 100 Safety Score</span>
            </div>

            <p className="mb-5 text-sm leading-relaxed text-slate-200">{data.verdict}</p>

            {/* Boundary Checks */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Deterministic Border Checks (Haversine / Shapely)
              </p>
              <div className="grid gap-2">
                {data.boundary_checks.map((b) => (
                  <div
                    key={b.zone_name}
                    className="flex items-center justify-between rounded-xl border border-white/15 bg-[#030712]/70 px-3.5 py-2 text-xs backdrop-blur-md"
                  >
                    <span className="inline-flex items-center gap-2 text-slate-200">
                      {b.is_violation ? (
                        <ShieldX className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      <span className="truncate">{b.zone_name}</span>
                    </span>
                    <span className={b.is_violation ? "font-semibold text-red-300" : "font-medium text-emerald-300"}>
                      {b.distance_nm} nm
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-white/10 pt-3">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Verified Citations
            </p>
            <div className="flex flex-wrap gap-2">
              {data.citations.map((c, idx) => (
                <LiquidButton key={`${c.source}-${idx}`} className="px-3 py-1 text-[10px] text-slate-300">
                  {c.source}
                </LiquidButton>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-[22px] border border-white/20 bg-[#070d18]/74 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white">
              Interactive Marine Map &amp; PFZ Route
            </h3>
            <span className="text-[11px] text-slate-400">
              {data.pfz_candidates[0]
                ? `Top PFZ: ${data.pfz_candidates[0].name} (${data.pfz_candidates[0].suitability_score}/100)`
                : "No PFZ target"}
            </span>
          </div>
          <MarineMap
            originLat={originLat}
            originLon={originLon}
            pfzCandidates={data.pfz_candidates}
            routeGeoJson={data.route_geojson}
            zones={zones}
            boundaryChecks={data.boundary_checks}
          />
        </div>
      </div>

      {/* Middle Row: 24-72h Risk Curve + Triggering Factors */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[22px] border border-white/20 bg-[#070d18]/74 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:col-span-7">
          <h3 className="font-display mb-1 text-sm font-bold text-white">
            Hourly Risk Score Curve (Next {data.hourly_forecast.length}h)
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Higher values indicate rougher conditions relative to the selected vessel profile.
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.hourly_forecast}>
                <defs>
                  <linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="hour_offset"
                  stroke="#e2e8f0"
                  fontSize={11}
                  tickFormatter={(v) => `+${v}h`}
                />
                <YAxis stroke="#e2e8f0" fontSize={11} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#080d16",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="risk_score"
                  stroke="#60a5fa"
                  strokeWidth={2}
                  fill="url(#riskFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[22px] border border-white/20 bg-[#070d18]/74 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:col-span-5">
          <h3 className="font-display mb-1 text-sm font-bold text-white">
            Risk Factor Attribution
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Exact contribution (%) from our hybrid ML + vessel-threshold risk engine.
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.risk_factors} layout="vertical" margin={{ left: 8, right: 16 }}>
                <XAxis type="number" stroke="#e2e8f0" fontSize={11} domain={[0, 100]} unit="%" />
                <YAxis
                  type="category"
                  dataKey="factor"
                  stroke="#f1f5f9"
                  fontSize={11}
                  width={145}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#080d16",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="contribution_pct" fill="#3b82f6" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Live Sequential Agent Cards + Log Console + Collapsible JSON Trace */}
      <div className="space-y-6 rounded-[22px] border border-white/20 bg-[#070d18]/74 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
        <AgentPipelineLog
          statuses={agentStatuses}
          logs={agentLogs}
          trace={data.agent_trace}
          running={pipelineRunning}
          onReplay={onReplayPipeline}
        />

        <div className="border-t border-white/10 pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Agent Reasoning Trace ({data.agent_trace.length} Agents)
              </h3>
              <p className="text-xs text-slate-400">
                Auditable JSON contract output for every LangGraph node.
              </p>
            </div>
            {!result && (
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-medium text-slate-300">
                Preview Data
              </span>
            )}
          </div>

          <div className="space-y-2.5">
          {data.agent_trace.map((step) => {
            const isOpen = expandedAgent === step.agent;
            return (
              <div
                key={step.agent}
                className="overflow-hidden rounded-xl border border-white/15 bg-[#030712]/70 backdrop-blur-md"
              >
                <button
                  type="button"
                  onClick={() => setExpandedAgent(isOpen ? null : step.agent)}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
                >
                  <span className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-blue-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    )}
                    <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
                      {step.agent.replace("_", " ")}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        step.status === "ok"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {step.status}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">{step.duration_ms.toFixed(1)} ms</span>
                </button>
                {isOpen && (
                  <pre className="overflow-x-auto border-t border-white/10 bg-black/40 p-4 text-[11px] text-blue-200">
                    {JSON.stringify(step.output_summary, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </section>
  );
}
