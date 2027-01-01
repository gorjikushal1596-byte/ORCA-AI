import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.agents import (
    GeospatialOutput,
    OceanIntelligenceOutput,
    PlannerOutput,
    RecommendationOutput,
    RiskAssessmentOutput,
    RiskLevel,
    WeatherOutput,
)


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_ready(client: TestClient) -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    ready = client.get("/ready")
    assert ready.status_code == 200
    assert ready.json() == {"status": "ready", "database": "ok"}


def test_vessels_seeded_and_lookup(client: TestClient) -> None:
    res = client.get("/api/v1/vessels")
    assert res.status_code == 200
    vessels = res.json()
    codes = {v["code"] for v in vessels}
    assert {"country_boat", "motorized_fiber", "mechanized_trawler"}.issubset(codes)

    one = client.get("/api/v1/vessels/country_boat")
    assert one.status_code == 200
    assert one.json()["max_safe_wave_m"] == 1.0

    missing = client.get("/api/v1/vessels/submarine")
    assert missing.status_code == 404


def test_zones_and_pfz_seeded(client: TestClient) -> None:
    zones = client.get("/api/v1/zones")
    assert zones.status_code == 200
    assert len(zones.json()) >= 3

    pfz = client.get("/api/v1/pfz")
    assert pfz.status_code == 200
    assert len(pfz.json()) >= 3


def test_query_crud_lifecycle(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(
        "app.services.agents.graph.fetch_marine_weather",
        lambda lat, lon, hours: (
            WeatherOutput(wave_height_m=1.2, wind_kmh=21.0, swell_period_s=7.5, source="mock-marine"),
            [{"hour_offset": i, "wave_height_m": 1.2, "wind_kmh": 21.0, "swell_period_s": 7.5} for i in range(hours)],
        ),
    )
    monkeypatch.setattr("app.services.agents.graph.call_structured_llm", lambda **kwargs: None)

    payload = {
        "query": "Is it safe to go fishing tomorrow morning near Kakinada?",
        "lat": 16.95,
        "lon": 82.25,
        "vessel_code": "country_boat",
        "time_window_hours": 24,
        "language": "en",
    }
    created = client.post("/api/v1/query", json=payload)
    assert created.status_code == 201
    body = created.json()
    query_id = body["query_id"]
    assert body["vessel_code"] == "country_boat"
    assert body["risk_level"] in {r.value for r in RiskLevel}
    assert len(body["pfz_candidates"]) == 3
    assert len(body["agent_trace"]) == 6

    fetched = client.get(f"/api/v1/queries/{query_id}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == query_id

    listed = client.get("/api/v1/queries")
    assert listed.status_code == 200
    assert any(q["id"] == query_id for q in listed.json())

    deleted = client.delete(f"/api/v1/queries/{query_id}")
    assert deleted.status_code == 204

    after_delete = client.get(f"/api/v1/queries/{query_id}")
    assert after_delete.status_code == 404


def test_query_validation_errors(client: TestClient) -> None:
    bad_vessel = client.post(
        "/api/v1/query",
        json={"query": "Safe tomorrow?", "lat": 16.95, "lon": 82.25, "vessel_code": "unknown_boat"},
    )
    assert bad_vessel.status_code == 400

    bad_coords = client.post(
        "/api/v1/query",
        json={"query": "Safe tomorrow?", "lat": 120.0, "lon": 82.25},
    )
    assert bad_coords.status_code == 422


def test_six_agent_schemas_validate() -> None:
    p = PlannerOutput(intent="safety_and_pfz", lat=16.95, lon=82.25)
    w = WeatherOutput(wave_height_m=1.2, wind_kmh=24.0, swell_period_s=7.5)
    o = OceanIntelligenceOutput(candidates=[], top_zone_name="PFZ-1", confidence=0.82)
    g = GeospatialOutput(nearest_pfz_distance_nm=18.4, nearest_pfz_bearing_deg=72.0)
    r = RiskAssessmentOutput(risk_level=RiskLevel.MODERATE, safety_score=68.5, vessel_code="country_boat")
    rec = RecommendationOutput(verdict="Proceed with caution.", actionable_steps=["Monitor wind gusts."])

    assert p.time_window_hours == 24
    assert w.source == "open-meteo-marine"
    assert o.confidence == 0.82
    assert g.deterministic_engine == "haversine-shapely"
    assert r.risk_level == RiskLevel.MODERATE
    assert rec.language == "en"
