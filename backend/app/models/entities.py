from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class VesselProfile(Base):
    __tablename__ = "vessel_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    max_safe_wave_m: Mapped[float] = mapped_column(Float, nullable=False)
    max_caution_wave_m: Mapped[float] = mapped_column(Float, nullable=False)
    max_safe_wind_kmh: Mapped[float] = mapped_column(Float, nullable=False)
    max_caution_wind_kmh: Mapped[float] = mapped_column(Float, nullable=False)
    max_range_nm: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)


class RestrictedZone(Base):
    __tablename__ = "restricted_zones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    zone_type: Mapped[str] = mapped_column(String(20), index=True, nullable=False)  # IMBL | EEZ | MPA
    buffer_nm: Mapped[float] = mapped_column(Float, nullable=False)
    center_lat: Mapped[float] = mapped_column(Float, nullable=False)
    center_lon: Mapped[float] = mapped_column(Float, nullable=False)
    radius_nm: Mapped[float] = mapped_column(Float, nullable=False)
    polygon_geojson: Mapped[str] = mapped_column(Text, nullable=False)


class PFZSnapshot(Base):
    __tablename__ = "pfz_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    region: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    sst_c: Mapped[float] = mapped_column(Float, nullable=False)
    sst_gradient: Mapped[float] = mapped_column(Float, nullable=False)
    chlorophyll_mg_m3: Mapped[float] = mapped_column(Float, nullable=False)
    base_suitability_score: Mapped[float] = mapped_column(Float, nullable=False)
    observed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class QueryLog(Base):
    __tablename__ = "query_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    query_text: Mapped[str] = mapped_column(Text, nullable=False)
    vessel_code: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    language: Mapped[str] = mapped_column(String(16), default="en", nullable=False)
    verdict: Mapped[str] = mapped_column(Text, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(24), index=True, nullable=False)
    safety_score: Mapped[float] = mapped_column(Float, nullable=False)
    trace_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
