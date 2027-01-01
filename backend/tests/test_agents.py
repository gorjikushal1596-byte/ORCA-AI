from datetime import datetime
from types import SimpleNamespace
import json
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.agents import GeospatialOutput, PFZCandidate, RiskLevel, WeatherOutput
from app.services.agents.graph import run_orca_workflow
from app.services.ai.geo_tool import evaluate_geospatial, haversine_nm, initial_bearing_deg
from app.services.ai.ocean_tool import score_pfz_candidates
from app.services.ai.risk_tool import assess_marine_risk
from app.services.ai.weather_tool import _align_hourly_forecast


def _make_vessel(code: str, safe_wave: float, caution_wave: float, safe_wind: float, caution_wind: float, max_range: float):
    return SimpleNamespace(
        code=code,
        name=code.replace("_", " ").title(),
        max_safe_wave_m=safe_wave,
        max_caution_wave_m=caution_wave,
        max_safe_wind_kmh=safe_wind,
        max_caution_wind_kmh=caution_wind,
        max_range_nm=max_range,
    )


def test_haversine_and_bearing_deterministic() -> None:
    # Kakinada (16.95, 82.25) to East Shelf PFZ (16.96, 82.58) ~ 18.9 nm east (~88 deg)
    dist = haversine_nm(16.95, 82.25, 16.96, 82.58)
    brg = initial_bearing_deg(16.95, 82.25, 16.96, 82.58)
    assert 17.0 <= dist <= 21.0
    assert 80.0 <= brg <= 95.0
    assert haversine_nm(16.95, 82.25, 16.95, 82.25) == 0.0


def test_geospatial_boundary_violation() -> None:
    zone = SimpleNamespace(
        name="Test MPA",
        zone_type="MPA",
        buffer_nm=3.0,
        polygon_geojson=json.dumps({
            "type": "Polygon",
            "coordinates": [[[82.26, 16.74], [82.42, 16.74], [82.42, 16.90], [82.26, 16.90], [82.26, 16.74]]],
        }),
    )
    snap = SimpleNamespace(name="PFZ-1", lat=16.96, lon=82.58, sst_c=27.8, sst_gradient=0.9, chlorophyll_mg_m3=1.4)
    ocean = score_pfz_candidates(16.82, 82.34, [snap], max_range_nm=30.0)
    geo, route = evaluate_geospatial(16.82, 82.34, ocean.candidates, [zone], max_range_nm=30.0)

    assert geo.boundary_checks[0].is_violation is True
    assert geo.boundary_checks[0].distance_nm == 0.0
    assert route["type"] == "FeatureCollection"
    assert len(route["features"]) == 3


def test_vessel_size_flips_verdict_at_1_8m_wave() -> None:
    small_boat = _make_vessel("country_boat", 1.0, 1.5, 22.0, 30.0, 12.0)
    trawler = _make_vessel("mechanized_trawler", 2.5, 3.5, 42.0, 55.0, 80.0)

    weather = WeatherOutput(wave_height_m=1.8, wind_kmh=26.0, swell_period_s=7.0)
    series = [{"hour_offset": i, "wave_height_m": 1.8, "wind_kmh": 26.0, "swell_period_s": 7.0} for i in range(24)]
    geo = GeospatialOutput(nearest_pfz_distance_nm=10.0, nearest_pfz_bearing_deg=90.0, within_vessel_range=True)

    small_risk = assess_marine_risk(weather, series, geo, small_boat)
    trawler_risk = assess_marine_risk(weather, series, geo, trawler)

    assert small_risk.risk_level == RiskLevel.DO_NOT_VENTURE
    assert trawler_risk.risk_level in {RiskLevel.LOW, RiskLevel.MODERATE}
    assert trawler_risk.safety_score > small_risk.safety_score
    assert len(small_risk.hourly_forecast) == 24
    assert round(sum(f.contribution_pct for f in small_risk.triggering_factors), 0) == 100.0


