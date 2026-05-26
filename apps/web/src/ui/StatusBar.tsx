import type { SimulationMode } from "@ymir/domain";
import type { JSX } from "react";

interface StatusBarProps {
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
  errorMessage,
  generatedAt,
  isLoading,
  mode,
  objectCount,
  simulationTime,
  timeScale,
  totalObjectCount
}: StatusBarProps): JSX.Element {
  const status = errorMessage ?? (isLoading ? "Loading" : "Live");

  return (
    <div className="status-bar" aria-live="polite">
      <span>{status}</span>
      <span>
        {objectCount}/{totalObjectCount} objects
      </span>
      <span>{mode}</span>
      <span>{timeScale.toLocaleString("en-US")}x</span>
      <time dateTime={simulationTime}>{simulationTime}</time>
      <time dateTime={generatedAt ?? undefined}>{generatedAt ?? "pending"}</time>
    </div>
  );
}
