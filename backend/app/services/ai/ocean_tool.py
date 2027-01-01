from typing import Any

from app.schemas.agents import OceanIntelligenceOutput, PFZCandidate
from app.services.ai.geo_tool import haversine_nm, initial_bearing_deg


def score_pfz_candidates(
    origin_lat: float,
    origin_lon: float,
    snapshots: list[Any],
    max_range_nm: float,
) -> OceanIntelligenceOutput:
    """Rank PFZ snapshots combining SST gradient, chlorophyll-a, and vessel proximity."""
    scored: list[PFZCandidate] = []
    for snap in snapshots:
        dist_nm = haversine_nm(origin_lat, origin_lon, snap.lat, snap.lon)
        brg_deg = initial_bearing_deg(origin_lat, origin_lon, snap.lat, snap.lon)

        # Weighted suitability (0-100): SST gradient (40%), chlorophyll-a (35%), proximity (25%)
        sst_term = min(snap.sst_gradient / 1.2, 1.0) * 40.0
        chl_term = min(snap.chlorophyll_mg_m3 / 1.8, 1.0) * 35.0
        proximity_ratio = max(0.0, 1.0 - (dist_nm / max(max_range_nm * 1.5, 1.0)))
        prox_term = proximity_ratio * 25.0
        suitability = round(min(100.0, max(0.0, sst_term + chl_term + prox_term)), 1)

        scored.append(
            PFZCandidate(
                name=snap.name,
                lat=snap.lat,
                lon=snap.lon,
                suitability_score=suitability,
                sst_c=snap.sst_c,
                chlorophyll_mg_m3=snap.chlorophyll_mg_m3,
                distance_nm=dist_nm,
                bearing_deg=brg_deg,
            )
        )

    scored.sort(key=lambda c: c.suitability_score, reverse=True)
    top_name = scored[0].name if scored else None
    confidence = round(min(0.95, max(0.4, (scored[0].suitability_score / 100.0))) if scored else 0.0, 2)
    return OceanIntelligenceOutput(
        candidates=scored[:3],
        top_zone_name=top_name,
        confidence=confidence,
    )
