import { describe, expect, it } from "vitest";

import { validateEphemeris } from "../src/index.js";

describe("orbital validation", () => {
  it("measures positional error", () => {
    const result = validateEphemeris(
      [
        {
          time: "2026-05-26T00:00:00.000Z",
          position: { x: 1, y: 0, z: 0, unit: "au" },
          orbitalState: {
            objectId: "x",
            epoch: "2026-05-26T00:00:00.000Z",
            position: { x: 1, y: 0, z: 0, unit: "au" },
            trueAnomalyDeg: 0,
            eccentricAnomalyDeg: 0,
            meanAnomalyDeg: 0,
            radiusAu: 1
          }
        }
      ],
      [{ time: "2026-05-26T00:00:00.000Z", position: { x: 1.1, y: 0, z: 0, unit: "au" } }],
      0.05
    );

    expect(result.comparedPoints).toBe(1);
    expect(result.meanErrorAu).toBeCloseTo(0.1);
    expect(result.discrepancies).toHaveLength(1);
  });
});
