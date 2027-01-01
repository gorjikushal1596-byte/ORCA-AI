from enum import Enum
from typing import Any
from pydantic import BaseModel, Field


class RiskLevel(str, Enum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    HIGH = "HIGH"
    DO_NOT_VENTURE = "DO_NOT_VENTURE"


class PlannerOutput(BaseModel):
    intent: str = Field(..., description="Parsed user intent, e.g. safety_and_pfz")
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    time_window_hours: int = Field(default=24, ge=1, le=72)
    vessel_code: str = Field(default="motorized_fiber")
    language: str = Field(default="en")


class WeatherOutput(BaseModel):
    wave_height_m: float = Field(..., ge=0)
    wind_kmh: float = Field(..., ge=0)
    swell_period_s: float = Field(..., ge=0)
    alerts: list[str] = Field(default_factory=list)
    source: str = Field(default="open-meteo-marine")


class PFZCandidate(BaseModel):
    name: str
    lat: float
    lon: float
    suitability_score: float = Field(..., ge=0, le=100)
    sst_c: float
    chlorophyll_mg_m3: float
    distance_nm: float | None = Field(default=None, ge=0)
    bearing_deg: float | None = Field(default=None, ge=0, le=360)


class OceanIntelligenceOutput(BaseModel):
    candidates: list[PFZCandidate] = Field(default_factory=list)
    top_zone_name: str | None = None
    confidence: float = Field(default=0.0, ge=0, le=1)


class BoundaryCheck(BaseModel):
    zone_name: str
    zone_type: str  # IMBL | EEZ | MPA
    distance_nm: float = Field(..., ge=0)
    buffer_nm: float = Field(..., ge=0)
    is_violation: bool = False


class GeospatialOutput(BaseModel):
    nearest_pfz_distance_nm: float | None = Field(default=None, ge=0)
    nearest_pfz_bearing_deg: float | None = Field(default=None, ge=0, le=360)
    within_vessel_range: bool = True
    boundary_checks: list[BoundaryCheck] = Field(default_factory=list)
    deterministic_engine: str = Field(default="haversine-shapely")


class RiskFactor(BaseModel):
    factor: str
    contribution_pct: float = Field(..., ge=0, le=100)
    detail: str


class HourlyRiskPoint(BaseModel):
    hour_offset: int = Field(..., ge=0, le=72)
    risk_score: float = Field(..., ge=0, le=100)
    risk_level: RiskLevel


class RiskAssessmentOutput(BaseModel):
    risk_level: RiskLevel
    safety_score: float = Field(..., ge=0, le=100)
    vessel_code: str
    triggering_factors: list[RiskFactor] = Field(default_factory=list)
    hourly_forecast: list[HourlyRiskPoint] = Field(default_factory=list)


class Citation(BaseModel):
    source: str
    timestamp: str
    detail: str


class RecommendationOutput(BaseModel):
    verdict: str
    actionable_steps: list[str] = Field(default_factory=list)
    language: str = Field(default="en")
    citations: list[Citation] = Field(default_factory=list)


class AgentTraceStep(BaseModel):
    agent: str
    status: str  # ok | warning | error | stub
    duration_ms: float = Field(default=0.0, ge=0)
    output_summary: dict[str, Any] = Field(default_factory=dict)
