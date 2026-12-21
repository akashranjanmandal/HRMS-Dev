"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { LayerGroup, Map } from "leaflet";

export interface Area { shape: "circle" | "polygon"; center_lat?: number | null; center_lng?: number | null; radius_m?: number | null; points?: [number, number][] | null }

/** Tap the map to place the centre of a circle, or to add corners of an area. */
export default function AreaMap({ area, onChange }: { area: Area; onChange: (a: Area) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const latest = useRef({ area, onChange });
  latest.current = { area, onChange };

  const draw = useRef<(fit: boolean) => void>(() => {});
  useEffect(() => {
    let gone = false;
    import("leaflet").then((L) => {
      if (gone || !box.current) return;
      const m = (map.current = L.map(box.current).setView([22.5, 82.5], 5));
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);
      layer.current = L.layerGroup().addTo(m);
      const colour = getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim();
      draw.current = (fit) => {
        const a = latest.current.area;
        const group = layer.current!.clearLayers();
        const points = a.points ?? [];
        if (a.shape === "circle" && a.center_lat != null && a.center_lng != null) {
          const c = L.circle([a.center_lat, a.center_lng], { radius: a.radius_m || 200, color: colour }).addTo(group);
          L.circleMarker([a.center_lat, a.center_lng], { radius: 4, color: colour, fillOpacity: 1 }).addTo(group);
          if (fit) m.fitBounds(c.getBounds(), { padding: [30, 30] });
        } else if (a.shape === "polygon" && points.length) {
          points.forEach((p) => L.circleMarker(p, { radius: 5, color: colour, fillOpacity: 1 }).addTo(group));
          if (points.length > 1) L.polygon(points, { color: colour }).addTo(group);
          if (fit) m.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 17 });
        } else if (fit && a.center_lat != null && a.center_lng != null) m.setView([a.center_lat, a.center_lng], 17);
      };
      m.on("click", ({ latlng }) => {
        const { area: a, onChange: change } = latest.current;
        const lat = +latlng.lat.toFixed(6), lng = +latlng.lng.toFixed(6);
        change(a.shape === "circle" ? { ...a, center_lat: lat, center_lng: lng } : { ...a, points: [...(a.points ?? []), [lat, lng]] });
      });
      draw.current(true);
      setTimeout(() => { m.invalidateSize(); draw.current(true); }, 250); // the dialog is still opening
    });
    return () => { gone = true; map.current?.remove(); map.current = null; };
  }, []);

  const centre = `${area.center_lat},${area.center_lng}`;
  useEffect(() => {
    if (!map.current) return;
    draw.current(false);
    if (!area.points?.length && area.center_lat != null && area.center_lng != null && !map.current.getBounds().contains([area.center_lat, area.center_lng])) draw.current(true);
  }, [area, centre]);

  return <div ref={box} className="isolate w-full h-80" style={{ borderRadius: "var(--radius)", border: "1px solid var(--color-line)" }} role="application" aria-label="Map for choosing the check-in area" />;
}
