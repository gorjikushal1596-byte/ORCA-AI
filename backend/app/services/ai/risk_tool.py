import math
from typing import Any

from app.schemas.agents import (
    GeospatialOutput,
    HourlyRiskPoint,
    RiskAssessmentOutput,
    RiskFactor,
    RiskLevel,
    WeatherOutput,
)


def _score_point(
    wave_m: float,
    wind_kmh: float,
    swell_s: float,
    vessel: Any,
    has_violation: bool,
    within_range: bool,
) -> tuple[float, RiskLevel, list[RiskFactor]]:
    """Calibrated logistic ML risk model + vessel-specific hard safety rules."""
    wave_ratio = wave_m / max(vessel.max_safe_wave_m, 0.1)
    wind_ratio = wind_kmh / max(vessel.max_safe_wind_kmh, 1.0)
    swell_steepness = wave_m / max(swell_s, 1.0)  # higher steepness = choppier seas

    # Calibrated feature contributions (linear logit terms)
    w_wave = 2.4 * max(0.0, wave_ratio - 0.55)
    w_wind = 1.9 * max(0.0, wind_ratio - 0.55)
    w_swell = 2.2 * max(0.0, swell_steepness - 0.12)
    w_geo = (2.5 if has_violation else 0.0) + (1.2 if not within_range else 0.0)

    logit = -2.1 + w_wave + w_wind + w_swell + w_geo
    risk_prob = 1.0 / (1.0 + math.exp(-logit))
    safety_score = round(max(0.0, min(100.0, (1.0 - risk_prob) * 100.0)), 1)

    # Vessel-threshold rule overrides ensure deterministic maritime safety
    if has_violation or wave_m >= vessel.max_caution_wave_m or wind_kmh >= vessel.max_caution_wind_kmh:
        level = RiskLevel.DO_NOT_VENTURE
        safety_score = min(safety_score, 25.0)
    elif wave_m > vessel.max_safe_wave_m or wind_kmh > vessel.max_safe_wind_kmh or not within_range:
        level = RiskLevel.HIGH
        safety_score = min(safety_score, 49.0)
    elif safety_score < 72.0:
        level = RiskLevel.MODERATE
    else:
        level = RiskLevel.LOW

    raw_weights = [
        ("Wave Height vs Vessel Limit", w_wave + 0.25, f"{wave_m:.2f}m vs safe {vessel.max_safe_wave_m:.1f}m"),
        ("Wind Speed vs Vessel Limit", w_wind + 0.20, f"{wind_kmh:.1f} km/h vs safe {vessel.max_safe_wind_kmh:.0f} km/h"),
        ("Swell Steepness", w_swell + 0.05, f"Period {swell_s:.1f}s"),
        ("Geospatial & Range Check", w_geo + 0.05, "Restricted zone buffer / range check"),
    ]
    total_w = sum(item[1] for item in raw_weights) or 1.0
    factors = [
        RiskFactor(
            factor=name,
            contribution_pct=round((val / total_w) * 100.0, 1),
            detail=detail,
        )
        for name, val, detail in raw_weights
    ]
    factors.sort(key=lambda f: f.contribution_pct, reverse=True)
    return safety_score, level, factors


def assess_marine_risk(
    weather: WeatherOutput,
    hourly_series: list[dict[str, float]],
    geo: GeospatialOutput,
    vessel: Any,
) -> RiskAssessmentOutput:
    """Compute overall vessel-adjusted risk, factor breakdown, and 24-72h hourly curve."""
    has_violation = any(b.is_violation for b in geo.boundary_checks)
    is_fallback = weather.source == "open-meteo-fallback"

    # Overall verdict reflects the worst-risk hour across the requested window
    worst_safety = 101.0
    worst_level = RiskLevel.LOW
    worst_factors: list[RiskFactor] = []

    hourly_curve: list[HourlyRiskPoint] = []
    for pt in hourly_series:
        h_safety, h_level, h_factors = _score_point(
            wave_m=pt["wave_height_m"],
            wind_kmh=pt["wind_kmh"],
            swell_s=pt["swell_period_s"],
            vessel=vessel,
            has_violation=has_violation,
            within_range=geo.within_vessel_range,
        )
        if is_fallback:
            h_safety = min(h_safety, 45.0)
            if h_level in {RiskLevel.LOW, RiskLevel.MODERATE}:
                h_level = RiskLevel.HIGH
        if h_safety < worst_safety:
            worst_safety = h_safety
            worst_level = h_level
            worst_factors = h_factors
        hourly_curve.append(
            HourlyRiskPoint(
                hour_offset=int(pt["hour_offset"]),
                risk_score=round(100.0 - h_safety, 1),
                risk_level=h_level,
            )
        )

    if hourly_curve:
        safety_score, level, factors = worst_safety, worst_level, worst_factors
    else:
        safety_score, level, factors = _score_point(
            wave_m=weather.wave_height_m,
            wind_kmh=weather.wind_kmh,
            swell_s=weather.swell_period_s,
            vessel=vessel,
            has_violation=has_violation,
            within_range=geo.within_vessel_range,
        )
        if is_fallback:
            safety_score = min(safety_score, 45.0)
            if level in {RiskLevel.LOW, RiskLevel.MODERATE}:
                level = RiskLevel.HIGH

    if is_fallback:
        factors.insert(
            0,
            RiskFactor(
                factor="Live Marine Weather Unavailable",
                contribution_pct=40.0,
                detail="Fallback baseline used; verify coast guard / IMD forecast before sailing.",
            ),
        )
        for f in factors[1:]:
            f.contribution_pct = round(f.contribution_pct * 0.6, 1)

    return RiskAssessmentOutput(
        risk_level=level,
        safety_score=safety_score,
        vessel_code=vessel.code,
        triggering_factors=factors,
        hourly_forecast=hourly_curve,
    )
