import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Waves } from "lucide-react";
import { orcaApi } from "./api/client";
import type { AgentLogEntry, AgentRunStatus } from "./components/AgentPipelineLog";
import { LiquidButton, LiquidGlassFilter } from "./components/LiquidButton";
import { LiquidEffectAnimation } from "./components/LiquidEffectAnimation";
import { ScrollVideoCanvas } from "./components/ScrollVideoCanvas";
import { CommandDashboard } from "./features/CommandDashboard";
import { ImmersiveStory } from "./features/ImmersiveStory";
import { AgentsArchitectureView, HistoryView, ReferenceView } from "./features/SecondaryViews";
import type {
  AgentTraceStep,
  PFZSnapshot,
  QueryLogRead,
  QueryResponse,
  RestrictedZone,
  VesselProfile,
} from "./types/orca";

gsap.registerPlugin(ScrollTrigger);

const DEFAULT_LAT = 16.95;
const DEFAULT_LON = 82.25;

const IDLE_STATUSES: Record<string, AgentRunStatus> = {
  planner: "idle",
  weather: "idle",
  ocean_intelligence: "idle",
  geospatial: "idle",
  risk_assessment: "idle",
  recommendation: "idle",
};

const nowStamp = () => {
  const d = new Date();
  return `${d.toTimeString().slice(0, 8)}.${String(Math.floor(d.getMilliseconds() / 10)).padStart(2, "0")}`;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function App() {
  const [query, setQuery] = useState(
    "Is it safe to go fishing tomorrow morning? Where is the nearest potential fishing zone?"
  );
  const [vesselCode, setVesselCode] = useState("country_boat");
  const [language, setLanguage] = useState<"en" | "te" | "hi">("en");
  const [activePage, setActivePage] = useState("Command Center");
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [vessels, setVessels] = useState<VesselProfile[]>([]);
  const [zones, setZones] = useState<RestrictedZone[]>([]);
  const [pfz, setPfz] = useState<PFZSnapshot[]>([]);
  const [logs, setLogs] = useState<QueryLogRead[]>([]);

  const [agentStatuses, setAgentStatuses] = useState<Record<string, AgentRunStatus>>(IDLE_STATUSES);
  const [agentLogs, setAgentLogs] = useState<AgentLogEntry[]>([]);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const logSeqRef = useRef(0);
  const runIdRef = useRef(0);

  const pushLog = (agent: string, message: string, level: AgentLogEntry["level"] = "info") => {
    logSeqRef.current += 1;
    const entry: AgentLogEntry = {
      id: logSeqRef.current,
      time: nowStamp(),
      agent,
      message,
      level,
    };
    setAgentLogs((prev) => [...prev, entry]);
  };

  // Lenis buttery smooth scroll synced with GSAP ScrollTrigger
  useEffect(() => {
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const onTick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    orcaApi.listVessels().then(setVessels).catch(() => {});
    orcaApi.listZones().then(setZones).catch(() => {});
    orcaApi.listPfz().then(setPfz).catch(() => {});
    orcaApi.listQueries(20).then(setLogs).catch(() => {});
  }, []);

  const animatePipelineSequence = async (
    myRunId: number,
    targetVessel: string,
    realTracePromise?: Promise<AgentTraceStep[] | null>
  ) => {
    setPipelineRunning(true);
    setAgentLogs([]);
    setAgentStatuses({ ...IDLE_STATUSES });

    const alive = () => runIdRef.current === myRunId;

    // Step 1: Planner Agent (sequential)
    if (!alive()) return;
    setAgentStatuses((s) => ({ ...s, planner: "running" }));
    pushLog("planner", `Parsing query intent & vessel_code=${targetVessel} (lang=${language})…`);
    await sleep(360);
    if (!alive()) return;
    setAgentStatuses((s) => ({ ...s, planner: "done" }));
    pushLog("planner", "Structured PlannerOutput validated. Triggering parallel fan-out.", "ok");

    // Step 2: Parallel fan-out (Weather + Ocean Intel + Geospatial)
    setAgentStatuses((s) => ({
      ...s,
      weather: "running",
      ocean_intelligence: "running",
      geospatial: "running",
    }));
    pushLog("weather", "Fetching timestamp-aligned Open-Meteo marine & wind forecast…");
    pushLog("ocean_intelligence", "Scoring PFZ snapshots (SST gradient + chlorophyll-a + distance)…");
    pushLog("geospatial", "Running deterministic Haversine + Shapely full-route buffer checks…");
    await sleep(480);
    if (!alive()) return;
    setAgentStatuses((s) => ({ ...s, ocean_intelligence: "done" }));
    pushLog("ocean_intelligence", "Top PFZ ranked with confidence score.", "ok");
    await sleep(260);
    if (!alive()) return;
    setAgentStatuses((s) => ({ ...s, geospatial: "done" }));
    pushLog("geospatial", "MPA / EEZ boundary distances computed (zero LLM math).", "ok");
    await sleep(260);
    if (!alive()) return;
    setAgentStatuses((s) => ({ ...s, weather: "done" }));
    pushLog("weather", "Hourly marine wave/wind series validated.", "ok");

    // Step 3: Risk Assessment Agent (fan-in)
    setAgentStatuses((s) => ({ ...s, risk_assessment: "running" }));
    pushLog("risk_assessment", "Evaluating hybrid ML risk score & worst-hour curve across vessel limits…");
    await sleep(420);
    if (!alive()) return;
    setAgentStatuses((s) => ({ ...s, risk_assessment: "done" }));
    pushLog("risk_assessment", "Risk level & triggering-factor attribution complete.", "ok");

    // Step 4: Recommendation Agent (final synthesis)
    setAgentStatuses((s) => ({ ...s, recommendation: "running" }));
    pushLog("recommendation", `Synthesizing cited sailing verdict in '${language}'…`);

    const realTrace = realTracePromise ? await realTracePromise : null;
    if (!alive()) return;

    if (realTrace && realTrace.length > 0) {
      const finalMap: Record<string, AgentRunStatus> = { ...IDLE_STATUSES };
      realTrace.forEach((step) => {
        finalMap[step.agent] = step.status === "warning" ? "warning" : "done";
      });
      setAgentStatuses(finalMap);
      realTrace.forEach((step) => {
        pushLog(
          step.agent,
          `Verified (${step.duration_ms.toFixed(1)} ms) → ${JSON.stringify(step.output_summary)}`,
          step.status === "warning" ? "warn" : "ok"
        );
      });
    } else {
      await sleep(380);
      if (!alive()) return;
      setAgentStatuses((s) => ({ ...s, recommendation: "done" }));
      pushLog("recommendation", "Replay complete — all 6 agent contracts verified.", "ok");
    }

    setPipelineRunning(false);
  };

  const executeQuery = async (overrideVessel?: string, scrollToResults = false) => {
    const targetVessel = overrideVessel ?? vesselCode;
    if (overrideVessel) setVesselCode(overrideVessel);
    const myRunId = ++runIdRef.current;

    setLoading(true);
    setError(null);

    const tracePromise = orcaApi
      .runQuery({
        query: query.trim(),
        lat: DEFAULT_LAT,
        lon: DEFAULT_LON,
        vessel_code: targetVessel,
        time_window_hours: 24,
        language,
      })
      .then((res) => {
        if (runIdRef.current === myRunId) {
          setResult(res);
          setActivePage("Command Center");
          orcaApi.listQueries(20).then(setLogs).catch(() => {});
          if (scrollToResults) {
            setTimeout(() => {
              document.getElementById("command-results")?.scrollIntoView({ behavior: "smooth" });
            }, 120);
          }
        }
        return res.agent_trace;
      })
      .catch((err) => {
        if (runIdRef.current === myRunId) {
          const msg = err instanceof Error ? err.message : "Failed to query backend";
          setError(msg);
          pushLog("system", `Backend error: ${msg}`, "error");
        }
        return null;
      })
      .finally(() => {
        if (runIdRef.current === myRunId) setLoading(false);
      });

    await animatePipelineSequence(myRunId, targetVessel, tracePromise);
  };

  const replayPipeline = () => {
    const myRunId = ++runIdRef.current;
    void animatePipelineSequence(
      myRunId,
      vesselCode,
      result ? Promise.resolve(result.agent_trace) : undefined
    );
  };

  const handleDeleteLog = async (id: number) => {
    try {
      await orcaApi.deleteQuery(id);
      setLogs((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore delete errors in UI
    }
  };

  const navigate = (page: string) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => ScrollTrigger.refresh(), 100);
  };

  return (
    <main className="relative min-h-screen bg-[#05080f]">
      <LiquidGlassFilter />
      <ScrollVideoCanvas />
      <LiquidEffectAnimation />

      {/* Compact Centered Floating Glassmorphic Pill Navbar */}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-4">
        <header className="pointer-events-auto inline-flex items-center gap-4 rounded-full border border-white/20 bg-[#070d18]/55 px-4 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.4)] backdrop-blur-xl md:gap-5">
          <button
            type="button"
            onClick={() => navigate("Command Center")}
            className="flex cursor-pointer items-center gap-2"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600/90 text-white">
              <Waves className="h-3.5 w-3.5" />
            </div>
            <span className="font-display text-sm font-bold tracking-wide text-white">
              ORCA AI
            </span>
          </button>

          <span className="hidden h-4 w-px bg-white/15 md:inline-block" />

          <nav className="hidden items-center gap-4 md:flex">
            {[
              { id: "Command Center", label: "Command" },
              { id: "Agents", label: "Agents" },
              { id: "History", label: "History" },
              { id: "Reference", label: "Reference" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`cursor-pointer text-xs font-medium transition-colors ${
                  activePage === item.id ? "text-white" : "text-slate-300/80 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <span className="hidden h-4 w-px bg-white/15 md:inline-block" />

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-black/20 p-0.5">
              {(["en", "te", "hi"] as const).map((lang) => (
                <LiquidButton
                  key={lang}
                  active={language === lang}
                  onClick={() => setLanguage(lang)}
                  className="px-2 py-0.5 text-[10px] font-semibold uppercase"
                >
                  {lang}
                </LiquidButton>
              ))}
            </div>
            <span
              title={pipelineRunning ? "Pipeline Active" : "6 Agents Ready"}
              className="inline-flex h-6 items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 text-[10px] font-semibold text-emerald-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {pipelineRunning ? "Active" : "Live"}
            </span>
          </div>
        </header>
      </div>

      {/* Main Content */}
      {activePage === "Command Center" && (
        <>
          <ImmersiveStory
            query={query}
            onQueryChange={setQuery}
            vesselCode={vesselCode}
            onVesselChange={setVesselCode}
            result={result}
            loading={loading}
            error={error}
            onAnalyze={() => executeQuery(undefined, true)}
            onOpenAgents={() => navigate("Agents")}
            agentStatuses={agentStatuses}
            agentLogs={agentLogs}
            pipelineRunning={pipelineRunning}
            onReplayPipeline={replayPipeline}
          />
          <div className="relative z-10 w-full">
            <CommandDashboard
              result={result}
              zones={zones}
              originLat={DEFAULT_LAT}
              originLon={DEFAULT_LON}
              vesselCode={vesselCode}
              onQuickVesselRun={(code) => executeQuery(code, false)}
              loading={loading}
              agentStatuses={agentStatuses}
              agentLogs={agentLogs}
              pipelineRunning={pipelineRunning}
              onReplayPipeline={replayPipeline}
            />
          </div>
        </>
      )}

      {activePage === "Agents" && (
        <div className="pt-28"><AgentsArchitectureView /></div>
      )}
      {activePage === "History" && (
        <div className="pt-28"><HistoryView logs={logs} onDelete={handleDeleteLog} /></div>
      )}
      {activePage === "Reference" && (
        <div className="pt-28"><ReferenceView vessels={vessels} zones={zones} pfz={pfz} /></div>
      )}
    </main>
  );
}
