import { createRuntimeContext, createSimulationRuntime } from "../src/index.js";
import { describe, expect, it } from "vitest";
import type { SceneResponse, SceneState } from "@ymir/domain";

const state: SceneState = {
  mode: "simulation",
  simulationTime: "2026-05-26T00:00:00.000Z",
  selectedObjectId: null,
  speedMultiplier: 1,
  showOrbits: true,
  riskFilter: [],
  maxDistanceAu: null,
  searchQuery: "",
  sortBy: "proximity"
};

const scene: SceneResponse = {
  generatedAt: "2026-05-26T00:00:00.000Z",
  timeScale: 1,
  apiStatus: {
    source: "live",
    feedStatus: "ok"
  },
  state,
  objects: [],
  bodies: [],
  events: [],
  educationalOverlays: []
};

describe("simulation runtime", () => {
  it("runs lifecycle hooks in order", async () => {
    const calls: string[] = [];
    const runtime = createSimulationRuntime([
      {
        id: "test",
        name: "Test",
        setup: () => {
          calls.push("setup");
        },
        beforeFrame: (frame) => {
          calls.push("before");

          return frame;
        },
        afterFrame: () => {
          calls.push("after");
        },
        teardown: () => {
          calls.push("teardown");
        }
      }
    ]);

    await runtime.initialize(createRuntimeContext(state, {}, "2026-05-26T00:00:00.000Z"));
    const frame = await runtime.executeFrame(scene);
    await runtime.stop();

    expect(frame.context.runId).toBe("run-1779753600000-simulation");
    expect(calls).toEqual(["setup", "before", "after", "teardown"]);
  });
});
