import json

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.entities import PFZSnapshot, QueryLog, RestrictedZone, VesselProfile
from app.schemas.api import (
    PFZSnapshotRead,
    QueryLogRead,
    QueryRequest,
    QueryResponse,
    RestrictedZoneRead,
    VesselProfileRead,
)
from app.services.agents.graph import run_orca_workflow

router = APIRouter()


@router.get("/vessels", response_model=list[VesselProfileRead], tags=["vessels"])
def list_vessels(db: Session = Depends(get_db)) -> list[VesselProfile]:
    return db.query(VesselProfile).order_by(VesselProfile.max_safe_wave_m.asc()).all()


@router.get("/vessels/{code}", response_model=VesselProfileRead, tags=["vessels"])
def get_vessel(code: str, db: Session = Depends(get_db)) -> VesselProfile:
    vessel = db.query(VesselProfile).filter(VesselProfile.code == code).first()
    if not vessel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vessel profile '{code}' not found.",
        )
    return vessel


@router.get("/zones", response_model=list[RestrictedZoneRead], tags=["geospatial"])
def list_restricted_zones(db: Session = Depends(get_db)) -> list[RestrictedZone]:
    return db.query(RestrictedZone).order_by(RestrictedZone.id.asc()).all()


@router.get("/pfz", response_model=list[PFZSnapshotRead], tags=["ocean"])
def list_pfz_snapshots(db: Session = Depends(get_db)) -> list[PFZSnapshot]:
    return (
        db.query(PFZSnapshot)
        .order_by(PFZSnapshot.base_suitability_score.desc())
        .all()
    )


@router.post(
    "/query",
    response_model=QueryResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["queries"],
)
def create_query(payload: QueryRequest, db: Session = Depends(get_db)) -> QueryResponse:
    """Execute the 6-agent ORCA LangGraph pipeline and persist the verified result."""
    vessel = db.query(VesselProfile).filter(VesselProfile.code == payload.vessel_code).first()
    if not vessel:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown vessel_code '{payload.vessel_code}'.",
        )

    zones = db.query(RestrictedZone).all()
    snapshots = db.query(PFZSnapshot).all()

    result = run_orca_workflow(
        query=payload.query,
        lat=payload.lat,
        lon=payload.lon,
        vessel=vessel,
        zones=zones,
        pfz_snapshots=snapshots,
        time_window_hours=payload.time_window_hours,
        language=payload.language,
    )

    ocean = result["ocean"]
    geo = result["geospatial"]
    risk = result["risk"]
    rec = result["recommendation"]
    trace = result["trace"]
    assert ocean and geo and risk and rec

    log = QueryLog(
        query_text=payload.query,
        vessel_code=payload.vessel_code,
        lat=payload.lat,
        lon=payload.lon,
        language=payload.language,
        verdict=rec.verdict,
        risk_level=risk.risk_level.value,
        safety_score=risk.safety_score,
        trace_json=json.dumps([t.model_dump() for t in trace]),
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return QueryResponse(
        query_id=log.id,
        verdict=rec.verdict,
        risk_level=risk.risk_level,
        safety_score=risk.safety_score,
        vessel_code=payload.vessel_code,
        pfz_candidates=ocean.candidates,
        boundary_checks=geo.boundary_checks,
        risk_factors=risk.triggering_factors,
        hourly_forecast=risk.hourly_forecast,
        route_geojson=result["route_geojson"],
        citations=rec.citations,
        agent_trace=trace,
    )


# Note: MVP query history endpoints are intentionally shared (no multi-tenant auth layer yet).
@router.get("/queries", response_model=list[QueryLogRead], tags=["queries"])
def list_queries(limit: int = 20, db: Session = Depends(get_db)) -> list[QueryLog]:
    return (
        db.query(QueryLog)
        .order_by(QueryLog.created_at.desc())
        .limit(min(max(limit, 1), 100))
        .all()
    )


@router.get("/queries/{query_id}", response_model=QueryLogRead, tags=["queries"])
def get_query(query_id: int, db: Session = Depends(get_db)) -> QueryLog:
    record = db.query(QueryLog).filter(QueryLog.id == query_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Query log '{query_id}' not found.",
        )
    return record


@router.delete(
    "/queries/{query_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["queries"],
)
def delete_query(query_id: int, db: Session = Depends(get_db)) -> Response:
    record = db.query(QueryLog).filter(QueryLog.id == query_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Query log '{query_id}' not found.",
        )
    db.delete(record)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
