import type { SceneState } from "@ymir/domain";
import type { MutableRefObject } from "react";
import type { JSX } from "react";
import { useEffect, useRef } from "react";

import { useSceneStore } from "../store/scene-store.js";
import type { SimulationClockRef } from "./simulation-clock.js";

interface TimelineControlsProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly className?: string;
  readonly idPrefix?: string;
  readonly isPlaying: boolean;
  readonly onMinimize?: () => void;
  readonly state: SceneState;
  readonly timeDirection: -1 | 1;
  readonly timeOffsetHours: number;
}

const HOUR_MS = 60 * 60 * 1_000;
const speedOptions = [1, 10, 100, 1000] as const;

const formatSimulationTime = (timeMs: number): string =>
  new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(new Date(timeMs));

export function TimelineControls({
  clockRef,
  className = "timeline-panel",
  idPrefix = "simulation",
  isPlaying,
  onMinimize,
  state,
  timeDirection,
  timeOffsetHours
}: TimelineControlsProps): JSX.Element {
  const timeReadoutRef = useRef<HTMLElement | null>(null);
  const offsetReadoutRef = useRef<HTMLSpanElement | null>(null);
  const sliderRef = useRef<HTMLInputElement | null>(null);
  const setIsPlaying = useSceneStore((store) => store.setIsPlaying);
  const setMode = useSceneStore((store) => store.setMode);
  const setShowOrbits = useSceneStore((store) => store.setShowOrbits);
  const setSpeedMultiplier = useSceneStore((store) => store.setSpeedMultiplier);
  const setTimeDirection = useSceneStore((store) => store.setTimeDirection);
  const setTimeOffsetHours = useSceneStore((store) => store.setTimeOffsetHours);
  const timelineCenterTime = useSceneStore((store) => store.timelineCenterTime);

  useEffect(() => {
    const centerTimeMs = Date.parse(timelineCenterTime);
    const safeCenterTimeMs = Number.isFinite(centerTimeMs) ? centerTimeMs : Date.now();
    const syncReadout = (): void => {
      const currentTimeMs = clockRef.current.currentTimeMs;
      const offsetHours = (currentTimeMs - safeCenterTimeMs) / HOUR_MS;

      if (timeReadoutRef.current !== null) {
        timeReadoutRef.current.textContent = formatSimulationTime(currentTimeMs);
      }

      if (offsetReadoutRef.current !== null) {
        offsetReadoutRef.current.textContent = `${offsetHours.toFixed(1)}h`;
      }

      if (sliderRef.current !== null) {
        sliderRef.current.value = String(Math.max(-72, Math.min(72, offsetHours)));
      }
    };

    syncReadout();
    const intervalId = window.setInterval(syncReadout, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [clockRef, timelineCenterTime]);

  return (
    <section className={className} aria-label="Temporal scene controls">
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
            setTimeDirection(1);
            setIsPlaying(!isPlaying);
            setMode("simulation");
          }}
          type="button"
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button
          className={timeDirection < 0 && isPlaying ? "control-button active" : "control-button"}
          onClick={() => {
            setTimeDirection(timeDirection < 0 ? 1 : -1);
            setIsPlaying(true);
            setMode("simulation");
          }}
          type="button"
        >
          Reverse
        </button>
        <label className="toggle-control">
          <input
            checked={state.showOrbits}
            id={`${idPrefix}-show-orbits`}
            name={`${idPrefix}-show-orbits`}
            onChange={(event) => {
              setShowOrbits(event.currentTarget.checked);
            }}
            type="checkbox"
          />
          Orbits
        </label>
        {onMinimize === undefined ? null : (
          <button className="control-button timeline-minimize" onClick={onMinimize} type="button">
            Minimize
          </button>
        )}
      </div>

      <div className="timeline-readout">
        <strong ref={timeReadoutRef}>
          {formatSimulationTime(Date.parse(state.simulationTime))}
        </strong>
        <span ref={offsetReadoutRef}>{timeOffsetHours.toFixed(1)}h</span>
      </div>

      <input
        aria-label="Simulation timeline"
        className="timeline-slider"
        id={`${idPrefix}-timeline`}
        max={72}
        min={-72}
        name={`${idPrefix}-timeline`}
        onChange={(event) => {
          setTimeOffsetHours(Number(event.currentTarget.value));
        }}
        step={1}
        ref={sliderRef}
        type="range"
        defaultValue={Math.max(-72, Math.min(72, timeOffsetHours))}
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
