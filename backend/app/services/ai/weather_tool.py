from datetime import datetime, timezone
from typing import Any
import httpx

from app.core.config import get_settings
from app.schemas.agents import WeatherOutput


def _align_hourly_forecast(
    m_hourly: dict[str, Any],
    w_hourly: dict[str, Any],
    hours: int,
    now_utc: datetime | None = None,
) -> list[dict[str, float]]:
    """Align marine and wind hourly arrays by future ISO timestamp, rejecting null values."""
    ref_time = (now_utc or datetime.now(timezone.utc)).replace(minute=0, second=0, microsecond=0, tzinfo=None)
    m_times = m_hourly.get("time") or []
    m_waves = m_hourly.get("wave_height") or []
    m_swells = m_hourly.get("swell_wave_period") or []

    w_times = w_hourly.get("time") or []
    w_winds = w_hourly.get("wind_speed_10m") or []

    wind_by_time: dict[str, float] = {}
    for t_str, wind_val in zip(w_times, w_winds):
        if wind_val is not None:
            wind_by_time[t_str] = float(wind_val)

    aligned: list[dict[str, float]] = []
    seen_offsets: set[int] = set()
    for t_str, wave_val, swell_val in zip(m_times, m_waves, m_swells):
        try:
            ts = datetime.fromisoformat(t_str).replace(tzinfo=None)
        except ValueError:
            continue
        offset = int((ts - ref_time).total_seconds() // 3600)
        if offset < 0 or offset >= hours or offset in seen_offsets:
            continue
        wind_val = wind_by_time.get(t_str)
        if wave_val is None or swell_val is None or wind_val is None:
            continue
        seen_offsets.add(offset)
        aligned.append(
            {
                "hour_offset": offset,
                "wave_height_m": float(wave_val),
                "wind_kmh": wind_val,
                "swell_period_s": float(swell_val),
            }
        )

    aligned.sort(key=lambda pt: pt["hour_offset"])
    return aligned


def fetch_marine_weather(
    lat: float,
    lon: float,
    time_window_hours: int = 24,
) -> tuple[WeatherOutput, list[dict[str, float]]]:
    """Fetch live marine + wind forecast from Open-Meteo, with deterministic fallback if unavailable."""
    settings = get_settings()
    hours = min(max(time_window_hours, 1), 72)

    try:
        with httpx.Client(timeout=5.0) as client:
            marine_resp = client.get(
                settings.open_meteo_marine_url,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "hourly": "wave_height,swell_wave_period",
                    "forecast_days": 4,
                    "timezone": "UTC",
                },
            )
            weather_resp = client.get(
                settings.open_meteo_weather_url,
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "hourly": "wind_speed_10m",
                    "forecast_days": 4,
                    "timezone": "UTC",
                },
            )
            marine_resp.raise_for_status()
            weather_resp.raise_for_status()

            series = _align_hourly_forecast(
                marine_resp.json().get("hourly", {}),
                weather_resp.json().get("hourly", {}),
                hours,
            )

            # Require complete valid coverage before issuing a live-data assessment
            if len(series) >= hours:
                peak_wave = max(pt["wave_height_m"] for pt in series)
                peak_wind = max(pt["wind_kmh"] for pt in series)
                avg_swell = round(sum(pt["swell_period_s"] for pt in series) / len(series), 1)
                alerts: list[str] = []
                if peak_wave >= 2.0:
                    alerts.append(f"High wave advisory: peak {peak_wave:.1f}m in next {hours}h.")
                if peak_wind >= 35.0:
                    alerts.append(f"Strong wind advisory: peak {peak_wind:.1f} km/h in next {hours}h.")

                return (
                    WeatherOutput(
                        wave_height_m=round(peak_wave, 2),
                        wind_kmh=round(peak_wind, 1),
                        swell_period_s=avg_swell,
                        alerts=alerts,
                        source="open-meteo-marine",
                    ),
                    series,
                )
    except Exception:
        pass

    fallback_series = [
        {
            "hour_offset": i,
            "wave_height_m": round(1.1 + 0.15 * ((i % 12) / 12.0), 2),
            "wind_kmh": round(19.0 + 4.0 * ((i % 10) / 10.0), 1),
            "swell_period_s": 7.5,
        }
        for i in range(hours)
    ]
    return (
        WeatherOutput(
            wave_height_m=1.25,
            wind_kmh=23.0,
            swell_period_s=7.5,
            alerts=["Live marine forecast unavailable; using fallback baseline (do not treat as safe clearance)."],
            source="open-meteo-fallback",
        ),
        fallback_series,
    )
