import { useEffect, useRef } from "react";
import L from "leaflet";
import type { BoundaryCheck, PFZCandidate, RestrictedZone } from "../types/orca";

interface MarineMapProps {
  originLat: number;
  originLon: number;
  pfzCandidates: PFZCandidate[];
  routeGeoJson?: GeoJSON.FeatureCollection;
  zones: RestrictedZone[];
  boundaryChecks: BoundaryCheck[];
}

export function MarineMap({
  originLat,
  originLon,
  pfzCandidates,
  routeGeoJson,
  zones,
  boundaryChecks,
}: MarineMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [originLat, originLon],
      zoom: 9,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 18,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const timer = setTimeout(() => map.invalidateSize(), 250);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [originLat, originLon]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [[originLat, originLon]];

    // Restricted zones (MPA / EEZ polygons)
    const violatedSet = new Set(
      boundaryChecks.filter((b) => b.is_violation).map((b) => b.zone_name)
    );
    zones.forEach((zone) => {
      try {
        const geo = JSON.parse(zone.polygon_geojson) as GeoJSON.GeoJsonObject;
        const isViolated = violatedSet.has(zone.name);
        L.geoJSON(geo, {
          style: {
            color: isViolated ? "#ef4444" : zone.zone_type === "EEZ" ? "#f59e0b" : "#10b981",
            weight: isViolated ? 2.5 : 1.5,
            fillOpacity: isViolated ? 0.25 : 0.12,
            dashArray: isViolated ? undefined : "6 4",
          },
        })
          .bindPopup(
            `<strong>${zone.name}</strong><br/>Type: ${zone.zone_type}<br/>Buffer: ${zone.buffer_nm} nm<br/>Status: ${isViolated ? "VIOLATION" : "Clear"}`
          )
          .addTo(group);
      } catch {
        // skip invalid GeoJSON
      }
    });

    // Recommended route GeoJSON
    if (routeGeoJson && routeGeoJson.features?.length) {
      L.geoJSON(routeGeoJson, {
        filter: (f) => f.geometry.type === "LineString",
        style: { color: "#60a5fa", weight: 3, dashArray: "8 6" },
      }).addTo(group);
    }

    // Origin marker
    L.circleMarker([originLat, originLon], {
      radius: 7,
      color: "#ffffff",
      weight: 2,
      fillColor: "#3b82f6",
      fillOpacity: 1,
    })
      .bindPopup(`<strong>Vessel Origin</strong><br/>${originLat.toFixed(2)}°N, ${originLon.toFixed(2)}°E`)
      .addTo(group);

    // PFZ Candidate markers
    pfzCandidates.forEach((pfz, idx) => {
      boundsPoints.push([pfz.lat, pfz.lon]);
      L.circleMarker([pfz.lat, pfz.lon], {
        radius: idx === 0 ? 9 : 6.5,
        color: idx === 0 ? "#93c5fd" : "#2dd4bf",
        weight: 2,
        fillColor: idx === 0 ? "#2563eb" : "#0d9488",
        fillOpacity: 0.85,
      })
        .bindPopup(
          `<strong>${pfz.name}</strong><br/>Suitability: ${pfz.suitability_score}/100<br/>SST: ${pfz.sst_c}°C · Chl-a: ${pfz.chlorophyll_mg_m3}<br/>${pfz.distance_nm ?? "—"} nm @ ${pfz.bearing_deg ?? "—"}°`
        )
        .addTo(group);
    });

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [48, 48], maxZoom: 11 });
    } else {
      map.setView([originLat, originLon], 9);
    }
  }, [originLat, originLon, pfzCandidates, routeGeoJson, zones, boundaryChecks]);

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-xl border border-white/10">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-full border border-white/15 bg-[#05080f]/80 px-3 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-md">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />Origin</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-teal-400" />PFZ Zone</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" />MPA Clear</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />Violation</span>
      </div>
    </div>
  );
}
