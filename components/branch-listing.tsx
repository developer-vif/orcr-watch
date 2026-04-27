"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  Annoyed,
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  Frown,
  Laugh,
  MapPin,
  Meh,
  Search,
  Smile,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { BranchResult } from "@/app/api/branches/route";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDays, formatScore } from "@/lib/format";
import type { OsmResult } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEFAULT_LAT = 14.5995;
const DEFAULT_LON = 120.9842;
const SEARCH_PAGE_SIZE = 8;
const TILE_PREVIEW_ZOOM = 16;
const DealershipMap = dynamic(
  () => import("@/components/dealership-map").then((mod) => mod.DealershipMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[24rem] animate-pulse rounded-2xl border bg-muted/40" />
    ),
  },
);

function nameToShade(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (name.charCodeAt(i) + ((h << 5) - h)) | 0;
  return 22 + (Math.abs(h) % 30);
}

function lonToTileX(lon: number, zoom: number) {
  return Math.floor(((lon + 180) / 360) * 2 ** zoom);
}

function latToTileY(lat: number, zoom: number) {
  const latRad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      2 ** zoom,
  );
}

function TilePreview({ branch }: { branch: BranchResult }) {
  if (branch.lat === null || branch.lon === null) return null;

  const centerX = lonToTileX(branch.lon, TILE_PREVIEW_ZOOM);
  const centerY = latToTileY(branch.lat, TILE_PREVIEW_ZOOM);
  const tiles = [-1, 0, 1].flatMap((rowOffset) =>
    [-1, 0, 1].map((colOffset) => ({
      key: `${rowOffset}:${colOffset}`,
      x: centerX + colOffset,
      y: centerY + rowOffset,
    })),
  );

  return (
    <div className="relative h-full w-full bg-neutral-200">
      <div className="grid h-full w-full scale-110 grid-cols-3 grid-rows-3 opacity-95">
        {tiles.map((tile) => (
          <Image
            key={tile.key}
            src={`https://tile.openstreetmap.org/${TILE_PREVIEW_ZOOM}/${tile.x}/${tile.y}.png`}
            alt=""
            aria-hidden="true"
            width={256}
            height={256}
            unoptimized
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ))}
      </div>
      <span className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black shadow-md" />
    </div>
  );
}

function formatReportCount(count: number) {
  return `${count} approved report${count === 1 ? "" : "s"}`;
}

type ScoreBadge = {
  Icon: LucideIcon;
  className: string;
};

function getScoreBadge(score: number | null | undefined): ScoreBadge {
  if (score == null) {
    return {
      Icon: Meh,
      className: "border-0 bg-neutral-700 text-white shadow-lg backdrop-blur-sm",
    };
  }

  if (score < 35) {
    return {
      Icon: Frown,
      className: "border-0 bg-black text-white shadow-lg backdrop-blur-sm",
    };
  }

  if (score < 60) {
    return {
      Icon: Annoyed,
      className: "border-0 bg-neutral-800 text-white shadow-lg backdrop-blur-sm",
    };
  }

  if (score < 75) {
    return {
      Icon: Smile,
      className: "border-0 bg-neutral-500 text-white shadow-lg backdrop-blur-sm",
    };
  }

  if (score < 85) {
    return {
      Icon: Smile,
      className: "border-0 bg-neutral-300 text-black shadow-lg backdrop-blur-sm",
    };
  }

  return {
    Icon: Laugh,
    className: "border-0 bg-white text-black shadow-lg ring-1 ring-black/15 backdrop-blur-sm",
  };
}

