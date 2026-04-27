"use client";

import { useEffect } from "react";
import type { LatLngBoundsExpression } from "leaflet";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { LocateFixed, Map, Navigation, RotateCcw } from "lucide-react";
import type { BranchResult } from "@/app/api/branches/route";
import { formatDays, formatScore } from "@/lib/format";

type LocationPoint = {
  lat: number;
  lon: number;
};

function FitBounds({
  branches,
  userLocation,
}: {
  branches: BranchResult[];
  userLocation: LocationPoint;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map.getContainer()) return;

    const points = [
      [userLocation.lat, userLocation.lon] as [number, number],
      ...branches
      .filter((branch) => branch.lat !== null && branch.lon !== null)
      .map((branch) => [branch.lat as number, branch.lon as number] as [number, number]),
    ];

    if (points.length === 1) {
      map.setView(points[0], 13, { animate: false });
      return;
    }

    map.fitBounds(points as LatLngBoundsExpression, {
      padding: [28, 28],
      animate: false,
    });

  }, [branches, map, userLocation.lat, userLocation.lon]);

  return null;
}

function getMapBounds(branches: BranchResult[], userLocation: LocationPoint) {
  return [
    [userLocation.lat, userLocation.lon] as [number, number],
    ...branches
      .filter((branch) => branch.lat !== null && branch.lon !== null)
      .map((branch) => [branch.lat as number, branch.lon as number] as [number, number]),
  ];
}

function fitMapToBranches(
  map: ReturnType<typeof useMap>,
  branches: BranchResult[],
  userLocation: LocationPoint,
) {
  const points = getMapBounds(branches, userLocation);

  if (points.length === 1) {
    map.setView(points[0], 13, { animate: false });
    return;
  }

  map.fitBounds(points as LatLngBoundsExpression, {
    padding: [28, 28],
    animate: false,
  });
}

function MapControls({
  branches,
  userLocation,
}: {
  branches: BranchResult[];
  userLocation: LocationPoint;
}) {
  const map = useMap();

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-[500] grid gap-2">
      <button
        type="button"
        className="pointer-events-auto inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs font-semibold shadow-md transition-colors hover:bg-accent"
        onClick={() => fitMapToBranches(map, branches, userLocation)}
      >
        <RotateCcw className="size-3.5" aria-hidden="true" />
        Reset view
      </button>
      <button
        type="button"
        className="pointer-events-auto inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs font-semibold shadow-md transition-colors hover:bg-accent"
        onClick={() => map.setView([userLocation.lat, userLocation.lon], 15, { animate: false })}
      >
        <LocateFixed className="size-3.5" aria-hidden="true" />
        My location
      </button>
    </div>
  );
}

export function DealershipMap({
  branches,
  userLocation,
}: {
  branches: BranchResult[];
  userLocation: LocationPoint;
}) {
  const mappableBranches = branches.filter(
    (branch) => branch.lat !== null && branch.lon !== null,
  );

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-lg shadow-primary/5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-secondary/45 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Map className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Map view</h3>
            <p className="text-xs text-muted-foreground">
              {mappableBranches.length} mappable dealership{mappableBranches.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs text-muted-foreground">
          <Navigation className="size-3.5 text-primary" aria-hidden="true" />
          Location aware
        </div>
      </div>
      <div className="h-[26rem] w-full">
        <MapContainer
          center={[userLocation.lat, userLocation.lon]}
          zoom={13}
          scrollWheelZoom={false}
          zoomAnimation={false}
          fadeAnimation={false}
          markerZoomAnimation={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds branches={mappableBranches} userLocation={userLocation} />
          <MapControls branches={mappableBranches} userLocation={userLocation} />
          <CircleMarker
            center={[userLocation.lat, userLocation.lon]}
            pathOptions={{
              color: "#111111",
              weight: 3,
              fillColor: "#f5f5f5",
              fillOpacity: 0.9,
            }}
            radius={10}
          >
            <Popup>
              <div className="text-sm">
                <p className="font-semibold">Your location</p>
              </div>
            </Popup>
          </CircleMarker>
          {mappableBranches.map((branch) => (
            <CircleMarker
              key={branch.osm_id}
              center={[branch.lat as number, branch.lon as number]}
              pathOptions={{
                color: "#111111",
                weight: 2,
                fillColor: "#737373",
                fillOpacity: 0.9,
              }}
              radius={9}
            >
              <Popup>
                <div className="grid gap-1 text-sm">
                  <p className="font-semibold">{branch.name}</p>
                  {branch.city || branch.province ? (
                    <p className="text-muted-foreground">
                      {[branch.city, branch.province].filter(Boolean).join(", ")}
                    </p>
                  ) : null}
                  {branch.address ? (
                    <p className="text-muted-foreground">{branch.address}</p>
                  ) : null}
                  {branch.summary ? (
                    <p>
                      Score {formatScore(branch.summary.overall_score)} · OR/CR{" "}
                      {formatDays(branch.summary.median_orcr_days)} · Plate{" "}
                      {formatDays(branch.summary.median_plate_days)}
                    </p>
                  ) : (
                    <p>No timing reports yet.</p>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
