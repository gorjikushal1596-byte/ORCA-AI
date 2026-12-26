# ORCA AI — Project Blueprint (SIH26176)

- **Hackathon:** CodeSpark India 2027 (KBN College, Jan 7–8, 2027)
- **Proposal Deadline:** December 31, 2026
- **Team:** Hyperparameter Hunters

## 1. Standout Features Mapped to Judging Value
1. **Contract-First 6-Agent Orchestration (LangGraph + Pydantic):** Strict JSON schemas between agents prevent hallucination cascades and prove true agentic AI over a basic LLM wrapper.
2. **100% Deterministic Geospatial Engine:** Haversine/Shapely computes nautical miles, bearing, and IMBL/EEZ/MPA buffer distances—never delegated to an LLM.
3. **Hybrid ML + Rules Risk Scoring:** Calibrated risk classification + 24–72h time-series safety curve with triggering-factor breakdown (e.g., wind gusts contributing 62% to a High Risk flag).
4. **Vessel-Size Selector:** Dynamically shifts safety thresholds (e.g., a 1.8m wave is *Go* for a mechanized trawler vs. *Do Not Venture* for a small country boat).
5. **Live Agent Reasoning Trace UI:** Interactive map + verdict card + collapsible trace showing Planner calling Weather, Ocean, Geospatial, and Risk agents.

## 2. Finalized Repository Structure
```text
D:\WORKSPACE\PROJECTS\ORCA AI\
├── backend/
│   ├── app/
│   │   ├── api/v1/          # /api/v1/query, /health, /ready
│   │   ├── core/            # Config, env settings, logging, exceptions
│   │   ├── db/              # SQLite / PostGIS connection & session
│   │   ├── models/          # ORM models (query logs, vessels, PFZ snapshots)
│   │   ├── schemas/         # Pydantic v2 contracts for all 6 agents
│   │   ├── services/
│   │   │   ├── ai/          # Stateless OpenRouter / Gemini LLM calls
│   │   │   └── agents/      # Stateful LangGraph 6-agent orchestration
│   │   ├── workers/         # Async data fetchers (if needed)
│   │   └── main.py
│   └── tests/               # pytest unit, API & agent schema tests
├── frontend/
│   ├── public/
│   └── src/
│       ├── api/             # Typed API client consuming locked openapi.json
│       ├── assets/
│       ├── components/
│       ├── features/        # Map, Verdict Card, Vessel Selector, Agent Trace
│       ├── hooks/
│       ├── pages/
│       ├── styles/
│       ├── types/
│       └── main.tsx
├── contracts/
│   └── openapi.json         # Locked single source of truth
├── docs/                    # Brief, Blueprint, NotebookLM, Canva, Flow scripts
├── automation/apps_script/  # Gmail -> Drive auto-ingestion
├── demo/                    # < 3:00 demo script & verification notes
├── .antigravityrules
├── .env.example
├── .gitignore
├── .dockerignore
└── README.md
```

## 3. Mind Map A — End-to-End Runtime Workflow
```mermaid
flowchart LR
    U[Fisherman Query + Vessel Type] --> P[Planner Agent]
    P --> W[Weather Agent: Open-Meteo Marine]
    P --> O[Ocean Intel Agent: SST / Chlorophyll / PFZ]
    P --> G[Geospatial Agent: Haversine / Shapely]
    W --> R[Risk Assessment Agent: Hybrid ML + Rules]
    O --> R
    G --> R
    R --> REC[Recommendation Agent]
    REC --> UI[Verdict + Map + Agent Reasoning Trace]
```

## 4. Mind Map B — Codebase & Tech Stack Hierarchy
```mermaid
flowchart TD
    ORCA[ORCA AI] --> BE[Backend: FastAPI + Pydantic + LangGraph]
    ORCA --> FE[Frontend: React 19 + Vite + TS + Tailwind + Leaflet]
    ORCA --> C[Contracts: openapi.json]
    BE --> AI[Stateless AI: OpenRouter / Gemini]
    BE --> AG[Stateful Agents: 6 Typed Nodes]
    BE --> GEO[Deterministic Geo: Haversine / Shapely]
    BE --> DB[SQLite / PostGIS]
```

## 5. NotebookLM One-Paste Prompt Pack
Create one isolated notebook named **`ORCA AI — CodeSpark India 2027`** and upload `PLAIN_LANGUAGE_BRIEF.md` + `PROJECT_BLUEPRINT.md`.

### (a) Plain-Language Research & Q&A Mastery
> Explain ORCA AI (SIH26176) to a non-technical judge in 60 seconds, then list the 5 toughest technical questions judges might ask about our 6-agent architecture, deterministic geospatial engine, and hybrid ML risk model—along with concise, evidence-based answers.

### (b) Video Overviews (3 Separate Prompts)
1. **Explainer Video Overview (7–10 min):**
   > Create a clear, engaging 7–10 minute explainer walking through the real-world fisherman's dilemma, how ORCA AI's 6 strictly typed agents collaborate in parallel via LangGraph, why our Geospatial Agent uses deterministic math instead of an LLM, and how the vessel-size selector changes safety verdicts.
2. **Short Video Overview (~60s):**
   > Create a punchy 60-second highlight reel showcasing ORCA AI: "One question, six specialized agents, zero guesswork." Emphasize live weather, PFZ discovery, deterministic border safety, and the vessel-size selector.
3. **Cinematic Video Overview:**
   > Tell a compelling, cinematic story starting with a fisherman deciding whether to sail before dawn, contrasting fragmented weather/satellite apps with ORCA AI's calm, unified multi-agent co-pilot guiding him safely to a Potential Fishing Zone.

### (c) Slide Decks (2 Separate Prompts)
1. **Detailed Deck:**
   > Generate a comprehensive technical & product slide deck for CodeSpark India 2027 covering: Problem Statement (SIH26176), 6-Agent Architecture, Deterministic vs. Agentic Split, Hybrid ML Risk Scoring, Vessel-Size Edge Case, Tech Stack, Live Agent Reasoning Trace, and Roadmap.
2. **Presenter Slides:**
   > Generate minimal visual-cue presenter slides (max 3 short bullets per slide) designed for a live 3-minute hackathon pitch by Team Hyperparameter Hunters.

### (d) Mind Maps (2 Separate Prompts)
1. **Mind Map A (Runtime Workflow):**
   > Map the complete runtime flow from a fisherman's multilingual query through the Planner Agent, parallel Weather/Ocean/Geospatial agents, Hybrid ML Risk Assessment Agent, Recommendation Agent, and final Map + Verdict + Reasoning Trace UI.
2. **Mind Map B (Codebase & Tech Hierarchy):**
   > Map the ORCA AI repository structure separating `backend/` (FastAPI, Pydantic schemas, stateless AI vs. stateful LangGraph agents, DB), `contracts/openapi.json`, `frontend/` (React 19, Vite, TypeScript, Leaflet), and deployment (Vercel + Render/Docker).