function BranchCard({ branch }: { branch: BranchResult }) {
  const shade = nameToShade(branch.name);
  const summary = branch.summary;
  const approvedReportCount = summary?.approved_submission_count ?? 0;
  const scoreBadge = getScoreBadge(summary?.overall_score);
  const ScoreIcon = scoreBadge.Icon;
  const selectedBranch: OsmResult = {
    osm_id: branch.osm_id,
    name: branch.name,
    city: branch.city,
    province: branch.province,
    address: branch.address,
    lat: branch.lat,
    lon: branch.lon,
    summary,
  };

  function handleSubmitReport() {
    window.dispatchEvent(
      new CustomEvent<OsmResult>("orcr:select-dealership", {
        detail: selectedBranch,
      }),
    );
  }

  return (
    <article className="group overflow-hidden rounded-lg border bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10">
      {/* Shop image or map thumbnail */}
      <div className="relative h-40 w-full overflow-hidden bg-muted">
        {branch.lat !== null && branch.lon !== null ? (
          <TilePreview branch={branch} />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{
              background: `linear-gradient(135deg, hsl(0 0% ${shade + 24}%), hsl(0 0% ${shade}%))`,
            }}
          >
            <span className="text-5xl font-bold text-white/80 select-none">
              {branch.name.charAt(0).toUpperCase()}
            </span>
            {branch.lat !== null && branch.lon !== null ? (
              <span className="absolute bottom-3 left-3 rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {branch.lat.toFixed(3)}, {branch.lon.toFixed(3)}
              </span>
            ) : null}
          </div>
        )}
        {summary ? (
          <div className="absolute right-3 top-3">
            <Badge
              className={cn("gap-1", scoreBadge.className)}
              title="OR/CR + plate timing score from approved reports."
              aria-label={`OR/CR and plate timing score: ${formatScore(summary.overall_score)}`}
            >
              <ScoreIcon className="size-4" aria-hidden="true" strokeWidth={2.5} />
              <span>{formatScore(summary.overall_score)}</span>
            </Badge>
          </div>
        ) : null}
      </div>

      {/* Card body */}
      <div className="flex min-h-[17rem] flex-col gap-4 p-4">
        <div>
          <div className="mb-2 flex items-start gap-2">
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Building2 className="size-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold leading-tight">{branch.name}</h3>
              <p className="mt-1 text-xs font-medium text-primary">
                {formatReportCount(approvedReportCount)}
              </p>
            </div>
          </div>
          {branch.city || branch.province ? (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {[branch.city, branch.province].filter(Boolean).join(", ")}
            </p>
          ) : null}
          {branch.address ? (
            <p className="text-xs text-muted-foreground">{branch.address}</p>
          ) : null}
        </div>

        {summary ? (
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-md border bg-secondary/40 px-3 py-2">
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Timer className="size-3" aria-hidden="true" />
                OR/CR median
              </p>
              <p className="font-semibold">{formatDays(summary.median_orcr_days)}</p>
            </div>
            <div className="rounded-md border bg-secondary/40 px-3 py-2">
              <p className="text-xs text-muted-foreground">Plate median</p>
              <p className="font-semibold">{formatDays(summary.median_plate_days)}</p>
            </div>
          </div>
        ) : (
          <p className="rounded-md border border-dashed bg-secondary/25 p-3 text-xs text-muted-foreground">
            No timing reports yet. Be the first to add a verified timing signal.
          </p>
        )}

        <Button asChild size="sm" variant="outline" className="mt-auto w-fit">
          <a href="#submit" onClick={handleSubmitReport}>
            Submit report
            <ArrowRight aria-hidden="true" />
          </a>
        </Button>
      </div>
    </article>
  );
}


type GeoState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "loading" }
  | { status: "done"; branches: BranchResult[] }
  | { status: "error"; message: string };

type SearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "done"; results: BranchResult[] };

