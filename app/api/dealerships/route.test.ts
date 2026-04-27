import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { deriveResultName, matchesTokens } from "./route";

describe("matchesTokens", () => {
  it("matches when a token appears in name", () => {
    expect(matchesTokens({ osm_id: 1, display_name: "x", name: "Nissan Westgate Alabang" }, ["nissan"])).toBe(true);
  });

  it("matches when a token appears in brand", () => {
    expect(matchesTokens({ osm_id: 1, display_name: "x", extratags: { brand: "Nissan" } }, ["nissan"])).toBe(true);
  });

  it("matches when a token appears in city", () => {
    expect(matchesTokens({ osm_id: 1, display_name: "x", name: "Honda", address: { city: "Muntinlupa" } }, ["muntinlupa"])).toBe(true);
  });

  it("returns true if ANY token matches (OR logic)", () => {
    expect(matchesTokens({ osm_id: 1, display_name: "x", name: "Nissan Westgate Alabang" }, ["nissan", "toyota"])).toBe(true);
  });

  it("returns false when no token matches any field", () => {
    expect(matchesTokens({ osm_id: 1, display_name: "x", name: "Bakery", address: { city: "Taguig" } }, ["nissan"])).toBe(false);
  });

  it("is case-insensitive", () => {
    expect(matchesTokens({ osm_id: 1, display_name: "x", name: "TOYOTA Sta. Mesa" }, ["toyota"])).toBe(true);
  });
});

describe("deriveResultName", () => {
  it("returns the explicit name when present", () => {
    expect(
      deriveResultName({ osm_id: 1, display_name: "Toyota Manila, Ermita, Manila, NCR, Philippines", name: "Toyota Manila" }),
    ).toBe("Toyota Manila");
  });

  it("trims whitespace from the explicit name", () => {
    expect(deriveResultName({ osm_id: 1, display_name: "x", name: "  Honda PH  " })).toBe("Honda PH");
  });

  it("falls back to the first alphabetic part of display_name", () => {
    expect(
      deriveResultName({ osm_id: 1, display_name: "Kia Mandaluyong, Shaw Blvd, Mandaluyong, Metro Manila" }),
    ).toBe("Kia Mandaluyong");
  });

  it("skips numeric-only display_name parts when falling back", () => {
    expect(
      deriveResultName({ osm_id: 1, display_name: "123, 456, Quezon City" }),
    ).toBe("Quezon City");
  });

  it("returns 'Unnamed dealership' when no alphabetic part exists", () => {
    expect(deriveResultName({ osm_id: 1, display_name: "1234, 5678" })).toBe("Unnamed dealership");
  });

  it("treats an empty name string as absent", () => {
    expect(
      deriveResultName({ osm_id: 1, display_name: "Nissan Makati, Makati, Metro Manila", name: "" }),
    ).toBe("Nissan Makati");
  });
});
