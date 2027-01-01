import json
import math
from typing import Any

from shapely.affinity import scale
from shapely.geometry import LineString, Point, shape
from shapely.ops import nearest_points

from app.schemas.agents import BoundaryCheck, GeospatialOutput, PFZCandidate

EARTH_RADIUS_NM = 3440.065


def _haversine_raw_nm(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute unrounded great-circle distance in nautical miles."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * EARTH_RADIUS_NM * math.asin(min(1.0, math.sqrt(a)))


def haversine_nm(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance between two WGS84 coordinates in nautical miles."""
    return round(_haversine_raw_nm(lat1, lon1, lat2, lon2), 2)


def initial_bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute initial compass bearing (0-360 deg) from origin to target."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dlambda = math.radians(lon2 - lon1)
    y = math.sin(dlambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlambda)
    return round((math.degrees(math.atan2(y, x)) + 360.0) % 360.0, 1)


def _route_to_polygon_nm(
    origin_lat: float,
    origin_lon: float,
    target_lat: float | None,
    target_lon: float | None,
    polygon_geojson: str,
) -> float:
    """Compute minimum nautical-mile distance from origin/route LineString to a GeoJSON polygon."""
    geom = shape(json.loads(polygon_geojson))
    route_geom = (
        LineString([(origin_lon, origin_lat), (target_lon, target_lat)])
        if target_lat is not None and target_lon is not None and (origin_lat != target_lat or origin_lon != target_lon)
        else Point(origin_lon, origin_lat)
    )

    if geom.intersects(route_geom):
        return 0.0

    # Project longitude by cos(lat) so Shapely nearest_points respects local metric proportions
    cos_lat = max(0.05, math.cos(math.radians(origin_lat)))
    scaled_geom = scale(geom, xfact=cos_lat, yfact=1.0, origin=(0.0, 0.0))
    scaled_route = scale(route_geom, xfact=cos_lat, yfact=1.0, origin=(0.0, 0.0))
    p_zone, p_route = nearest_points(scaled_geom, scaled_route)
    return _haversine_raw_nm(p_route.y, p_route.x / cos_lat, p_zone.y, p_zone.x / cos_lat)


def evaluate_geospatial(
    origin_lat: float,
    origin_lon: float,
    candidates: list[PFZCandidate],
    zones: list[Any],
    max_range_nm: float,
) -> tuple[GeospatialOutput, dict[str, Any]]:
    """Deterministic distance, bearing, vessel-range, and full-route restricted-zone checks."""
    enriched_distances: list[tuple[PFZCandidate, float, float]] = [
        (
            c,
            haversine_nm(origin_lat, origin_lon, c.lat, c.lon),
            initial_bearing_deg(origin_lat, origin_lon, c.lat, c.lon),
        )
        for c in candidates
    ]

    nearest_item = min(enriched_distances, key=lambda item: item[1]) if enriched_distances else None
    nearest_dist = nearest_item[1] if nearest_item else None
    nearest_brg = nearest_item[2] if nearest_item else None

    # Recommended route targets the highest-scoring PFZ candidate (candidates[0])
    recommended_item = enriched_distances[0] if enriched_distances else None
    within_range = (recommended_item[1] <= max_range_nm) if recommended_item else True
    target_lat = recommended_item[0].lat if recommended_item else None
    target_lon = recommended_item[0].lon if recommended_item else None

    checks: list[BoundaryCheck] = []
    for z in zones:
        raw_dist_nm = _route_to_polygon_nm(origin_lat, origin_lon, target_lat, target_lon, z.polygon_geojson)
        checks.append(
            BoundaryCheck(
                zone_name=z.name,
                zone_type=z.zone_type,
                distance_nm=round(raw_dist_nm, 2),
                buffer_nm=z.buffer_nm,
                is_violation=(raw_dist_nm == 0.0 or raw_dist_nm < z.buffer_nm),
            )
        )

    features: list[dict[str, Any]] = [
        {
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [origin_lon, origin_lat]},
            "properties": {"role": "origin"},
        }
    ]
    if recommended_item:
        top, dist, brg = recommended_item
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [[origin_lon, origin_lat], [top.lon, top.lat]],
                },
                "properties": {
                    "role": "recommended_route",
                    "target_name": top.name,
                    "distance_nm": dist,
                    "bearing_deg": brg,
                },
            }
        )
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [top.lon, top.lat]},
                "properties": {"role": "pfz_target", "name": top.name, "score": top.suitability_score},
            }
        )

    return (
        GeospatialOutput(
            nearest_pfz_distance_nm=nearest_dist,
            nearest_pfz_bearing_deg=nearest_brg,
            within_vessel_range=within_range,
            boundary_checks=checks,
            deterministic_engine="haversine-shapely",
        ),
        {"type": "FeatureCollection", "features": features},
    )
