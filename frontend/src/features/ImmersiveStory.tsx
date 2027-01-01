import { ArrowDown, ArrowRight, CloudRain, ShieldCheck, ShieldX, Sparkles, Waves } from "lucide-react";
import {
  AgentPipelineLog,
  type AgentLogEntry,
  type AgentRunStatus,
} from "../components/AgentPipelineLog";
import { LiquidButton } from "../components/LiquidButton";
import { SideRevealPanel } from "../components/SideRevealPanel";
import type { QueryResponse, RiskLevel } from "../types/orca";

const VESSEL_OPTIONS = [
  { code: "country_boat", label: "Country Boat", demoScore: 25, demoLevel: "DO_NOT_VENTURE" as RiskLevel, limit: "1.5m" },
  { code: "motorized_fiber", label: "Motorized Fiber", demoScore: 54, demoLevel: "HIGH" as RiskLevel, limit: "2.2m" },
  { code: "mechanized_trawler", label: "Trawler", demoScore: 86, demoLevel: "LOW" as RiskLevel, limit: "3.5m" },
];

interface ImmersiveStoryProps {
  query: string;
  onQueryChange: (val: string) => void;
  vesselCode: string;
  onVesselChange: (code: string) => void;
  result: QueryResponse | null;
  loading: boolean;
  error: string | null;
  onAnalyze: () => void;
  onOpenAgents: () => void;
  agentStatuses: Record<string, AgentRunStatus>;
  agentLogs: AgentLogEntry[];
  pipelineRunning: boolean;
  onReplayPipeline: () => void;
}

