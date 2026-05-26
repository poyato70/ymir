import { createEducationalOverlays, createGuidedSteps } from "../src/index.js";
import { describe, expect, it } from "vitest";

describe("educational", () => {
  it("creates reusable guided content without a selected object", () => {
    expect(createGuidedSteps(null)).toHaveLength(2);
    expect(createEducationalOverlays(null)[0]?.id).toBe("overlay-simulation-time");
  });
});
