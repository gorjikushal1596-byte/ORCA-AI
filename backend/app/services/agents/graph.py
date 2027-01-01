import operator
import time
from datetime import datetime, timezone
from typing import Annotated, Any, TypedDict

from langgraph.graph import END, START, StateGraph

from app.schemas.agents import (
    AgentTraceStep,
    Citation,
    GeospatialOutput,
    OceanIntelligenceOutput,
    PlannerOutput,
    RecommendationOutput,
    RiskAssessmentOutput,
    WeatherOutput,
)
from app.services.ai.geo_tool import evaluate_geospatial
from app.services.ai.llm_client import call_structured_llm
from app.services.ai.ocean_tool import score_pfz_candidates
from app.services.ai.risk_tool import assess_marine_risk
from app.services.ai.weather_tool import fetch_marine_weather


class OrcaGraphState(TypedDict):
    query: str
    lat: float
    lon: float
    vessel_code: str
    time_window_hours: int
    language: str
    vessel: Any
    zones: list[Any]
    pfz_snapshots: list[Any]
    use_llm: bool

    planner: PlannerOutput | None
    weather: WeatherOutput | None
    weather_series: list[dict[str, float]]
    ocean: OceanIntelligenceOutput | None
    geospatial: GeospatialOutput | None
    route_geojson: dict[str, Any]
    risk: RiskAssessmentOutput | None
    recommendation: RecommendationOutput | None
    trace: Annotated[list[AgentTraceStep], operator.add]


def _planner_node(state: OrcaGraphState) -> dict[str, Any]:
    t0 = time.perf_counter()
    q_lower = state["query"].lower()
    intent = "safety_check" if ("safe" in q_lower and "zone" not in q_lower) else "safety_and_pfz"

    plan = PlannerOutput(
        intent=intent,
        lat=state["lat"],
        lon=state["lon"],
        time_window_hours=state["time_window_hours"],
        vessel_code=state["vessel_code"],
        language=state["language"],
    )
    ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "planner": plan,
        "trace": [
            AgentTraceStep(
                agent="planner",
                status="ok",
                duration_ms=ms,
                output_summary=plan.model_dump(),
            )
        ],
    }


def _weather_node(state: OrcaGraphState) -> dict[str, Any]:
    t0 = time.perf_counter()
    plan = state["planner"]
    assert plan is not None
    weather, series = fetch_marine_weather(plan.lat, plan.lon, plan.time_window_hours)
    ms = round((time.perf_counter() - t0) * 1000, 2)
    status = "warning" if weather.source == "open-meteo-fallback" else "ok"
    return {
        "weather": weather,
        "weather_series": series,
        "trace": [
            AgentTraceStep(
                agent="weather",
                status=status,
                duration_ms=ms,
                output_summary={
                    "wave_height_m": weather.wave_height_m,
                    "wind_kmh": weather.wind_kmh,
                    "swell_period_s": weather.swell_period_s,
                    "source": weather.source,
                },
            )
        ],
    }


def _ocean_node(state: OrcaGraphState) -> dict[str, Any]:
    t0 = time.perf_counter()
    plan = state["planner"]
    vessel = state["vessel"]
    assert plan is not None
    ocean = score_pfz_candidates(
        origin_lat=plan.lat,
        origin_lon=plan.lon,
        snapshots=state["pfz_snapshots"],
        max_range_nm=vessel.max_range_nm,
    )
    ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "ocean": ocean,
        "trace": [
            AgentTraceStep(
                agent="ocean_intelligence",
                status="ok",
                duration_ms=ms,
                output_summary={
                    "top_zone_name": ocean.top_zone_name,
                    "confidence": ocean.confidence,
                    "candidate_count": len(ocean.candidates),
                },
            )
        ],
    }


def _geospatial_node(state: OrcaGraphState) -> dict[str, Any]:
    t0 = time.perf_counter()
    plan = state["planner"]
    vessel = state["vessel"]
    assert plan is not None
    # Rank PFZ snapshots locally so geospatial runs fully in parallel with ocean & weather
    ocean_preview = score_pfz_candidates(
        origin_lat=plan.lat,
        origin_lon=plan.lon,
        snapshots=state["pfz_snapshots"],
        max_range_nm=vessel.max_range_nm,
    )
    geo, route_geojson = evaluate_geospatial(
        origin_lat=plan.lat,
        origin_lon=plan.lon,
        candidates=ocean_preview.candidates,
        zones=state["zones"],
        max_range_nm=vessel.max_range_nm,
    )
    ms = round((time.perf_counter() - t0) * 1000, 2)
    violations = sum(1 for b in geo.boundary_checks if b.is_violation)
    return {
        "geospatial": geo,
        "route_geojson": route_geojson,
        "trace": [
            AgentTraceStep(
                agent="geospatial",
                status="warning" if violations > 0 or not geo.within_vessel_range else "ok",
                duration_ms=ms,
                output_summary={
                    "nearest_pfz_distance_nm": geo.nearest_pfz_distance_nm,
                    "nearest_pfz_bearing_deg": geo.nearest_pfz_bearing_deg,
                    "within_vessel_range": geo.within_vessel_range,
                    "zone_violations": violations,
                    "engine": geo.deterministic_engine,
                },
            )
        ],
    }