export function BranchListing({ initialBranches = [] }: { initialBranches?: BranchResult[] }) {
  const hasInitialBranches = initialBranches.length > 0;
  const [userLocation, setUserLocation] = useState({ lat: DEFAULT_LAT, lon: DEFAULT_LON });
  const [geo, setGeo] = useState<GeoState>(
    hasInitialBranches
      ? { status: "done", branches: initialBranches }
      : { status: "locating" },
  );
  const [filter, setFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const [searchPage, setSearchPage] = useState(1);

  useEffect(() => {
    let cancelled = false;

    async function loadNearby(lat: number, lon: number) {
      setUserLocation({ lat, lon });
      setGeo({ status: "loading" });
      try {
        const res = await fetch(`/api/branches?lat=${lat}&lon=${lon}`);
        const data: BranchResult[] = res.ok ? await res.json() : [];
        if (!cancelled) {
          setGeo({ status: "done", branches: data });
        }
      } catch {
        if (!cancelled) {
          setGeo({
            status: "error",
            message: "We couldn’t load nearby dealerships. Search by dealership name below.",
          });
        }
      }
    }

    if (hasInitialBranches) {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          setUserLocation({ lat: latitude, lon: longitude });
          void loadNearby(latitude, longitude);
        },
        () => {},
        { timeout: 10000 },
      );
      return () => {
        cancelled = true;
      };
    }

    if (!navigator.geolocation) {
      void loadNearby(DEFAULT_LAT, DEFAULT_LON);
      return () => {
        cancelled = true;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserLocation({ lat: latitude, lon: longitude });
        void loadNearby(latitude, longitude);
      },
      () => {
        setUserLocation({ lat: DEFAULT_LAT, lon: DEFAULT_LON });
        void loadNearby(DEFAULT_LAT, DEFAULT_LON);
      },
      { timeout: 10000 },
    );

    return () => {
      cancelled = true;
    };
  }, [hasInitialBranches]);

  // Text search via Nominatim (for when geo has no results or is unavailable)
  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchPage(1);
    setSearch({ status: "searching" });
    fetch(`/api/dealerships?q=${encodeURIComponent(searchQuery)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data: BranchResult[]) =>
        setSearch({
          status: "done",
          results: data,
        }),
      )
      .catch(() => setSearch({ status: "done", results: [] }));
  }

  const geoBranches =
    geo.status === "done"
      ? geo.branches.filter(
          (b) =>
            !filter ||
            b.name.toLowerCase().includes(filter.toLowerCase()) ||
            b.city.toLowerCase().includes(filter.toLowerCase()) ||
            b.province.toLowerCase().includes(filter.toLowerCase()),
        )
      : [];

  const hasGeoBranches = geo.status === "done" && geo.branches.length > 0;
  const activeBranches =
    search.status === "done" && search.results.length > 0
      ? search.results
      : geoBranches;
  const mapBranches =
    search.status === "done" && search.results.length > 0
      ? search.results
      : geoBranches;
  const cardBranches = activeBranches.slice(
    (searchPage - 1) * SEARCH_PAGE_SIZE,
    searchPage * SEARCH_PAGE_SIZE,
  );
  const showCards = cardBranches.length > 0;
  const totalSearchPages = Math.ceil(activeBranches.length / SEARCH_PAGE_SIZE);

  return (
    <div className="grid gap-6">
      <div className="rounded-lg border bg-card p-4 shadow-sm">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder="Search a dealership manually..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline" disabled={search.status === "searching"}>
            {search.status === "searching" ? "Searching..." : "Search"}
          </Button>
        </form>
      </div>

      <div className="grid gap-3">
        <DealershipMap branches={mapBranches} userLocation={userLocation} />
        {(geo.status === "idle" || geo.status === "locating") && (
          <p className="animate-pulse text-sm text-muted-foreground">Getting your location...</p>
        )}
        {geo.status === "loading" && (
          <p className="animate-pulse text-sm text-muted-foreground">Searching OpenStreetMap for nearby dealerships...</p>
        )}
        {hasGeoBranches ? (
          <p className="text-sm text-muted-foreground">
            Showing the closest dealerships around you.
          </p>
        ) : null}
        {geo.status === "error" ? (
          <p className="rounded-md border p-4 text-sm text-muted-foreground">{geo.message}</p>
        ) : null}
        {geo.status === "done" && geo.branches.length === 0 ? (
          <p className="rounded-md border p-4 text-sm text-muted-foreground">
            We couldn’t find nearby dealerships from OpenStreetMap for this location. Try searching
            by dealership name.
          </p>
        ) : null}
      </div>

      {hasGeoBranches && (
        <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">Nearby results</p>
            <p className="text-xs text-muted-foreground">
              Showing {geoBranches.length} of {geo.branches.length} dealerships.
            </p>
          </div>
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder="Filter by name, city, or province..."
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setSearchPage(1);
              }}
              className="pl-9"
            />
          </div>
        </div>
      )}

      {hasGeoBranches && filter && geoBranches.length === 0 ? (
        <p className="text-sm text-muted-foreground">No nearby dealerships match this filter.</p>
      ) : null}

      {showCards && (
        <div className="grid gap-4">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {cardBranches.map((branch) => (
              <BranchCard key={branch.osm_id} branch={branch} />
            ))}
          </div>

          {totalSearchPages > 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSearchPage((page) => Math.max(1, page - 1))}
                disabled={searchPage === 1}
              >
                <ChevronLeft aria-hidden="true" />
                Previous
              </Button>
              <p className="text-sm text-muted-foreground">
                Page {searchPage} of {totalSearchPages}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setSearchPage((page) => Math.min(totalSearchPages, page + 1))
                }
                disabled={searchPage === totalSearchPages}
              >
                Next
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {search.status === "done" && search.results.length === 0 && searchQuery.trim() ? (
        <p className="text-sm text-muted-foreground">No results found.</p>
      ) : null}
    </div>
  );
}