def test_six_agent_langgraph_pipeline_offline(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.services.agents.graph.fetch_marine_weather",
        lambda lat, lon, hours: (
            WeatherOutput(wave_height_m=1.1, wind_kmh=20.0, swell_period_s=8.0, source="mock-marine"),
            [{"hour_offset": i, "wave_height_m": 1.1, "wind_kmh": 20.0, "swell_period_s": 8.0} for i in range(hours)],
        ),
    )

    vessel = _make_vessel("motorized_fiber", 1.5, 2.2, 30.0, 40.0, 28.0)
    zones = [
        SimpleNamespace(
            name="Test MPA",
            zone_type="MPA",
            buffer_nm=2.0,
            polygon_geojson=json.dumps({
                "type": "Polygon",
                "coordinates": [[[82.26, 16.74], [82.42, 16.74], [82.42, 16.90], [82.26, 16.90], [82.26, 16.74]]],
            }),
        )
    ]
    snaps = [SimpleNamespace(name="PFZ-1", lat=16.96, lon=82.58, sst_c=27.8, sst_gradient=0.9, chlorophyll_mg_m3=1.4)]

    state = run_orca_workflow(
        query="Is it safe tomorrow morning?",
        lat=16.95,
        lon=82.25,
        vessel=vessel,
        zones=zones,
        pfz_snapshots=snaps,
        time_window_hours=12,
        language="en",
        use_llm=False,
    )

    agent_names = {step.agent for step in state["trace"]}
    assert agent_names == {
        "planner",
        "weather",
        "ocean_intelligence",
        "geospatial",
        "risk_assessment",
        "recommendation",
    }
    assert state["risk"].risk_level == RiskLevel.LOW
    assert len(state["risk"].hourly_forecast) == 12
    assert "PFZ-1" in state["recommendation"].verdict


def test_api_query_returns_full_six_agent_payload(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.services.agents.graph.fetch_marine_weather",
        lambda lat, lon, hours: (
            WeatherOutput(wave_height_m=1.4, wind_kmh=24.0, swell_period_s=7.2, source="mock-marine"),
            [{"hour_offset": i, "wave_height_m": 1.4, "wind_kmh": 24.0, "swell_period_s": 7.2} for i in range(hours)],
        ),
    )
    monkeypatch.setattr("app.services.agents.graph.call_structured_llm", lambda **kwargs: None)

    with TestClient(app) as client:
        res = client.post(
            "/api/v1/query",
            json={
                "query": "Where is the nearest potential fishing zone?",
                "lat": 16.95,
                "lon": 82.25,
                "vessel_code": "country_boat",
                "time_window_hours": 24,
                "language": "en",
            },
        )
        assert res.status_code == 201
        data = res.json()
        assert len(data["agent_trace"]) == 6
        assert len(data["hourly_forecast"]) == 24
        assert len(data["risk_factors"]) == 4
        assert len(data["boundary_checks"]) >= 3
        assert len(data["route_geojson"]["features"]) == 3
        # Clean up test query row
        del_res = client.delete(f"/api/v1/queries/{data['query_id']}")
        assert del_res.status_code == 204


def test_route_crossing_polygon_triggers_violation_and_nearest_differs_from_top() -> None:
    zone = SimpleNamespace(
        name="Mid-Route MPA",
        zone_type="MPA",
        buffer_nm=3.0,
        polygon_geojson=json.dumps({
            "type": "Polygon",
            "coordinates": [[[82.26, 16.74], [82.42, 16.74], [82.42, 16.90], [82.26, 16.90], [82.26, 16.74]]],
        }),
    )
    # Candidate 0 is top-scoring but 16 nm away across the polygon; Candidate 1 is 2 nm away
    candidates = [
        PFZCandidate(name="Top-Far", lat=16.82, lon=82.48, suitability_score=95.0, sst_c=27.8, chlorophyll_mg_m3=1.5),
        PFZCandidate(name="Near-Low", lat=16.82, lon=82.16, suitability_score=55.0, sst_c=27.2, chlorophyll_mg_m3=0.8),
    ]
    geo, _ = evaluate_geospatial(16.82, 82.20, candidates, [zone], max_range_nm=30.0)
    assert geo.boundary_checks[0].is_violation is True
    assert geo.boundary_checks[0].distance_nm == 0.0
    assert geo.nearest_pfz_distance_nm is not None and geo.nearest_pfz_distance_nm < 5.0


def test_weather_timestamp_alignment_and_null_rejection() -> None:
    now = datetime(2026, 12, 27, 12, 0)
    m_hourly = {
        "time": ["2026-12-27T11:00", "2026-12-27T12:00", "2026-12-27T13:00"],
        "wave_height": [0.5, 1.4, 1.6],
        "swell_wave_period": [6.0, 7.5, 8.0],
    }
    w_hourly = {
        "time": ["2026-12-27T11:00", "2026-12-27T12:00", "2026-12-27T13:00"],
        "wind_speed_10m": [10.0, 22.0, 24.0],
    }
    aligned = _align_hourly_forecast(m_hourly, w_hourly, hours=2, now_utc=now)
    assert len(aligned) == 2
    assert [pt["hour_offset"] for pt in aligned] == [0, 1]
    assert aligned[0]["wave_height_m"] == 1.4

    # Missing 12:00 value must NOT silently satisfy 2-hour coverage
    m_with_null = {**m_hourly, "wave_height": [0.5, None, 1.6]}
    incomplete = _align_hourly_forecast(m_with_null, w_hourly, hours=2, now_utc=now)
    assert len(incomplete) < 2


