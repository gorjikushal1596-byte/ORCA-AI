import { Trash2 } from "lucide-react";
import { MetalButton } from "../components/MetalButton";
import type { PFZSnapshot, QueryLogRead, RestrictedZone, VesselProfile } from "../types/orca";

export function AgentsArchitectureView() {
  const nodes = [
    { step: "01", title: "Planner Agent", kind: "Structured LLM", desc: "Parses multilingual query into lat/lon, time window, vessel code, and language." },
    { step: "02", title: "Weather Agent", kind: "Parallel · Live API", desc: "Fetches timestamp-aligned Open-Meteo marine & wind hourly forecasts (rejects null gaps)." },
    { step: "03", title: "Ocean Intel Agent", kind: "Parallel · Scoring", desc: "Scores Potential Fishing Zones combining SST gradient, chlorophyll-a, and proximity." },
    { step: "04", title: "Geospatial Agent", kind: "Parallel · 100% Deterministic", desc: "Computes exact nautical miles, bearing, and full-route MPA/EEZ polygon intersections." },
    { step: "05", title: "Risk Assessment Agent", kind: "Hybrid ML + Rules", desc: "Calibrated logistic scorer + vessel safety overrides + worst-hour forecast curve." },
    { step: "06", title: "Recommendation Agent", kind: "Cited Synthesis", desc: "Produces EN / TE / HI verdict with exact verified metrics and data source citations." },
  ];

  return (
    <section className="relative z-10 mx-auto max-w-[1440px] px-6 pb-20 pt-8 md:px-16">
      <h2 className="font-display mb-2 text-2xl font-bold text-white">6-Agent LangGraph Orchestration</h2>
      <p className="mb-6 text-sm text-slate-400">
        Strict Pydantic v2 JSON contracts prevent hallucination cascades across agents.
      </p>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {nodes.map((n) => (
          <div key={n.step} className="rounded-2xl border border-white/20 bg-[#070d18]/72 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-blue-400">{n.step}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                {n.kind}
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-white">{n.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{n.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HistoryView({
  logs,
  onDelete,
}: {
  logs: QueryLogRead[];
  onDelete: (id: number) => void;
}) {
  return (
    <section className="relative z-10 mx-auto max-w-[1440px] px-6 pb-20 pt-8 md:px-16">
      <h2 className="font-display mb-2 text-2xl font-bold text-white">Query History</h2>
      <p className="mb-6 text-sm text-slate-400">Saved runs persisted in SQLite (<code className="text-blue-300">GET /api/v1/queries</code>).</p>
      {logs.length === 0 ? (
        <div className="rounded-2xl border border-white/20 bg-[#070d18]/72 p-8 text-center text-sm text-slate-200 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
          No saved queries yet. Run an analysis in Command Center while the FastAPI backend is running.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/20 bg-[#070d18]/72 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
          <table className="w-full text-left text-xs text-slate-200">
            <thead className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Query</th>
                <th className="px-4 py-3">Vessel</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-mono text-slate-400">#{row.id}</td>
                  <td className="max-w-xs truncate px-4 py-3">{row.query_text}</td>
                  <td className="px-4 py-3">{row.vessel_code}</td>
                  <td className="px-4 py-3 font-semibold">{row.risk_level}</td>
                  <td className="px-4 py-3">{Math.round(row.safety_score)}/100</td>
                  <td className="px-4 py-3 text-right">
                    <MetalButton variant="error" onClick={() => onDelete(row.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </MetalButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ReferenceView({
  vessels,
  zones,
  pfz,
}: {
  vessels: VesselProfile[];
  zones: RestrictedZone[];
  pfz: PFZSnapshot[];
}) {
  return (
    <section className="relative z-10 mx-auto max-w-[1440px] space-y-8 px-6 pb-20 pt-8 md:px-16">
      <div>
        <h2 className="font-display mb-4 text-2xl font-bold text-white">Vessel Threshold Profiles</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {vessels.map((v) => (
            <div key={v.code} className="rounded-2xl border border-white/20 bg-[#070d18]/72 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
              <h3 className="font-display text-base font-bold text-white">{v.name}</h3>
              <p className="mt-1 text-xs text-slate-400">{v.description}</p>
              <div className="mt-4 space-y-1.5 text-xs text-slate-200">
                <div className="flex justify-between"><span>Safe / Caution Wave</span><span className="font-semibold text-blue-300">{v.max_safe_wave_m}m / {v.max_caution_wave_m}m</span></div>
                <div className="flex justify-between"><span>Safe / Caution Wind</span><span className="font-semibold text-blue-300">{v.max_safe_wind_kmh} / {v.max_caution_wind_kmh} km/h</span></div>
                <div className="flex justify-between"><span>Max Range</span><span className="font-semibold text-emerald-300">{v.max_range_nm} nm</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-white/20 bg-[#070d18]/72 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
          <h3 className="font-display mb-3 text-base font-bold text-white">Restricted Zones ({zones.length})</h3>
          <div className="space-y-2 text-xs text-slate-200">
            {zones.map((z) => (
              <div key={z.id} className="flex justify-between rounded-lg border border-white/15 bg-[#030712]/70 px-3 py-2">
                <span>{z.name}</span>
                <span className="text-amber-300">{z.zone_type} · {z.buffer_nm} nm</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-white/20 bg-[#070d18]/72 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
          <h3 className="font-display mb-3 text-base font-bold text-white">PFZ Snapshots ({pfz.length})</h3>
          <div className="space-y-2 text-xs text-slate-200">
            {pfz.map((p) => (
              <div key={p.id} className="flex justify-between rounded-lg border border-white/15 bg-[#030712]/70 px-3 py-2">
                <span>{p.name}</span>
                <span className="text-teal-300">{p.sst_c}°C · Chl {p.chlorophyll_mg_m3}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
