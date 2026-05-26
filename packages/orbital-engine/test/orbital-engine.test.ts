import { describe, expect, it } from "vitest";

import { eccentricToTrueAnomaly, propagateOrbit, solveKeplerEquation } from "../src/index.js";
import type { OrbitalElements } from "@ymir/domain";

const circularElements: OrbitalElements = {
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

describe("orbital engine", () => {
  it("solves Kepler equation for circular orbits", () => {
    expect(solveKeplerEquation(Math.PI / 3, 0)).toBeCloseTo(Math.PI / 3, 9);
  });

  it("converts eccentric anomaly to true anomaly", () => {
    expect(eccentricToTrueAnomaly(Math.PI / 2, 0)).toBeCloseTo(Math.PI / 2, 9);
  });

  it("propagates a circular orbit at epoch", () => {
    const state = propagateOrbit("earth-like", circularElements, "2000-01-01T12:00:00.000Z");

    expect(state.position.x).toBeCloseTo(1, 6);
    expect(state.position.y).toBeCloseTo(0, 6);
    expect(state.radiusAu).toBeCloseTo(1, 6);
  });
});
