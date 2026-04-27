import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/utils", () => ({ hasEnvVars: false }));

import { distanceKm, parseElement } from "./overpass";

describe("distanceKm", () => {
  it("returns 0 for identical coordinates", () => {
    expect(distanceKm(14.5995, 120.9842, 14.5995, 120.9842)).toBe(0);
  });

  it("is symmetric", () => {
    const ab = distanceKm(14.5995, 120.9842, 14.676, 121.0437);
    const ba = distanceKm(14.676, 121.0437, 14.5995, 120.9842);
    expect(ab).toBeCloseTo(ba, 8);
  });

  it("approximates 1° longitude at equator as ~111 km", () => {
    expect(distanceKm(0, 0, 0, 1)).toBeCloseTo(111.19, 0);
  });

  it("approximates 1° latitude as ~111 km", () => {
    expect(distanceKm(0, 0, 1, 0)).toBeCloseTo(111.19, 0);
  });
});

describe("parseElement", () => {
  it("returns null when the name tag is absent", () => {
    expect(
      parseElement({ type: "node", id: 1, lat: 14.5, lon: 120.9, tags: {} }),
    ).toBeNull();
  });

  it("returns null when tags are missing entirely", () => {
    expect(parseElement({ type: "node", id: 2, lat: 14.5, lon: 120.9 })).toBeNull();
  });

  it("parses a node element with all fields", () => {
    const result = parseElement({
      type: "node",
      id: 123456,
      lat: 14.5995,
      lon: 120.9842,
      tags: {
        name: "Toyota Sta. Mesa",
        shop: "car",
        "addr:city": "Manila",
        "addr:province": "Metro Manila",
        "addr:street": "EDSA",
        "addr:housenumber": "100",
      },
    });

    expect(result).not.toBeNull();
    expect(result?.osm_id).toBe("123456");
    expect(result?.name).toBe("Toyota Sta. Mesa");
    expect(result?.lat).toBe(14.5995);
    expect(result?.lon).toBe(120.9842);
    expect(result?.city).toBe("Manila");
    expect(result?.province).toBe("Metro Manila");
    expect(result?.address).toBe("100 EDSA");
  });

  it("reads coordinates from center for way elements", () => {
    const result = parseElement({
      type: "way",
      id: 789,
      center: { lat: 14.676, lon: 121.044 },
      tags: { name: "Honda Cars", shop: "car" },
    });

    expect(result?.lat).toBe(14.676);
    expect(result?.lon).toBe(121.044);
  });

  it("ignores OSM image tags", () => {
    const result = parseElement({
      type: "node",
      id: 3,
      lat: 14.0,
      lon: 121.0,
      tags: { name: "Kia PH", shop: "car", image: "https://example.com/img.jpg" },
    });
    expect(result?.image_url).toBeNull();
  });

  it("falls back to addr:town when addr:city is absent", () => {
    const result = parseElement({
      type: "node",
      id: 4,
      lat: 14.0,
      lon: 121.0,
      tags: { name: "Suzuki", shop: "car", "addr:town": "Calamba" },
    });
    expect(result?.city).toBe("Calamba");
  });
});
