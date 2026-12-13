"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";

interface MapPickerProps {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  onChange?: (lat: number, lon: number) => void;
}

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export default function MapPicker({
  latitude,
  longitude,
  radiusMeters,
  onChange,
}: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);
  const satelliteLayerRef = useRef<L.TileLayer | null>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [satellite, setSatellite] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([latitude, longitude], 17);

    const street = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });
    const sat = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 19,
      }
    );

    street.addTo(map);
    streetLayerRef.current = street;
    satelliteLayerRef.current = sat;

    const pinIcon = L.divIcon({
      className: "custom-pin-icon",
      html: `<div style="width:22px;height:22px;border-radius:50%;background:#4f46e5;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(79,70,229,0.5);"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    const marker = L.marker([latitude, longitude], {
      draggable: Boolean(onChange),
      icon: pinIcon,
    }).addTo(map);

    const circle = L.circle([latitude, longitude], {
      radius: radiusMeters,
      color: "#4f46e5",
      weight: 2,
      fillColor: "#4f46e5",
      fillOpacity: 0.18,
    }).addTo(map);

    if (onChange) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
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
      mapRef.current.flyTo([latitude, longitude], mapRef.current.getZoom(), {
        duration: 0.5,
      });
    }
  }, [latitude, longitude, radiusMeters]);

  useEffect(() => {
    const map = mapRef.current;
    const street = streetLayerRef.current;
    const sat = satelliteLayerRef.current;
    if (!map || !street || !sat) return;
    if (satellite) {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [satellite]);

  async function handleSearch() {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
          query.trim()
        )}`
      );
      const data = (await res.json()) as SearchResult[];
      setResults(data);
    } finally {
      setSearching(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation || !onChange) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div style={{ display: "grid", gap: "0.6rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <input
          type="text"
          className="input"
          style={{ flex: 1, minWidth: 220 }}
          placeholder="Search place, address, landmark (e.g. Connaught Place Delhi)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
        />
        <button type="button" className="btn btnPrimary" onClick={handleSearch} disabled={searching}>
          {searching ? "Searching..." : "Search Place"}
        </button>
        <button type="button" className="btn btnGold" onClick={locateMe}>
          My Location
        </button>
        <button
          type="button"
          className="btn btnOutline"
          onClick={() => setSatellite((s) => !s)}
        >
          {satellite ? "Street View" : "Satellite View"}
        </button>
      </div>

      {results.length > 0 && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: 8,
            background: "#fff",
            maxHeight: 180,
            overflowY: "auto",
          }}
        >
          {results.map((r) => (
            <button
              key={r.place_id}
              type="button"
              onClick={() => {
                onChange?.(
                  Number(parseFloat(r.lat).toFixed(6)),
                  Number(parseFloat(r.lon).toFixed(6))
                );
                setResults([]);
                setQuery(r.display_name);
              }}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "0.6rem 0.85rem",
                border: "none",
                borderBottom: "1px solid var(--border)",
                background: "transparent",
                cursor: "pointer",
                fontSize: "0.86rem",
              }}
            >
              {r.display_name}
            </button>
          ))}
        </div>
      )}

      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: 380,
          borderRadius: 10,
          border: "1px solid var(--border)",
          overflow: "hidden",
        }}
      />
    </div>
  );
}