def test_fallback_weather_cannot_return_low_risk() -> None:
    trawler = _make_vessel("mechanized_trawler", 2.5, 3.5, 42.0, 55.0, 80.0)
    weather = WeatherOutput(wave_height_m=1.25, wind_kmh=23.0, swell_period_s=7.5, source="open-meteo-fallback")
    series = [{"hour_offset": 0, "wave_height_m": 1.25, "wind_kmh": 23.0, "swell_period_s": 7.5}]
    geo = GeospatialOutput(nearest_pfz_distance_nm=10.0, nearest_pfz_bearing_deg=90.0, within_vessel_range=True)

    risk = assess_marine_risk(weather, series, geo, trawler)
    assert risk.risk_level in {RiskLevel.HIGH, RiskLevel.DO_NOT_VENTURE}
    assert risk.safety_score <= 45.0
    assert risk.triggering_factors[0].factor == "Live Marine Weather Unavailable"


def test_localized_fallback_language_consistency(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.services.agents.graph.fetch_marine_weather",
        lambda lat, lon, hours: (
            WeatherOutput(wave_height_m=1.1, wind_kmh=20.0, swell_period_s=8.0, source="mock-marine"),
            [{"hour_offset": 0, "wave_height_m": 1.1, "wind_kmh": 20.0, "swell_period_s": 8.0}],
        ),
    )
    vessel = _make_vessel("motorized_fiber", 1.5, 2.2, 30.0, 40.0, 28.0)
    snaps = [SimpleNamespace(name="PFZ-1", lat=16.96, lon=82.58, sst_c=27.8, sst_gradient=0.9, chlorophyll_mg_m3=1.4)]

    te_state = run_orca_workflow(
        query="Safe?", lat=16.95, lon=82.25, vessel=vessel, zones=[], pfz_snapshots=snaps,
        time_window_hours=1, language="te", use_llm=False,
    )
    assert te_state["recommendation"].language == "te"

    fr_state = run_orca_workflow(
        query="Safe?", lat=16.95, lon=82.25, vessel=vessel, zones=[], pfz_snapshots=snaps,
        time_window_hours=1, language="fr", use_llm=False,
    )
    assert fr_state["recommendation"].language == "en"


def test_worst_hour_governs_overall_risk_and_zero_buffer_intersection() -> None:
    trawler = _make_vessel("mechanized_trawler", 2.5, 3.5, 42.0, 55.0, 80.0)
    weather = WeatherOutput(wave_height_m=2.0, wind_kmh=10.0, swell_period_s=10.0, source="mock-marine")
    series = [
        {"hour_offset": 0, "wave_height_m": 2.0, "wind_kmh": 10.0, "swell_period_s": 3.0},
        {"hour_offset": 1, "wave_height_m": 2.0, "wind_kmh": 10.0, "swell_period_s": 17.0},
    ]
    geo = GeospatialOutput(nearest_pfz_distance_nm=10.0, nearest_pfz_bearing_deg=90.0, within_vessel_range=True)
    risk = assess_marine_risk(weather, series, geo, trawler)
    assert risk.risk_level != RiskLevel.LOW
    assert risk.safety_score < 72.0

    # Zero-buffer zone still flags a crossing route
    zero_buf_zone = SimpleNamespace(
        name="Strict Zero Buffer MPA",
        zone_type="MPA",
        buffer_nm=0.0,
        polygon_geojson=json.dumps({
            "type": "Polygon",
            "coordinates": [[[82.26, 16.74], [82.42, 16.74], [82.42, 16.90], [82.26, 16.90], [82.26, 16.74]]],
        }),
    )
    cands = [PFZCandidate(name="East", lat=16.82, lon=82.48, suitability_score=90.0, sst_c=27.5, chlorophyll_mg_m3=1.2)]
    geo_res, _ = evaluate_geospatial(16.82, 82.20, cands, [zero_buf_zone], max_range_nm=30.0)
    assert geo_res.boundary_checks[0].is_violation is True
