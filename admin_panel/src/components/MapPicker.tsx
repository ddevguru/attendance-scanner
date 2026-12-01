"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";

interface MapPickerProps {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  onChange?: (lat: number, lon: number) => void;
}

export default function MapPicker({
  latitude,
  longitude,
  radiusMeters,
  onChange,
}: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([latitude, longitude], 17);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 7,
      color: "#002350",
      fillColor: "#D2AE39",
      fillOpacity: 1,
    }).addTo(map);

    const circle = L.circle([latitude, longitude], {
      radius: radiusMeters,
      color: "#002350",
      fillColor: "#D2AE39",
      fillOpacity: 0.2,
    }).addTo(map);

    if (onChange) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current && circleRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      circleRef.current.setLatLng([latitude, longitude]);
      circleRef.current.setRadius(radiusMeters);
      mapRef.current.panTo([latitude, longitude]);
    }
  }, [latitude, longitude, radiusMeters]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: 320,
        borderRadius: 8,
        border: "1px solid var(--border)",
        overflow: "hidden",
      }}
    />
  );
}

