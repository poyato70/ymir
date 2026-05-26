import { describe, expect, it } from "vitest";

import { advanceSceneState, createSceneState, setSceneStateTimeOffset } from "../src/index.js";

describe("simulation state", () => {
  it("creates a canonical default scene state", () => {
    const state = createSceneState({}, "2026-05-26T00:00:00.000Z");

    expect(state).toEqual({
      mode: "realtime",
      simulationTime: "2026-05-26T00:00:00.000Z",
      selectedObjectId: null,
      speedMultiplier: 1,
      showOrbits: true,
      riskFilter: [],
      maxDistanceAu: null,
      searchQuery: "",
      sortBy: "proximity"
    });
  });

  it("advances time by elapsed milliseconds scaled by speed", () => {
    const state = createSceneState(
      {
        mode: "simulation",
        simulationTime: "2026-05-26T00:00:00.000Z",
        speedMultiplier: 100
      },
      "2026-05-26T00:00:00.000Z"
    );

    expect(advanceSceneState(state, 1_000).simulationTime).toBe("2026-05-26T00:01:40.000Z");
  });

  it("sets time from a timeline center and hour offset", () => {
    const state = createSceneState({}, "2026-05-26T00:00:00.000Z");

    expect(setSceneStateTimeOffset(state, "2026-05-26T00:00:00.000Z", 2.5).simulationTime).toBe(
      "2026-05-26T02:30:00.000Z"
    );
  });
});