def _risk_node(state: OrcaGraphState) -> dict[str, Any]:
    t0 = time.perf_counter()
    weather = state["weather"]
    geo = state["geospatial"]
    vessel = state["vessel"]
    assert weather is not None and geo is not None

    risk = assess_marine_risk(
        weather=weather,
        hourly_series=state["weather_series"],
        geo=geo,
        vessel=vessel,
    )
    ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "risk": risk,
        "trace": [
            AgentTraceStep(
                agent="risk_assessment",
                status="ok",
                duration_ms=ms,
                output_summary={
                    "risk_level": risk.risk_level.value,
                    "safety_score": risk.safety_score,
                    "top_factor": risk.triggering_factors[0].factor if risk.triggering_factors else None,
                    "hourly_points": len(risk.hourly_forecast),
                },
            )
        ],
    }


def _recommendation_node(state: OrcaGraphState) -> dict[str, Any]:
    t0 = time.perf_counter()
    plan = state["planner"]
    weather = state["weather"]
    ocean = state["ocean"]
    geo = state["geospatial"]
    risk = state["risk"]
    vessel = state["vessel"]
    assert plan and weather and ocean and geo and risk

    now_iso = datetime.now(timezone.utc).isoformat()
    citations = [
        Citation(
            source=weather.source,
            timestamp=now_iso,
            detail=f"Peak wave {weather.wave_height_m}m, wind {weather.wind_kmh} km/h, swell {weather.swell_period_s}s.",
        ),
        Citation(
            source="orca-pfz-baseline-seed",
            timestamp=now_iso,
            detail=f"Top PFZ: {ocean.top_zone_name or 'None'} (synthetic baseline score, confidence {ocean.confidence}).",
        ),
        Citation(
            source=geo.deterministic_engine,
            timestamp=now_iso,
            detail=f"Distance {geo.nearest_pfz_distance_nm} nm, bearing {geo.nearest_pfz_bearing_deg} deg.",
        ),
    ]

    rec: RecommendationOutput | None = None
    if state.get("use_llm", True):
        context_payload = {
            "query": state["query"],
            "language": plan.language,
            "vessel": vessel.name,
            "risk_level": risk.risk_level.value,
            "safety_score": risk.safety_score,
            "top_factor": risk.triggering_factors[0].model_dump() if risk.triggering_factors else None,
            "weather": weather.model_dump(),
            "top_pfz": ocean.candidates[0].model_dump() if ocean.candidates else None,
            "within_vessel_range": geo.within_vessel_range,
            "zone_violations": [b.zone_name for b in geo.boundary_checks if b.is_violation],
        }
        rec = call_structured_llm(
            system_prompt=(
                f"You are ORCA AI Marine Advisor. Write a concise, safety-first recommendation in language '{plan.language}' "
                "using ONLY the verified metrics provided. Do not invent numbers."
            ),
            user_prompt=str(context_payload),
            schema=RecommendationOutput,
        )

    if rec is None:
        rec = _build_localized_fallback(
            language=plan.language,
            vessel_name=vessel.name,
            max_range_nm=vessel.max_range_nm,
            weather=weather,
            ocean=ocean,
            geo=geo,
            risk=risk,
            citations=citations,
        )
    elif not rec.citations:
        rec = rec.model_copy(update={"citations": citations})

    ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "recommendation": rec,
        "trace": [
            AgentTraceStep(
                agent="recommendation",
                status="ok",
                duration_ms=ms,
                output_summary={"language": rec.language, "citation_count": len(rec.citations)},
            )
        ],
    }


