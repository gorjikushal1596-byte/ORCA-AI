import { useState } from "react";
import { ArrowRight, Sparkles, Waves } from "lucide-react";
import { LiquidButton } from "../components/LiquidButton";
import type { QueryResponse, RiskLevel } from "../types/orca";

const VESSEL_OPTIONS = [
  { code: "country_boat", label: "Small Country Boat", demoScore: 25, demoLevel: "DO_NOT_VENTURE" as RiskLevel, limit: "1.5m" },
  { code: "motorized_fiber", label: "Motorized Fiber", demoScore: 54, demoLevel: "HIGH" as RiskLevel, limit: "2.2m" },
  { code: "mechanized_trawler", label: "Mechanized Trawler", demoScore: 86, demoLevel: "LOW" as RiskLevel, limit: "3.5m" },
];

const PIPELINE_AGENTS = [
  { num: "01", name: "Planner", sub: "Intent & Vessel", color: "text-blue-400" },
  { num: "02", name: "Weather", sub: "Open-Meteo Marine", color: "text-sky-400" },
  { num: "03", name: "Ocean Intel", sub: "SST & PFZ Scoring", color: "text-teal-400" },
  { num: "04", name: "Geospatial", sub: "Haversine / Shapely", color: "text-indigo-400" },
  { num: "05", name: "Risk ML", sub: "24–72h Safety Curve", color: "text-amber-400" },
  { num: "06", name: "Advisor", sub: "EN · TE · HI Verdict", color: "text-emerald-400" },
];

const RISK_STYLES: Record<RiskLevel, string> = {
  LOW: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
  MODERATE: "border-amber-400/50 bg-amber-500/15 text-amber-300",
  HIGH: "border-orange-400/50 bg-orange-500/15 text-orange-300",
  DO_NOT_VENTURE: "border-red-400/55 bg-red-500/20 text-red-300",
};

interface HeroSectionProps {
  query: string;
  onQueryChange: (val: string) => void;
  vesselCode: string;
  onVesselChange: (code: string) => void;
  language: "en" | "te" | "hi";
  onLanguageChange: (lang: "en" | "te" | "hi") => void;
  result: QueryResponse | null;
  loading: boolean;
  error: string | null;
  onAnalyze: () => void;
  activePage: string;
  onNavigate: (page: string) => void;
}

