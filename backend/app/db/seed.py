import json
from sqlalchemy.orm import Session

from app.models.entities import PFZSnapshot, RestrictedZone, VesselProfile


def seed_initial_data(db: Session) -> None:
    """Idempotently seed baseline vessel profiles, restricted zones, and PFZ snapshots."""
    if db.query(VesselProfile).count() == 0:
        vessels = [
            VesselProfile(
                code="country_boat",
                name="Small Country Boat",
                max_safe_wave_m=1.0,
                max_caution_wave_m=1.5,
                max_safe_wind_kmh=22.0,
                max_caution_wind_kmh=30.0,
                max_range_nm=12.0,
                description="Non-motorized or small wooden/fiber craft operating near shore.",
            ),
            VesselProfile(
                code="motorized_fiber",
                name="Motorized Fiberglass Boat",
                max_safe_wave_m=1.5,
                max_caution_wave_m=2.2,
                max_safe_wind_kmh=30.0,
                max_caution_wind_kmh=40.0,
                max_range_nm=28.0,
                description="Outboard fiberglass vessel suited for mid-coastal daily trips.",
            ),
            VesselProfile(
                code="mechanized_trawler",
                name="Mechanized Trawler",
                max_safe_wave_m=2.5,
                max_caution_wave_m=3.5,
                max_safe_wind_kmh=42.0,
                max_caution_wind_kmh=55.0,
                max_range_nm=80.0,
                description="Heavy steel/wooden trawler capable of offshore multi-day fishing.",
            ),
        ]
        db.add_all(vessels)

    if db.query(RestrictedZone).count() == 0:
        zones = [
            RestrictedZone(
                name="Coringa Wildlife Sanctuary MPA Buffer",
                zone_type="MPA",
                buffer_nm=3.0,
                center_lat=16.82,
                center_lon=82.34,
                radius_nm=6.5,
                polygon_geojson=json.dumps({
                    "type": "Polygon",
                    "coordinates": [[[82.26, 16.74], [82.42, 16.74], [82.42, 16.90], [82.26, 16.90], [82.26, 16.74]]],
                }),
            ),
            RestrictedZone(
                name="Krishna Mangrove Protected Zone",
                zone_type="MPA",
                buffer_nm=2.5,
                center_lat=15.95,
                center_lon=81.10,
                radius_nm=5.5,
                polygon_geojson=json.dumps({
                    "type": "Polygon",
                    "coordinates": [[[81.02, 15.88], [81.18, 15.88], [81.18, 16.02], [81.02, 16.02], [81.02, 15.88]]],
                }),
            ),
            RestrictedZone(
                name="Bay of Bengal Offshore EEZ Limit",
                zone_type="EEZ",
                buffer_nm=10.0,
                center_lat=16.50,
                center_lon=85.50,
                radius_nm=25.0,
                polygon_geojson=json.dumps({
                    "type": "Polygon",
                    "coordinates": [[[85.10, 16.10], [85.90, 16.10], [85.90, 16.90], [85.10, 16.90], [85.10, 16.10]]],
                }),
            ),
        ]
        db.add_all(zones)

    if db.query(PFZSnapshot).count() == 0:
        pfz_points = [
            PFZSnapshot(
                name="Kakinada East Shelf PFZ-1",
                region="Andhra Pradesh Coast",
                lat=16.96,
                lon=82.58,
                sst_c=27.8,
                sst_gradient=0.92,
                chlorophyll_mg_m3=1.45,
                base_suitability_score=86.0,
            ),
            PFZSnapshot(
                name="Visakhapatnam South Front PFZ-2",
                region="Andhra Pradesh Coast",
                lat=17.48,
                lon=83.46,
                sst_c=27.4,
                sst_gradient=0.78,
                chlorophyll_mg_m3=1.18,
                base_suitability_score=79.5,
            ),
            PFZSnapshot(
                name="Machilipatnam Outer Edge PFZ-3",
                region="Andhra Pradesh Coast",
                lat=16.12,
                lon=81.48,
                sst_c=28.1,
                sst_gradient=0.84,
                chlorophyll_mg_m3=1.32,
                base_suitability_score=82.0,
            ),
        ]
        db.add_all(pfz_points)

    db.commit()
