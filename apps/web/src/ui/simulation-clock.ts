import { useFrame } from "@react-three/fiber";
import type { SimulationMode } from "@ymir/domain";
import type { JSX } from "react";
import type { MutableRefObject } from "react";

export interface SimulationClockRef {
  currentTimeMs: number;
  orbitalElapsedSeconds: number;
  revision: number;
  scaledDeltaSeconds: number;
  isPlaying: boolean;
  mode: SimulationMode;
  timeScale: number;
}

export const toOrbitalElapsedSeconds = (timeMs: number): number => timeMs / 86_400_000;

export const toSimulationTimeMs = (time: string): number => {
  const parsed = Date.parse(time);

  return Number.isFinite(parsed) ? parsed : Date.now();
};

interface SimulationClockProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
}

export function SimulationClock({ clockRef }: SimulationClockProps): JSX.Element | null {
  useFrame((_, delta) => {
    const clock = clockRef.current;
    const scaledDeltaSeconds =
      clock.mode === "realtime" ? delta : clock.isPlaying ? delta * clock.timeScale : 0;

    clock.scaledDeltaSeconds = scaledDeltaSeconds;

    if (clock.mode === "realtime") {
      clock.currentTimeMs = Date.now();
      clock.orbitalElapsedSeconds += scaledDeltaSeconds;
      return;
    }

    if (!clock.isPlaying) {
      return;
    }

    clock.currentTimeMs += delta * 1000 * clock.timeScale;
    clock.orbitalElapsedSeconds += scaledDeltaSeconds;
  }, -100);

  return null;
}
