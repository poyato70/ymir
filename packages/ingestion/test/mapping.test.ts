import { describe, expect, it } from "vitest";

import { createInternalId, mapSentryRiskLevel } from "../src/index.js";

describe("ingestion mapping", () => {
  it("creates stable internal ids", () => {
    expect(createInternalId("cad", "2018 WX1")).toBe("cad:2018-wx1");
  });

  it("maps Sentry risk to high for material impact probabilities", () => {
    expect(
      mapSentryRiskLevel({
        designation: "2026 HF2",
        fullName: "(2026 HF2)",
        sentryId: "bK26H02F",
        impactProbability: 0.000611296535,
        palermoScaleCumulative: -4.47,
        palermoScaleMax: -4.5,
        torinoScaleMax: 0,
        potentialImpactCount: 26,
        impactRange: "2098-2124",
        diameterKm: 0.01,
        infinityVelocityKmPerSecond: 17.9,
        lastObserved: "2026-04-21"
      })
    ).toBe("high");
  });
});
