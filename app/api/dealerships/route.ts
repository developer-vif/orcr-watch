import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { BranchResult } from "@/app/api/branches/route";
import type { BranchSummary } from "@/lib/types";
import { checkRateLimit } from "@/lib/rate-limit";

const MAX_SEARCH_QUERY_LENGTH = 80;

type NominatimResult = {
  osm_id: number;
  display_name: string;
  name?: string;
  lat?: string;
  lon?: string;
  class?: string;
  type?: string;
  extratags?: {
    brand?: string;
    shop?: string;
  };
  address?: {
    city?: string;
    town?: string;
    municipality?: string;
    suburb?: string;
    state?: string;
    road?: string;
    house_number?: string;
  };
};

export function matchesTokens(item: NominatimResult, tokens: string[]): boolean {
  const addr = item.address ?? {};
  const searchable = [
    item.name ?? "",
    item.extratags?.brand ?? "",
    addr.city ?? "",
    addr.town ?? "",
    addr.municipality ?? "",
    addr.suburb ?? "",
    addr.road ?? "",
  ].join(" ").toLowerCase();

  return tokens.some((token) => searchable.includes(token));
}

export function deriveResultName(item: NominatimResult) {
  const explicitName = item.name?.trim();
  if (explicitName) return explicitName;

  const firstUsefulPart = item.display_name
    .split(",")
    .map((p) => p.trim())
    .find((p) => /[A-Za-z]/.test(p));

  return firstUsefulPart ?? "Unnamed dealership";
}

async function attachRatings(branches: BranchResult[]): Promise<BranchResult[]> {
  if (branches.length === 0) return branches;
  try {
    const supabase = await createClient();
    const osmIds = branches.map((b) => b.osm_id);
    const { data: dbBranches } = await supabase
      .from("dealership_branches")
      .select("osm_id,id")
      .in("osm_id", osmIds);
    if (!dbBranches?.length) return branches;
    const { data: summaries } = await supabase.rpc("branch_rating_summaries", {
      p_branch_ids: dbBranches.map((b) => b.id),
    });
    const summaryRows = (summaries ?? []) as BranchSummary[];
    const map = new Map<string, BranchResult["summary"]>();
    for (const db of dbBranches) {
      const s = summaryRows.find((x) => x.branch_id === db.id);
      if (s) {
        map.set(db.osm_id, {
          overall_score: s.overall_score,
          median_orcr_days: s.median_orcr_days,
          median_plate_days: s.median_plate_days,
          approved_submission_count: s.approved_submission_count,
          confidence: s.confidence,
        });
      }
    }
    return branches.map((b) => ({ ...b, summary: map.get(b.osm_id) ?? null }));
  } catch {
    return branches;
  }
}

export async function GET(request: Request) {
  const rateLimitResponse = checkRateLimit(request, {
    keyPrefix: "api:dealerships",
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return rateLimitResponse;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  if (!q || q.length < 2) return NextResponse.json([]);
  if (q.length > MAX_SEARCH_QUERY_LENGTH) return NextResponse.json([]);

  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", `${q} Philippines`);
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("extratags", "1");
  url.searchParams.set("limit", "20");
  url.searchParams.set("countrycodes", "ph");
  url.searchParams.set("accept-language", "en");

  let raw: NominatimResult[];
  try {
    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "orcr-agad/1.0 (https://github.com/orcr-agad)" },
      next: { revalidate: 60 },
    });
    if (!res.ok) return NextResponse.json([]);
    raw = await res.json();
  } catch {
    return NextResponse.json([]);
  }

  const branches: BranchResult[] = raw
    .filter((item) => matchesTokens(item, tokens))
    .map((item) => {
      const addr = item.address ?? {};
      const city = addr.city ?? addr.town ?? addr.municipality ?? addr.suburb ?? "";
      const province = addr.state ?? "";
      const road = addr.road ?? "";
      const houseNo = addr.house_number ?? "";
      const address = [houseNo, road].filter(Boolean).join(" ") || null;
      return {
        osm_id: String(item.osm_id),
        name: deriveResultName(item),
        city,
        province,
        address,
        lat: item.lat ? parseFloat(item.lat) : null,
        lon: item.lon ? parseFloat(item.lon) : null,
        image_url: null,
        summary: null,
      };
    });

  const withRatings = await attachRatings(branches);
  return NextResponse.json(withRatings);
}
