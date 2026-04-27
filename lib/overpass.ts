import type { BranchResult } from "@/app/api/branches/route";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";
import { ALL_BRANDS_REGEX } from "@/lib/brands";
import type { BranchSummary } from "@/lib/types";

const BRANDS = ALL_BRANDS_REGEX;

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

const NON_DEALERSHIP_SHOP_TYPES = new Set([
  "music","electronics","sports","toys","hardware","convenience","supermarket",
  "department_store","clothes","shoes","jewelry","beauty","hairdresser",
  "bakery","butcher","deli","food","restaurant","cafe","bar","fast_food",
  "repair","tyres","fuel","gas","bicycle","outdoor","books","stationery",
]);

export function parseElement(el: OverpassElement): BranchResult | null {
  const tags = el.tags ?? {};
  const name = tags.name;
  if (!name) return null;

  const shop = tags.shop ?? "";
  const amenity = tags.amenity ?? "";

  if (shop && NON_DEALERSHIP_SHOP_TYPES.has(shop)) return null;
  if (amenity && !["car_dealership","marketplace",""].includes(amenity)) return null;

  const lat = el.lat ?? el.center?.lat ?? null;
  const lon = el.lon ?? el.center?.lon ?? null;
  const city = tags["addr:city"] ?? tags["addr:town"] ?? tags["addr:municipality"] ?? "";
  const province = tags["addr:province"] ?? tags["addr:state"] ?? "";
  const road = tags["addr:street"] ?? tags["addr:road"] ?? "";
  const houseNo = tags["addr:housenumber"] ?? "";
  const address = [houseNo, road].filter(Boolean).join(" ") || null;
  return { osm_id: String(el.id), name, city, province, address, lat, lon, image_url: null };
}

async function attachRatings(branches: BranchResult[]): Promise<BranchResult[]> {
  if (!hasEnvVars || branches.length === 0) return branches;
  try {
    const supabase = await createClient();
    const osmIds = branches.map((b) => b.osm_id);
    const { data: dbBranches } = await supabase
      .from("dealership_branches").select("osm_id,id").in("osm_id", osmIds);
    if (!dbBranches?.length) return branches;
    const { data: summaries } = await supabase.rpc("branch_rating_summaries", {
      p_branch_ids: dbBranches.map((b) => b.id),
    });
    const summaryRows = (summaries ?? []) as BranchSummary[];
    const map = new Map<string, BranchResult["summary"]>();
    for (const db of dbBranches) {
      const s = summaryRows.find((x) => x.branch_id === db.id);
      if (s) map.set(db.osm_id, { overall_score: s.overall_score, median_orcr_days: s.median_orcr_days, median_plate_days: s.median_plate_days, approved_submission_count: s.approved_submission_count, confidence: s.confidence });
    }
    return branches.map((b) => ({ ...b, summary: map.get(b.osm_id) ?? null }));
  } catch { return branches; }
}

async function queryOverpass(query: string, signal: AbortSignal) {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "orcr-agad/1.0",
          Accept: "application/json",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal,
        cache: "no-store",
      });

      if (!res.ok) {
        continue;
      }

      const json = await res.json();
      const elements = (json.elements as OverpassElement[] | undefined) ?? [];
      if (elements.length > 0) {
        return elements;
      }
    } catch {
      continue;
    }
  }

  return [];
}

export async function fetchNearbyBranches(lat: number, lon: number): Promise<BranchResult[]> {
  // Matches properly-tagged dealerships (shop or amenity)
  const coreQuery = (radius: number) => `
[out:json][timeout:20];
(
  nwr["shop"~"^(car|motorcycle|vehicle)$"](around:${radius},${lat},${lon});
  nwr["amenity"="car_dealership"](around:${radius},${lat},${lon});
);
out center 200;
`.trim();

  // Matches brand-tagged elements regardless of shop tag (catches untagged dealerships like this one)
  const brandTagQuery = (radius: number) => `
[out:json][timeout:20];
(
  nwr["brand"~"${BRANDS}",i](around:${radius},${lat},${lon});
);
out center 200;
`.trim();

  // Matches by name only when a shop tag is also present (avoids noise from restaurants, etc.)
  const nameQuery = (radius: number) => `
[out:json][timeout:20];
(
  nwr["name"~"${BRANDS}",i]["shop"](around:${radius},${lat},${lon});
);
out center 200;
`.trim();

  const radius = 20000;
  const widerRadius = 50000;

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 30000);
  try {
    // Run all three queries in parallel
    let [coreElements, brandTagElements, nameElements] = await Promise.all([
      queryOverpass(coreQuery(radius), controller.signal),
      queryOverpass(brandTagQuery(radius), controller.signal),
      queryOverpass(nameQuery(radius), controller.signal),
    ]);

    // Fall back to wider radius only if everything comes back empty
    if (coreElements.length === 0 && brandTagElements.length === 0 && nameElements.length === 0) {
      [coreElements, brandTagElements, nameElements] = await Promise.all([
        queryOverpass(coreQuery(widerRadius), controller.signal),
        queryOverpass(brandTagQuery(widerRadius), controller.signal),
        queryOverpass(nameQuery(widerRadius), controller.signal),
      ]);
    }

    const allElements = [...coreElements, ...brandTagElements, ...nameElements];

    const branches = allElements
      .map(parseElement)
      .filter((b): b is BranchResult => b !== null);

    const deduped = Array.from(new Map(branches.map((b) => [b.osm_id, b])).values());
    const withRatings = await attachRatings(deduped);
    return withRatings.sort((a, b) => {
      const aDistance =
        a.lat !== null && a.lon !== null
          ? distanceKm(lat, lon, a.lat, a.lon)
          : Number.POSITIVE_INFINITY;
      const bDistance =
        b.lat !== null && b.lon !== null
          ? distanceKm(lat, lon, b.lat, b.lon)
          : Number.POSITIVE_INFINITY;
      const as = a.summary?.overall_score ?? -1;
      const bs = b.summary?.overall_score ?? -1;
      if (aDistance !== bDistance) return aDistance - bDistance;
      return bs !== as ? bs - as : a.name.localeCompare(b.name);
    });
  } catch {
    return [];
  } finally { clearTimeout(t); }
}
