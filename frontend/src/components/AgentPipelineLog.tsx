import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, Circle, Loader2, Play, Terminal } from "lucide-react";
import { LiquidButton } from "./LiquidButton";
import type { AgentTraceStep } from "../types/orca";

export type AgentRunStatus = "idle" | "running" | "done" | "warning";

export interface AgentLogEntry {
  id: number;
  time: string;
  agent: string;
  message: string;
  level: "info" | "ok" | "warn" | "error";
}

export const PIPELINE_META = [
  { key: "planner", num: "01", name: "Planner", phase: "Step 1 · Sequential", color: "text-blue-400" },
  { key: "weather", num: "02", name: "Weather", phase: "Step 2 · Parallel", color: "text-sky-400" },
  { key: "ocean_intelligence", num: "03", name: "Ocean Intel", phase: "Step 2 · Parallel", color: "text-teal-400" },
  { key: "geospatial", num: "04", name: "Geospatial", phase: "Step 2 · Parallel", color: "text-indigo-400" },
  { key: "risk_assessment", num: "05", name: "Risk ML", phase: "Step 3 · Fan-in", color: "text-amber-400" },
  { key: "recommendation", num: "06", name: "Advisor", phase: "Step 4 · Verdict", color: "text-emerald-400" },
] as const;

interface AgentPipelineLogProps {
  statuses: Record<string, AgentRunStatus>;
  logs: AgentLogEntry[];
  trace?: AgentTraceStep[];
  running: boolean;
  onReplay?: () => void;
  compact?: boolean;
}

export function AgentPipelineLog({
  statuses,
  logs,
  trace,
  running,
  onReplay,
  compact = false,
}: AgentPipelineLogProps) {
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [logs.length]);

  const durationByAgent = new Map<string, number>();
  trace?.forEach((t) => durationByAgent.set(t.agent, t.duration_ms));

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Terminal className="h-4 w-4 text-blue-400" />
          <span>Live 6-Agent Execution Pipeline</span>
          {running && (
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-400/40 bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              Running…
            </span>
          )}
        </div>
        {onReplay && (
          <LiquidButton
            disabled={running}
            onClick={onReplay}
            className="px-3 py-1 text-[11px] font-semibold"
          >
            <Play className="h-3 w-3" />
            Replay Pipeline
          </LiquidButton>
        )}
      </div>

      {/* Sequential / Parallel Agent Cards */}
      <div className={`grid gap-2.5 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"}`}>
        {PIPELINE_META.map((agent) => {
          const st = statuses[agent.key] ?? "idle";
          const ms = durationByAgent.get(agent.key);

          const cardStyle =
            st === "running"
              ? "border-blue-400/65 bg-blue-500/15 shadow-[0_0_22px_rgba(59,130,246,0.28)]"
              : st === "done"
                ? "border-emerald-400/40 bg-emerald-500/10"
                : st === "warning"
                  ? "border-amber-400/45 bg-amber-500/10"
                  : "border-white/15 bg-[#030712]/65 backdrop-blur-md";

          return (
            <div
              key={agent.key}
              className={`rounded-xl border p-3 transition-all duration-300 ${cardStyle}`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <span className={`font-display text-[11px] font-bold ${agent.color}`}>
                  {agent.num}
                </span>
                {st === "running" && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-300" />}
                {st === "done" && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                {st === "warning" && <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />}
                {st === "idle" && <Circle className="h-3 w-3 text-slate-600" />}
              </div>
              <p className="text-xs font-semibold text-white">{agent.name}</p>
              <p className="text-[10px] text-slate-400">{agent.phase}</p>
              <div className="mt-1.5 flex items-center justify-between text-[10px]">
                <span
                  className={
                    st === "running"
                      ? "font-semibold text-blue-300"
                      : st === "done"
                        ? "font-medium text-emerald-300"
                        : st === "warning"
                          ? "font-medium text-amber-300"
                          : "text-slate-500"
                  }
                >
                  {st === "running"
                    ? "Active"
                    : st === "done"
                      ? "Completed"
                      : st === "warning"
                        ? "Fallback"
                        : "Queued"}
                </span>
                {ms !== undefined && st !== "running" && st !== "idle" && (
                  <span className="font-mono text-slate-400">{ms.toFixed(0)}ms</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Streaming Console Log View */}
      <div
        className={`overflow-y-auto rounded-xl border border-white/15 bg-[#02050b]/82 p-3 font-mono text-[11px] leading-relaxed backdrop-blur-md ${
          compact ? "max-h-40" : "max-h-52"
        }`}
      >
        {logs.length === 0 ? (
          <p className="text-slate-500">
            Waiting for query… Click &quot;Analyze Sea Conditions&quot; or &quot;Replay Pipeline&quot; to watch all 6 agents stream in order.
          </p>
        ) : (
          <div className="space-y-1">
            {logs.map((entry) => {
              const lvlClass =
                entry.level === "ok"
                  ? "text-emerald-300"
                  : entry.level === "warn"
                    ? "text-amber-300"
                    : entry.level === "error"
                      ? "text-red-300"
                      : "text-blue-200";
              return (
                <div key={entry.id} className="flex gap-2">
                  <span className="shrink-0 text-slate-500">[{entry.time}]</span>
                  <span className={`shrink-0 font-semibold uppercase ${lvlClass}`}>
                    [{entry.agent}]
                  </span>
                  <span className="text-slate-200">{entry.message}</span>
                </div>
              );
            })}
            <div ref={logEndRef} />
          </div>
        )}
      </div>
    </div>
  );
}
