import type { SceneState } from "@ymir/domain";
import type { JSX } from "react";

import { useSceneStore } from "../store/scene-store.js";

interface TimelineControlsProps {
  readonly isPlaying: boolean;
  readonly state: SceneState;
  readonly timeOffsetHours: number;
}

const speedOptions = [1, 100, 10_000] as const;

const formatSimulationTime = (time: string): string =>
  new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(new Date(time));

export function TimelineControls({
  isPlaying,
  state,
  timeOffsetHours
}: TimelineControlsProps): JSX.Element {
  const setIsPlaying = useSceneStore((store) => store.setIsPlaying);
  const setMode = useSceneStore((store) => store.setMode);
  const setShowOrbits = useSceneStore((store) => store.setShowOrbits);
  const setSpeedMultiplier = useSceneStore((store) => store.setSpeedMultiplier);
  const setTimeOffsetHours = useSceneStore((store) => store.setTimeOffsetHours);

  return (
    <section className="timeline-panel" aria-label="Temporal scene controls">
      <div className="mode-row">
        <button
          className={state.mode === "realtime" ? "control-button active" : "control-button"}
          onClick={() => {
            setMode("realtime");
          }}
          type="button"
        >
          Realtime
        </button>
        <button
          className={state.mode === "simulation" ? "control-button active" : "control-button"}
          onClick={() => {
            setMode("simulation");
          }}
          type="button"
        >
          Simulation
        </button>
        <button
          className="control-button"
          onClick={() => {
            setIsPlaying(!isPlaying);
            setMode("simulation");
          }}
          type="button"
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <label className="toggle-control">
          <input
            checked={state.showOrbits}
            id="show-orbits"
            name="show-orbits"
            onChange={(event) => {
              setShowOrbits(event.currentTarget.checked);
            }}
            type="checkbox"
          />
          Orbits
        </label>
      </div>

      <div className="timeline-readout">
        <strong>{formatSimulationTime(state.simulationTime)}</strong>
        <span>{timeOffsetHours.toFixed(1)}h</span>
      </div>

      <input
        aria-label="Simulation timeline"
        className="timeline-slider"
        id="simulation-timeline"
        max={72}
        min={-72}
        name="simulation-timeline"
        onChange={(event) => {
          setTimeOffsetHours(Number(event.currentTarget.value));
        }}
        step={1}
        type="range"
        value={Math.max(-72, Math.min(72, timeOffsetHours))}
      />

      <div className="speed-row" aria-label="Simulation speed">
        {speedOptions.map((speed) => (
          <button
            className={state.speedMultiplier === speed ? "speed-button active" : "speed-button"}
            key={speed}
            onClick={() => {
              setSpeedMultiplier(speed);
              setMode("simulation");
            }}
            type="button"
          >
            {speed.toLocaleString("en-US")}x
          </button>
        ))}
      </div>
    </section>
  );
}
