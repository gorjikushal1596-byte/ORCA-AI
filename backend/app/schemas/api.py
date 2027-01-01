from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.agents import (
    AgentTraceStep,
    BoundaryCheck,
    Citation,
    HourlyRiskPoint,
    PFZCandidate,
    RiskFactor,
    RiskLevel,
)


class HealthResponse(BaseModel):
    status: str
    service: str
    environment: str


class ReadyResponse(BaseModel):
    status: str
    database: str


class VesselProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    max_safe_wave_m: float
    max_caution_wave_m: float
    max_safe_wind_kmh: float
    max_caution_wind_kmh: float
    max_range_nm: float
    description: str


class RestrictedZoneRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    zone_type: str
    buffer_nm: float
    center_lat: float
    center_lon: float
    radius_nm: float
    polygon_geojson: str


class PFZSnapshotRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    region: str
    lat: float
    lon: float
    sst_c: float
    sst_gradient: float
    chlorophyll_mg_m3: float
    base_suitability_score: float
    observed_at: datetime


class QueryRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=500)
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    vessel_code: str = Field(default="motorized_fiber", min_length=2, max_length=40)
    time_window_hours: int = Field(default=24, ge=1, le=72)
    language: str = Field(default="en", min_length=2, max_length=16)


class QueryResponse(BaseModel):
    query_id: int
    verdict: str
    risk_level: RiskLevel
    safety_score: float = Field(..., ge=0, le=100)
    vessel_code: str
    pfz_candidates: list[PFZCandidate] = Field(default_factory=list)
    boundary_checks: list[BoundaryCheck] = Field(default_factory=list)
    risk_factors: list[RiskFactor] = Field(default_factory=list)
    hourly_forecast: list[HourlyRiskPoint] = Field(default_factory=list)
    route_geojson: dict[str, Any] = Field(default_factory=dict)
    citations: list[Citation] = Field(default_factory=list)
    agent_trace: list[AgentTraceStep] = Field(default_factory=list)


class QueryLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    query_text: str
    vessel_code: str
    lat: float
    lon: float
    language: str
    verdict: str
    risk_level: str
    safety_score: float
    created_at: datetime
