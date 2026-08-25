"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";

type RouteMapProps = {
  origin?: [number, number];
  destination?: [number, number];
  routeGeometry?: [number, number][];
  originLabel?: string;
  destinationLabel?: string;
};

const defaultOrigin: [number, number] = [19.1045, 72.9265];
const defaultDestination: [number, number] = [18.7546, 73.4062];
const defaultRoute: [number, number][] = [
  [19.1045, 72.9265], [19.0808, 72.957], [19.022, 73.02], [18.968, 73.12], [18.91, 73.22], [18.84, 73.31], [18.7546, 73.4062],
];

function FitRoute({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [28, 28], maxZoom: 11 });
  }, [map, points]);
  return null;
}

export default function RouteMap({ origin = defaultOrigin, destination = defaultDestination, routeGeometry = defaultRoute, originLabel = "Vikhroli", destinationLabel = "Lonavala" }: RouteMapProps) {
  const points = useMemo(() => routeGeometry.length > 1 ? routeGeometry : defaultRoute, [routeGeometry]);
  const startIcon = useMemo(() => L.divIcon({ className: "custom-map-marker", html: '<span class="map-marker start-marker"></span>', iconSize: [18, 18], iconAnchor: [9, 9] }), []);
  const endIcon = useMemo(() => L.divIcon({ className: "custom-map-marker", html: '<span class="map-marker end-marker"></span>', iconSize: [18, 18], iconAnchor: [9, 9] }), []);
  const center = points[Math.floor(points.length / 2)] || origin;

  return (
    <div className="route-map-card">
      <div className="map-heading"><span><span className="section-kicker">ROUTE OVERVIEW</span><strong>Most predictable route</strong></span><span className="map-badge">Live-ready</span></div>
      <div className="map-canvas">
        <MapContainer center={center} zoom={10} scrollWheelZoom={false} zoomControl={true} className="leaflet-map" attributionControl={false}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Polyline positions={points} pathOptions={{ color: "#173f3a", weight: 5, opacity: 0.92 }} />
          <Polyline positions={points} pathOptions={{ color: "#c9dd55", weight: 2, opacity: 1, dashArray: "4 9" }} />
          <Marker position={origin} icon={startIcon} />
          <Marker position={destination} icon={endIcon} />
          <FitRoute points={points} />
        </MapContainer>
        <div className="map-route-label map-origin-label"><span className="map-label-dot start-dot"></span><span><small>START</small>{originLabel}</span></div>
        <div className="map-route-label map-destination-label"><span className="map-label-dot end-dot"></span><span><small>DESTINATION</small>{destinationLabel}</span></div>
      </div>
      <div className="map-footer"><span><span className="map-legend-line"></span> Recommended route</span><span>OpenStreetMap</span></div>
    </div>
  );
}
