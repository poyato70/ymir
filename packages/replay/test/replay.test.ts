import { appendRecordingFrame, createRecording, findReplayFrame } from "../src/index.js";
import { describe, expect, it } from "vitest";
import type { SceneState } from "@ymir/domain";

const createState = (time: string): SceneState => ({
  mode: "simulation",
  simulationTime: time,
  selectedObjectId: null,
  speedMultiplier: 1,
  showOrbits: true,
  riskFilter: [],
  maxDistanceAu: null,
  searchQuery: "",
  sortBy: "proximity"
});

describe("replay", () => {
  it("returns the nearest deterministic frame", () => {
    const recording = appendRecordingFrame(
      appendRecordingFrame(createRecording("r1", "Replay"), createState("2026-01-01T00:00:00Z")),
      createState("2026-01-02T00:00:00Z")
    );

    expect(findReplayFrame(recording, "2026-01-01T18:00:00Z")?.time).toBe(
      "2026-01-02T00:00:00Z"
    );
  });
});
