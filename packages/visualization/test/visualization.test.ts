import { createRenderProfile } from "../src/index.js";
import { describe, expect, it } from "vitest";

describe("visualization", () => {
  it("keeps render budgets bounded", () => {
    const profile = createRenderProfile([]);

    expect(profile.trailPointBudget).toBe(720);
    expect(profile.particleBudget).toBe(0);
  });
});
