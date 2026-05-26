import { describe, expect, it } from "vitest";

import { createMetricsRegistry, runHealthChecks } from "../src/index.js";

describe("observability", () => {
  it("records counters in a Prometheus-compatible text format", () => {
    const metrics = createMetricsRegistry();

    metrics.increment("scene.cache.hit");
    metrics.increment("scene.cache.hit");

    expect(metrics.snapshot().counters["scene_cache_hit"]).toBe(2);
    expect(metrics.toPrometheus()).toContain("scene_cache_hit 2");
  });

  it("runs health checks without throwing", async () => {
    const report = await runHealthChecks([
      {
        name: "ok",
        check: () => Promise.resolve(true)
      },
      {
        name: "down",
        check: () => Promise.reject(new Error("nope"))
      }
    ]);

    expect(report.ok).toBe(false);
    expect(report.checks).toEqual({
      ok: true,
      down: false
    });
  });
});