def _build_localized_fallback(
    *,
    language: str,
    vessel_name: str,
    max_range_nm: float,
    weather: WeatherOutput,
    ocean: OceanIntelligenceOutput,
    geo: GeospatialOutput,
    risk: RiskAssessmentOutput,
    citations: list[Citation],
) -> RecommendationOutput:
    top_zone = ocean.candidates[0] if ocean.candidates else None
    top_factor = risk.triggering_factors[0] if risk.triggering_factors else None
    lang = language.lower().split("-")[0]

    if lang == "te":
        zone_note = (
            f"ఎంచుకున్న PFZ: {top_zone.name} ({top_zone.distance_nm} nm వద్ద {top_zone.bearing_deg} deg, స్కోరు {top_zone.suitability_score}/100)."
            if top_zone
            else "అందుబాటులో PFZ ప్రాంతాలు లేవు."
        )
        verdict = (
            f"[{risk.risk_level.value}] {vessel_name} కోసం భద్రతా స్కోరు {risk.safety_score}/100. "
            f"అలలు {weather.wave_height_m}మీ, గాలి {weather.wind_kmh} కి.మీ/గం. {zone_note}"
        )
        steps = [
            f"ప్రయాణానికి ముందు {vessel_name} భద్రతా పరికరాలను తనిఖీ చేయండి.",
            "మ్యాప్‌లో చూపిన నిషేధిత MPA/EEZ సరిహద్దులను దాటకండి.",
        ]
        if not geo.within_vessel_range:
            steps.insert(0, f"ఎంచుకున్న PFZ {vessel_name} పరిధి ({max_range_nm} nm) కంటే ఎక్కువగా ఉంది; తీరానికి దగ్గరగా ఉండండి.")
        return RecommendationOutput(verdict=verdict, actionable_steps=steps, language="te", citations=citations)

    if lang == "hi":
        zone_note = (
            f"चयनित PFZ: {top_zone.name} ({top_zone.distance_nm} nm पर {top_zone.bearing_deg} deg, स्कोर {top_zone.suitability_score}/100)।"
            if top_zone
            else "कोई PFZ क्षेत्र उपलब्ध नहीं है।"
        )
        verdict = (
            f"[{risk.risk_level.value}] {vessel_name} के लिए सुरक्षा स्कोर {risk.safety_score}/100। "
            f"लहरें {weather.wave_height_m}m, हवा {weather.wind_kmh} km/h। {zone_note}"
        )
        steps = [
            f"प्रस्थान से पहले {vessel_name} के सुरक्षा उपकरण जांचें।",
            "नक्शे पर चिह्नित प्रतिबंधित MPA/EEZ सीमाओं से दूर रहें।",
        ]
        if not geo.within_vessel_range:
            steps.insert(0, f"चयनित PFZ {vessel_name} की सीमा ({max_range_nm} nm) से अधिक है; तट के करीब रहें।")
        return RecommendationOutput(verdict=verdict, actionable_steps=steps, language="hi", citations=citations)

    zone_note = (
        f"Recommended PFZ: {top_zone.name} ({top_zone.distance_nm} nm at {top_zone.bearing_deg} deg, score {top_zone.suitability_score}/100)."
        if top_zone
        else "No PFZ candidates available."
    )
    factor_note = (
        f"Primary risk driver: {top_factor.factor} ({top_factor.contribution_pct}%)."
        if top_factor
        else ""
    )
    verdict = (
        f"[{risk.risk_level.value}] Safety Score {risk.safety_score}/100 for {vessel_name}. "
        f"Peak waves {weather.wave_height_m}m, winds {weather.wind_kmh} km/h. {zone_note} {factor_note}"
    ).strip()
    steps = [
        f"Verify {vessel_name} safety equipment before departure.",
        "Avoid restricted MPA/EEZ buffers marked on the route map.",
    ]
    if not geo.within_vessel_range:
        steps.insert(0, f"Target PFZ exceeds {vessel_name} max range ({max_range_nm} nm); stay closer to shore.")
    return RecommendationOutput(verdict=verdict, actionable_steps=steps, language="en", citations=citations)


def _build_graph():
    builder = StateGraph(OrcaGraphState)
    builder.add_node("planner_agent", _planner_node)
    builder.add_node("weather_agent", _weather_node)
    builder.add_node("ocean_agent", _ocean_node)
    builder.add_node("geospatial_agent", _geospatial_node)
    builder.add_node("risk_agent", _risk_node)
    builder.add_node("recommendation_agent", _recommendation_node)

    builder.add_edge(START, "planner_agent")
    builder.add_edge("planner_agent", "weather_agent")
    builder.add_edge("planner_agent", "ocean_agent")
    builder.add_edge("planner_agent", "geospatial_agent")
    builder.add_edge(["weather_agent", "ocean_agent", "geospatial_agent"], "risk_agent")
    builder.add_edge("risk_agent", "recommendation_agent")
    builder.add_edge("recommendation_agent", END)
    return builder.compile()


ORCA_GRAPH = _build_graph()


def run_orca_workflow(
    *,
    query: str,
    lat: float,
    lon: float,
    vessel: Any,
    zones: list[Any],
    pfz_snapshots: list[Any],
    time_window_hours: int = 24,
    language: str = "en",
    use_llm: bool = True,
) -> OrcaGraphState:
    initial_state: OrcaGraphState = {
        "query": query,
        "lat": lat,
        "lon": lon,
        "vessel_code": vessel.code,
        "time_window_hours": time_window_hours,
        "language": language,
        "vessel": vessel,
        "zones": zones,
        "pfz_snapshots": pfz_snapshots,
        "use_llm": use_llm,
        "planner": None,
        "weather": None,
        "weather_series": [],
        "ocean": None,
        "geospatial": None,
        "route_geojson": {"type": "FeatureCollection", "features": []},
        "risk": None,
        "recommendation": None,
        "trace": [],
    }
    return ORCA_GRAPH.invoke(initial_state)
