import { describe, expect, it } from "vitest";
import { formatDate, formatDays, formatScore, titleCase } from "./format";

describe("formatDays", () => {
  it("returns 'No data' for null", () => {
    expect(formatDays(null)).toBe("No data");
  });

  it("returns 'No data' for undefined", () => {
    expect(formatDays(undefined)).toBe("No data");
  });

  it("uses singular for 1", () => {
    expect(formatDays(1)).toBe("1 day");
  });

  it("uses plural for 0", () => {
    expect(formatDays(0)).toBe("0 days");
  });

  it("uses plural for 2+", () => {
    expect(formatDays(2)).toBe("2 days");
    expect(formatDays(365)).toBe("365 days");
  });
});

describe("formatScore", () => {
  it("returns 'New' for null", () => {
    expect(formatScore(null)).toBe("New");
  });

  it("returns 'New' for undefined", () => {
    expect(formatScore(undefined)).toBe("New");
  });

  it("appends /100 to the score", () => {
    expect(formatScore(100)).toBe("100/100");
    expect(formatScore(0)).toBe("0/100");
    expect(formatScore(73)).toBe("73/100");
  });
});

describe("formatDate", () => {
  it("returns 'Not provided' for null", () => {
    expect(formatDate(null)).toBe("Not provided");
  });

  it("returns 'Not provided' for undefined", () => {
    expect(formatDate(undefined)).toBe("Not provided");
  });

  it("returns 'Not provided' for empty string", () => {
    expect(formatDate("")).toBe("Not provided");
  });

  it("includes the year in the output", () => {
    expect(formatDate("2024-06-15")).toContain("2024");
  });

  it("includes the day in the output", () => {
    expect(formatDate("2024-06-15")).toContain("15");
  });
});

describe("titleCase", () => {
  it("capitalises a single word", () => {
    expect(titleCase("car")).toBe("Car");
  });

  it("converts snake_case to space-separated title case", () => {
    expect(titleCase("vehicle_type")).toBe("Vehicle Type");
  });

  it("handles multiple segments", () => {
    expect(titleCase("or_cr_days")).toBe("Or Cr Days");
  });
});
