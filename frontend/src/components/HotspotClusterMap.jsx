import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { API_BASE_URL } from "../services/api";

const DISTINCT_DOT_COLORS = [
  "#ef4444", // red
  "#2563eb", // blue
  "#f59e0b", // amber
  "#9333ea", // purple
  "#0d9488", // teal
  "#ec4899", // pink
  "#ea580c", // orange
  "#16a34a", // green
  "#4f46e5", // indigo
  "#0891b2"  // cyan
];

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function offsetLatLng(lat, lng, meters, angleRad) {
  const dLat = (meters * Math.cos(angleRad)) / 111320;
  const dLng = (meters * Math.sin(angleRad)) / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lat + dLat, lng + dLng];
}

function createClusterBadgeIcon(count) {
  return L.divIcon({
    className: "",
    html: `<div style="width:26px;height:26px;border-radius:50%;background:#b91c1c;color:#ffffff;border:2px solid #ffffff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${count}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
}

function FitIssuesMap({ issues, defaultCenter }) {
  const map = useMap();
  useEffect(() => {
    const valid = issues.filter(
      (i) => Number.isFinite(Number(i.lat)) && Number.isFinite(Number(i.lng))
    );
    if (valid.length === 0) {
      map.setView(defaultCenter, 13);
      return;
    }
    if (valid.length === 1) {
      map.setView([Number(valid[0].lat), Number(valid[0].lng)], 16);
      return;
    }
    const bounds = valid.map((i) => [Number(i.lat), Number(i.lng)]);
    map.fitBounds(bounds, { padding: [45, 45], maxZoom: 17 });
  }, [issues, map, defaultCenter]);
  return null;
}

const DEFAULT_CENTER = [25.32, 82.986];

export default function HotspotClusterMap({
  issues = [],
  heightClass = "h-[340px]",
  defaultCenter = DEFAULT_CENTER,
  showDepartment = false
}) {
  // Group spatially close complaints (~35m) so overlapping dots fan out visibly with a cluster count badge
  const spotGroups = useMemo(() => {
    const groups = [];
    const SAME_SPOT_METERS = 35;

    for (let i = 0; i < issues.length; i++) {
      const it = issues[i];
      const lat = Number.isFinite(Number(it.lat)) ? Number(it.lat) : defaultCenter[0];
      const lng = Number.isFinite(Number(it.lng)) ? Number(it.lng) : defaultCenter[1];
      const dotColor = DISTINCT_DOT_COLORS[i % DISTINCT_DOT_COLORS.length];

      const existing = groups.find(
        (g) => haversineMeters(g.lat, g.lng, lat, lng) <= SAME_SPOT_METERS
      );

      if (existing) {
        existing.items.push({ ...it, lat, lng, dotColor });
      } else {
        groups.push({
          key: `spot-${it.tracking_id || it.id || i}`,
          lat,
          lng,
          items: [{ ...it, lat, lng, dotColor }]
        });
      }
    }

    // Compute display coordinates (spiderfy ring when >= 2 complaints share the same spot)
    return groups.map((g) => {
      const count = g.items.length;
      const positioned = g.items.map((item, idx) => {
        if (count === 1) {
          return { ...item, displayLat: item.lat, displayLng: item.lng };
        }
        const radiusMeters = Math.min(34, 16 + count * 3);
        const angle = (2 * Math.PI * idx) / count;
        const [displayLat, displayLng] = offsetLatLng(g.lat, g.lng, radiusMeters, angle);
        return { ...item, displayLat, displayLng };
      });
      return { ...g, count, items: positioned };
    });
  }, [issues, defaultCenter]);

  return (
    <div className={`${heightClass} w-full border border-gray-200 overflow-hidden relative z-0 isolate`}>
      <MapContainer
        center={defaultCenter}
        zoom={13}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitIssuesMap issues={issues} defaultCenter={defaultCenter} />

        {spotGroups.map((group) => (
          <div key={group.key}>
            {/* Cluster Halo + Center Count Badge when multiple complaints are at the same spot */}
            {group.count >= 2 && (
              <>
                <CircleMarker
                  center={[group.lat, group.lng]}
                  radius={32}
                  pathOptions={{
                    color: "#b91c1c",
                    fillColor: "#ef4444",
                    fillOpacity: 0.14,
                    weight: 2,
                    dashArray: "5 4"
                  }}
                />
                <Marker
                  position={[group.lat, group.lng]}
                  icon={createClusterBadgeIcon(group.count)}
                >
                  <Tooltip direction="top" offset={[0, -12]}>
                    <span>{group.count} complaints raised at this location</span>
                  </Tooltip>
                  <Popup>
                    <div className="text-xs max-w-[230px] space-y-1.5">
                      <div className="font-bold text-red-700">
                        {group.count} Reports at Same Location
                      </div>
                      <p className="text-gray-500">
                        {group.items[0]?.area || "Reported Location"}
                      </p>
                      <div className="space-y-1 max-h-36 overflow-y-auto border-t border-gray-100 pt-1">
                        {group.items.map((item) => (
                          <div key={item.tracking_id || item.id} className="flex items-center gap-1.5">
                            <span
                              style={{ backgroundColor: item.dotColor }}
                              className="w-2.5 h-2.5 inline-block shrink-0"
                            />
                            <span className="font-mono font-bold text-gray-800">
                              {item.tracking_id}
                            </span>
                            <span className="text-gray-500 uppercase text-[10px]">
                              ({item.status})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              </>
            )}

            {/* Individual Distinct-Colored Dot for Every Complaint */}
            {group.items.map((it) => (
              <CircleMarker
                key={it.tracking_id || it.id}
                center={[it.displayLat, it.displayLng]}
                radius={it.priority === "High" ? 11 : 9}
                pathOptions={{
                  color: "#ffffff",
                  fillColor: it.dotColor,
                  fillOpacity: 0.95,
                  weight: 2
                }}
              >
                <Tooltip direction="top" offset={[0, -6]}>
                  <span>
                    {it.tracking_id} ({it.status})
                  </span>
                </Tooltip>
                <Popup>
                  <div className="text-xs max-w-[210px]">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        style={{ backgroundColor: it.dotColor }}
                        className="w-2.5 h-2.5 inline-block shrink-0"
                      />
                      <span className="font-mono font-bold text-green-700">
                        {it.tracking_id}
                      </span>
                    </div>
                    <strong className="block text-gray-900 mb-1">{it.title}</strong>
                    <p className="text-gray-500 mb-1">{it.area || it.landmark}</p>
                    {showDepartment && it.department_name && (
                      <p className="text-gray-600 mb-1">
                        <strong>Dept:</strong> {it.department_name}
                      </p>
                    )}
                    <span className="font-semibold uppercase text-[11px] block text-gray-700">
                      Status: {it.status} • Priority: {it.priority}
                    </span>
                    {group.count >= 2 && (
                      <span className="text-[11px] font-bold text-red-700 block mt-0.5">
                        {group.count} reports at this location
                      </span>
                    )}
                    {it.image_url && (
                      <img
                        src={it.image_url.startsWith("http") ? it.image_url : `${API_BASE_URL}${it.image_url}`}
                        alt="Evidence"
                        className="w-full h-16 object-cover mt-2 border"
                      />
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </div>
        ))}
      </MapContainer>
    </div>
  );
}
