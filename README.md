# ORCA AI — Ocean Reasoning with Collaborative Agents

**Hackathon:** CodeSpark India 2027 (KBN College, Jan 7–8, 2027)  
**Problem Statement:** SIH26176 — Marine Ecosystem Reasoning with Collaborative Agents  
**Team:** Hyperparameter Hunters  
**Proposal Deadline:** December 31, 2026

## Overview
ORCA AI is a contract-first, multi-agent marine decision support system that turns fragmented marine weather forecasts, ocean conditions (SST, chlorophyll, PFZ), geospatial boundaries (IMBL, EEZ, MPAs), and vessel-specific safety thresholds into a single actionable fishing verdict with an auditable **Agent Reasoning Trace**.

## The 6 Strictly Typed Agents
1. **Planner Agent** — Parses multilingual queries into structured intent (`location`, `time_window`, `vessel_type`, `language`).
2. **Weather Agent** — Queries Open-Meteo Marine & Weather APIs for wave height, wind speed, swell period, and alerts.
3. **Ocean Intelligence Agent** — Scores Potential Fishing Zones (PFZ) using SST gradients, chlorophyll-a, and proximity.
4. **Geospatial Agent (100% Deterministic)** — Computes nautical distance, bearing, and IMBL/EEZ/MPA buffer zones using Haversine/Shapely (never an LLM).
5. **Risk Assessment Agent (Hybrid ML + Rules)** — Outputs `LOW / MODERATE / HIGH / DO_NOT_VENTURE` adjusted by vessel size (small country boat vs. mechanized trawler) with triggering-factor breakdown.
6. **Recommendation Agent** — Synthesizes verified JSON outputs into a concise, cited verdict in the user's language.

## Repository Structure
- `backend/` — Python / FastAPI backend (agents, AI services, DB, tests)
- `frontend/` — React 19 + Vite + TypeScript + Tailwind + Leaflet UI
- `contracts/` — Locked OpenAPI contract (`openapi.json`)
- `docs/` — Plain-language brief, blueprint, NotebookLM pack, Canva deck brief, Google Flow script
- `automation/apps_script/` — Gmail → Drive auto-ingestion Apps Script
- `demo/` — `< 3:00` demo script and verification notes

## Quick Start
Backend and frontend will be built in **Phase 4** (strict backend-first, contract-locked sequence).
