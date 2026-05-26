import { detectSceneEvents } from "../src/index.js";
import { describe, expect, it } from "vitest";
import type { SceneObject } from "@ymir/domain";

const object: SceneObject = {
  id: "neo-1",
  label: "Test NEO",
  position: { x: 0, y: 0, z: 0, unit: "au" },
  trajectory: null,
  visual: { color: "#fff", opacity: 1, radiusKm: 1, showOrbit: true },
  riskLevel: "high",
  neo: {
    id: "neo-1",
    name: "Test NEO",
    designation: null,
    sourceIds: {},
    diameter: null,
    velocityKmPerSecond: 45,
    distanceAu: 0.01,
    closeApproach: {
      date: "2026-05-26T00:00:00.000Z",
      distanceAu: 0.01,
      velocityKmPerSecond: 45
    },
    risk: { level: "high", impactProbability: 0.001, source: "sentry" },
    orbitalElements: null,
    position: null
  }
};

describe("alerts", () => {
  it("detects close approach, risk, and unusual velocity events", () => {
    expect(detectSceneEvents([object]).map((event) => event.type)).toEqual([
      "close_approach",
      "high_risk",
      "unusual_trajectory"
    ]);
  });
});
