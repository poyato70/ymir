import type { SimulationMode } from "@ymir/domain";
import type { MutableRefObject } from "react";
import type { JSX } from "react";
import { useEffect, useRef } from "react";

import type { SimulationClockRef } from "./simulation-clock.js";

interface StatusBarProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly errorMessage: string | null;
  readonly generatedAt: string | null;
  readonly isLoading: boolean;
  readonly mode: SimulationMode;
  readonly objectCount: number;
  readonly simulationTime: string;
  readonly timeScale: number;
  readonly totalObjectCount: number;
}

export function StatusBar({
  clockRef,
  errorMessage,
  generatedAt,
  isLoading,
  mode,
  objectCount,
  simulationTime,
  timeScale,
  totalObjectCount
}: StatusBarProps): JSX.Element {
  const simulationTimeRef = useRef<HTMLTimeElement | null>(null);
  const status = errorMessage ?? (isLoading ? "Loading" : "Live");

  useEffect(() => {
    const syncTime = (): void => {
      const time = new Date(clockRef.current.currentTimeMs).toISOString();

      if (simulationTimeRef.current !== null) {
        simulationTimeRef.current.dateTime = time;
        simulationTimeRef.current.textContent = time;
      }
    };

    syncTime();
    const intervalId = window.setInterval(syncTime, 500);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [clockRef]);

  return (
    <div className="status-bar" aria-live="polite">
      <span>{status}</span>
      <span>
        {objectCount}/{totalObjectCount} objects
      </span>
      <span>{mode}</span>
      <span>{timeScale.toLocaleString("en-US")}x</span>
      <time dateTime={simulationTime} ref={simulationTimeRef}>
        {simulationTime}
      </time>
      <time dateTime={generatedAt ?? undefined}>{generatedAt ?? "pending"}</time>
    </div>
  );
}
