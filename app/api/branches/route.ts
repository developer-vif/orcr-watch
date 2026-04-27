import { NextResponse } from "next/server";
import { fetchNearbyBranches } from "@/lib/overpass";
import { checkRateLimit } from "@/lib/rate-limit";

const PHILIPPINES_BOUNDS = {
  minLat: 4,
  maxLat: 22,
  minLon: 116,
  maxLon: 127,
};

export type BranchResult = {
  osm_id: string;
  name: string;
  city: string;
  province: string;
  address: string | null;
  lat: number | null;
  lon: number | null;
  image_url: string | null;
  summary?: {
    overall_score: number | null;
    median_orcr_days: number | null;
    median_plate_days: number | null;
    approved_submission_count: number;
    confidence: string;
  } | null;
};

export async function GET(request: Request) {
  const rateLimitResponse = checkRateLimit(request, {
    keyPrefix: "api:branches",
    limit: 30,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return rateLimitResponse;

  const { searchParams } = new URL(request.url);
  const lat = parseFloat(searchParams.get("lat") ?? "");
  const lon = parseFloat(searchParams.get("lon") ?? "");

  if (isNaN(lat) || isNaN(lon)) return NextResponse.json([]);
  if (
    lat < PHILIPPINES_BOUNDS.minLat ||
    lat > PHILIPPINES_BOUNDS.maxLat ||
    lon < PHILIPPINES_BOUNDS.minLon ||
    lon > PHILIPPINES_BOUNDS.maxLon
  ) {
    return NextResponse.json([]);
  }

  const branches = await fetchNearbyBranches(lat, lon);
  return NextResponse.json(branches);
}
