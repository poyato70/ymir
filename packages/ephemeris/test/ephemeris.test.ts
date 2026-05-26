import { describe, expect, it } from "vitest";

import { generateEphemeris } from "../src/index.js";
import type { OrbitalElements } from "@ymir/domain";

const elements: OrbitalElements = {
  epoch: "2451545.0",
  epochJulianDay: 2_451_545,
  semiMajorAxisAu: 1,
  eccentricity: 0,
  inclinationDeg: 0,
  longitudeAscendingNodeDeg: 0,
  argumentOfPeriapsisDeg: 0,
  meanAnomalyDeg: 0,
  orbitalPeriodDays: 365.256,
  meanMotionDegPerDay: null,
  perihelionDistanceAu: 1,
  aphelionDistanceAu: 1,
  source: "derived"
};

describe("ephemeris generator", () => {
  it("generates deterministic sampled points", () => {
    const response = generateEphemeris({
      objectId: "test",
      label: "Test",
      elements,
      startTime: "2000-01-01T12:00:00.000Z",
      endTime: "2000-01-02T12:00:00.000Z",
      stepHours: 12,
      generatedAt: "2026-05-26T00:00:00.000Z"
    });

    expect(response.points).toHaveLength(3);
    expect(response.points[0]?.position.unit).toBe("au");
  });
});