export function ImmersiveStory({
  query,
  onQueryChange,
  vesselCode,
  onVesselChange,
  result,
  loading,
  error,
  onAnalyze,
  onOpenAgents,
  agentStatuses,
  agentLogs,
  pipelineRunning,
  onReplayPipeline,
}: ImmersiveStoryProps) {
  const selectedVessel = VESSEL_OPTIONS.find((v) => v.code === vesselCode) ?? VESSEL_OPTIONS[0];
  const topPfz = result?.pfz_candidates?.[0];
  const checks = result?.boundary_checks ?? [
    { zone_name: "Coringa Wildlife Sanctuary MPA", zone_type: "MPA", distance_nm: 3.4, buffer_nm: 3.0, is_violation: false },
    { zone_name: "Krishna Mangrove Protected Zone", zone_type: "MPA", distance_nm: 64.1, buffer_nm: 2.5, is_violation: false },
  ];

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] overflow-x-clip px-6 md:px-16">
      {/* Stage 0 — Minimal Full-Screen Hero */}
      <section className="flex min-h-screen flex-col justify-end pb-16 pt-28">
        <div className="max-w-2xl space-y-5">
          <LiquidButton className="px-3.5 py-1.5 text-xs font-semibold text-blue-200">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
            Ocean Reasoning with Collaborative Agents · CodeSpark India 2027
          </LiquidButton>

          <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-[64px]">
            Sail Smarter.
            <br />
            Know Every Wave
            <br />
            Before Dawn.
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-slate-300">
            Scroll through the voyage to see how six collaborative AI agents turn raw ocean
            telemetry into one clear sailing decision.
          </p>

          <div className="pt-2">
            <LiquidButton
              onClick={() => {
                document.getElementById("stage-planner")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="px-5 py-2.5 text-xs font-semibold text-white"
            >
              Scroll to Explore
              <ArrowDown className="h-3.5 w-3.5" />
            </LiquidButton>
          </div>
        </div>
      </section>

      {/* Stage 1 — Left Pop-In: Minimal Planner & Vessel Selector */}
      <section id="stage-planner" className="flex min-h-[78vh] items-center justify-start py-12">
        <SideRevealPanel from="left" className="w-full max-w-xl">
          <div className="rounded-[24px] border border-white/20 bg-[#070d18]/68 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-blue-300">
              01 · Planner Agent
            </p>
            <h2 className="font-display mb-4 text-2xl font-bold text-white">
              Ask Once. Select Your Vessel.
            </h2>

            <div className="mb-4 flex items-center gap-3 rounded-xl border border-white/15 bg-[#030712]/75 px-4 py-3 backdrop-blur-md">
              <Sparkles className="h-4 w-4 shrink-0 text-blue-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onAnalyze();
                }}
                placeholder="Is it safe tomorrow morning near Kakinada?"
                className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="mb-5 flex flex-wrap gap-2">
              {VESSEL_OPTIONS.map((v) => (
                <LiquidButton
                  key={v.code}
                  active={vesselCode === v.code}
                  onClick={() => onVesselChange(v.code)}
                  className="px-3.5 py-2 text-xs font-medium"
                >
                  {v.label}
                </LiquidButton>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">16.95°N, 82.25°E · 24h Window</span>
              <LiquidButton
                tone="primary"
                disabled={loading || query.trim().length < 3}
                onClick={onAnalyze}
                className="px-5 py-2.5 text-xs font-semibold"
              >
                {loading ? "Running 6 Agents..." : "Analyze Sea Conditions"}
                <ArrowRight className="h-3.5 w-3.5" />
              </LiquidButton>
            </div>
            {error && (
              <p className="mt-3 text-xs text-red-300">
                API Error: {error} (start FastAPI on localhost:8000 for live telemetry)
              </p>
            )}
          </div>
        </SideRevealPanel>
      </section>

      {/* Stage 2 — Right Pop-In: Weather & Ocean Intelligence */}
      <section className="flex min-h-[72vh] items-center justify-end py-12">
        <SideRevealPanel from="right" className="w-full max-w-md">
          <div className="rounded-[24px] border border-white/20 bg-[#070d18]/68 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-sky-300">
              02 · 03 · Parallel Marine Feeds
            </p>
            <h2 className="font-display mb-4 text-2xl font-bold text-white">
              Weather &amp; Fishing Zones
            </h2>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#030712]/70 px-4 py-3 backdrop-blur-md">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <CloudRain className="h-4 w-4 text-sky-400" />
                  Wave Limit ({selectedVessel.label})
                </span>
                <span className="font-semibold text-white">{selectedVessel.limit}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#030712]/70 px-4 py-3 backdrop-blur-md">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <Waves className="h-4 w-4 text-teal-400" />
                  Top PFZ Zone
                </span>
                <span className="font-semibold text-teal-300">
                  {topPfz ? `${topPfz.name} (${topPfz.suitability_score}/100)` : "East Shelf PFZ-1 (86/100)"}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Open-Meteo Marine forecasts are timestamp-aligned hour-by-hour, rejecting null
                readings before risk scoring.
              </p>
            </div>
          </div>
        </SideRevealPanel>
      </section>

      {/* Stage 3 — Left Pop-In: Deterministic Border Safety */}
      <section className="flex min-h-[72vh] items-center justify-start py-12">
        <SideRevealPanel from="left" className="w-full max-w-md">
          <div className="rounded-[24px] border border-white/20 bg-[#070d18]/68 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-indigo-300">
              04 · Geospatial Agent · Zero LLM
            </p>
            <h2 className="font-display mb-4 text-2xl font-bold text-white">
              Deterministic Border Math
            </h2>
            <div className="space-y-2.5 text-xs">
              {checks.slice(0, 3).map((b) => (
                <div
                  key={b.zone_name}
                  className="flex items-center justify-between rounded-xl border border-white/15 bg-[#030712]/70 px-3.5 py-2.5 backdrop-blur-md"
                >
                  <span className="inline-flex items-center gap-2 text-slate-200">
                    {b.is_violation ? (
                      <ShieldX className="h-4 w-4 text-red-400" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    )}
                    <span className="truncate">{b.zone_name}</span>
                  </span>
                  <span className={b.is_violation ? "font-semibold text-red-300" : "font-medium text-emerald-300"}>
                    {b.distance_nm} nm
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">
              Full recommended route checked against MPA &amp; EEZ polygons using Haversine +
              Shapely metric scaling.
            </p>
          </div>
        </SideRevealPanel>
      </section>

      {/* Stage 4 — Right Pop-In: Live 6-Agent Cards + Streaming Log */}
      <section className="flex min-h-[76vh] items-center justify-end py-12">
        <SideRevealPanel from="right" className="w-full max-w-2xl">
          <div className="rounded-[24px] border border-white/20 bg-[#070d18]/68 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.52)] backdrop-blur-2xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  01 → [02 · 03 · 04] → 05 → 06
                </p>
                <h2 className="font-display text-2xl font-bold text-white">
                  Six Agents Working in Sequence
                </h2>
              </div>
              <LiquidButton onClick={onOpenAgents} className="px-3 py-1.5 text-[11px] font-semibold">
                Architecture View
              </LiquidButton>
            </div>
            <AgentPipelineLog
              statuses={agentStatuses}
              logs={agentLogs}
              trace={result?.agent_trace}
              running={pipelineRunning}
              onReplay={onReplayPipeline}
              compact
            />
          </div>
        </SideRevealPanel>
      </section>
    </div>
  );
}
