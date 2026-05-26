import { describe, expect, it } from "vitest";

import type { NeoObject } from "@ymir/domain";

import { generateTrajectory, interpolateTrajectory } from "../src/index.js";

const neo: NeoObject = {
  id: "99942",
  name: "Apophis",
  designation: "99942",
  sourceIds: {
    neows: "99942"
  },
  diameter: {
    minKm: 0.32,
    maxKm: 0.36
  },
  velocityKmPerSecond: 7.42,
  distanceAu: 0.000254,
  closeApproach: {
    date: "2029-04-13T21:46:00.000Z",
    distanceAu: 0.000254,
    velocityKmPerSecond: 7.42
  },
  risk: {
    level: "low",
    impactProbability: null,
    source: "cad"
  },
  orbitalElements: null,
  position: null
};

describe("trajectory engine", () => {
  it("generates deterministic trajectory points", () => {
    const first = generateTrajectory(neo, {
      simulationTime: "2029-04-13T21:46:00.000Z",
      points: 12
    });
    const second = generateTrajectory(neo, {
      simulationTime: "2029-04-13T21:46:00.000Z",
      points: 12
    });

    expect(first).toEqual(second);
    expect(first.points).toHaveLength(12);
    expect(first.points[0]?.position.unit).toBe("au");
  });

  it("clamps point generation to keep rendering cost bounded", () => {
    const trajectory = generateTrajectory(neo, {
      points: 500
    });

    expect(trajectory.points).toHaveLength(96);
  });

  it("interpolates between discrete trajectory points", () => {
    const trajectory = generateTrajectory(neo, {
      simulationTime: "2029-04-13T21:46:00.000Z",
      points: 3,
      hoursBefore: 1,
      hoursAfter: 1
    });
    const point = interpolateTrajectory(trajectory, "2029-04-13T21:46:00.000Z");

    expect(point.time).toBe("2029-04-13T21:46:00.000Z");
    expect(point.position.unit).toBe("au");
    expect(point.distanceAu).toBeGreaterThan(0);
  });
});