export function HeroSection({
  query,
  onQueryChange,
  vesselCode,
  onVesselChange,
  language,
  onLanguageChange,
  result,
  loading,
  error,
  onAnalyze,
  activePage,
  onNavigate,
}: HeroSectionProps) {
  const [mode, setMode] = useState<"query" | "route">("query");
  const selectedVessel = VESSEL_OPTIONS.find((v) => v.code === vesselCode) ?? VESSEL_OPTIONS[0];

  const displayScore = result ? Math.round(result.safety_score) : selectedVessel.demoScore;
  const displayRisk: RiskLevel = result ? result.risk_level : selectedVessel.demoLevel;
  const topPfz = result?.pfz_candidates?.[0];
  const anyViolation = result?.boundary_checks?.some((b) => b.is_violation) ?? false;

  return (
    <section className="relative min-h-screen w-full overflow-hidden bg-[#05080f]">
      {/* Silent looping background video (audio track stripped + muted enforced) */}
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover"
      >
        <source src="/backgroundvideo.mp4" type="video/mp4" />
      </video>

      {/* Minimal neutral dark scrim + whisper of fluid blue ambience */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(5,8,15,0.86) 0%, rgba(7,11,18,0.56) 55%, rgba(5,8,15,0.42) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-64"
        style={{
          background: "linear-gradient(180deg, rgba(5,8,15,0) 0%, rgba(5,8,15,0.94) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-36 top-36 h-[640px] w-[640px] rounded-full bg-blue-700/[0.08] blur-[180px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-[42%] top-80 h-[440px] w-[440px] rounded-full bg-blue-500/[0.05] blur-[160px]"
      />

      {/* Content Layer */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1440px] flex-col justify-between px-6 py-6 md:px-16">
        {/* Floating Glass Navbar (no SIH26176 badge beside ORCA AI) */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 bg-[#070b12]/60 px-6 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Waves className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-wide text-white">
              ORCA AI
            </span>
          </div>

          <nav className="hidden items-center gap-7 md:flex">
            {["Command Center", "Agents", "History", "Reference"].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onNavigate(item)}
                className={`cursor-pointer text-sm font-medium transition-colors ${
                  activePage === item ? "font-semibold text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#030712]/45 p-1">
              {(["en", "te", "hi"] as const).map((lang) => (
                <LiquidButton
                  key={lang}
                  active={language === lang}
                  onClick={() => onLanguageChange(lang)}
                  className="px-2.5 py-1 text-[11px] font-semibold uppercase"
                >
                  {lang}
                </LiquidButton>
              ))}
            </div>
            <LiquidButton tone="success" className="px-3 py-1.5 text-xs font-semibold">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              6 Agents Ready
            </LiquidButton>
          </div>
        </header>

        {/* Hero Middle Split: Copy + Floating Verdict Preview Card */}
        <div className="my-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <LiquidButton className="px-3.5 py-1.5 text-xs font-semibold text-blue-200">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
              Ocean Reasoning with Collaborative Agents · CodeSpark India 2027
            </LiquidButton>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[58px]">
              Sail Smarter.
              <br />
              Know Every Wave
              <br />
              Before Dawn.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300 md:text-[17px]">
              Six strictly typed AI agents fuse live Open-Meteo marine forecasts, Potential
              Fishing Zones, deterministic border math, and vessel-size risk scoring into one
              verified sailing verdict.
            </p>
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-2xl border border-white/15 bg-[#080d16]/70 p-5 shadow-2xl backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-blue-300">
                  Kakinada Shelf · 24H
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${RISK_STYLES[displayRisk]}`}
                >
                  {displayRisk}
                </span>
              </div>

              <div className="mb-4 flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold text-white">{displayScore}</span>
                <span className="text-xs font-medium text-slate-400">
                  / 100 safety score · {selectedVessel.label}
                </span>
              </div>

              <div className="mb-3 h-px w-full bg-slate-800/80" />

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Wave Limit Check</span>
                  <span className={displayRisk === "DO_NOT_VENTURE" ? "font-semibold text-red-300" : "font-semibold text-slate-200"}>
                    {result?.risk_factors?.[0]?.detail ?? `1.8m (Limit: ${selectedVessel.limit})`}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Nearest PFZ Zone</span>
                  <span className="font-semibold text-blue-400">
                    {topPfz
                      ? `${topPfz.name} · ${topPfz.distance_nm ?? "—"} nm`
                      : "East Shelf · 18.9 nm"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">MPA Border Check</span>
                  <span className={anyViolation ? "font-semibold text-red-300" : "font-semibold text-emerald-300"}>
                    {anyViolation ? "Buffer Violation" : "Clear · 3.4 nm buffer"}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Bottom Stack: Two-Mode Marine Planner Card + 6 LiquidButton Agent Pills */}
        <div className="space-y-6">
          <div className="rounded-[22px] border border-white/15 bg-[#080d16]/72 p-5 shadow-2xl backdrop-blur-2xl md:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#030712]/45 p-1">
                <LiquidButton
                  active={mode === "query"}
                  onClick={() => setMode("query")}
                  className="px-3.5 py-1.5 text-xs font-semibold"
                >
                  Safety &amp; PFZ Query
                </LiquidButton>
                <LiquidButton
                  active={mode === "route"}
                  onClick={() => setMode("route")}
                  className="px-3.5 py-1.5 text-xs font-semibold"
                >
                  6-Agent Route Plan
                </LiquidButton>
              </div>
              <span className="text-xs font-medium text-blue-400">
                Contract Locked · OpenAPI 3.1 · 6 Typed Agents
              </span>
            </div>

            <div className="mb-4 flex items-center gap-3 rounded-xl border border-white/10 bg-[#030712]/70 px-4 py-3.5">
              <Sparkles className="h-5 w-5 shrink-0 text-blue-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onAnalyze();
                }}
                placeholder="Is it safe to go fishing tomorrow morning? Where is the nearest potential fishing zone?"
                className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none md:text-[15px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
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
                <LiquidButton className="px-3 py-2 text-xs font-medium text-slate-300">
                  16.95°N, 82.25°E · 24h
                </LiquidButton>
              </div>

              <LiquidButton
                tone="primary"
                disabled={loading || query.trim().length < 3}
                onClick={onAnalyze}
                className="px-6 py-2.5 text-sm font-semibold"
              >
                {loading ? "Running 6 Agents..." : "Analyze Sea Conditions"}
                <ArrowRight className="h-4 w-4" />
              </LiquidButton>
            </div>

            {error && (
              <p className="mt-3 text-xs text-red-300">
                API Error: {error} (ensure FastAPI backend is running on localhost:8000)
              </p>
            )}
            {result && (
              <p className="mt-3 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-slate-200">
                {result.verdict}
              </p>
            )}
          </div>

          {/* 6-Agent Pipeline LiquidButton Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {PIPELINE_AGENTS.map((agent) => (
              <LiquidButton
                key={agent.num}
                onClick={() => onNavigate("Agents")}
                className="w-full justify-start px-4 py-2.5 text-left"
              >
                <span className={`font-display text-xs font-bold ${agent.color}`}>
                  {agent.num}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="text-xs font-semibold text-white">{agent.name}</span>
                  <span className="text-[10px] font-normal text-slate-400">{agent.sub}</span>
                </span>
              </LiquidButton>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
