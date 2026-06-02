import { useFrame } from "@react-three/fiber";
import type { SimulationMode } from "@ymir/domain";
import type { JSX } from "react";
import type { MutableRefObject } from "react";

export interface SimulationClockRef {
  currentTimeMs: number;
  effectiveTimeScale: number;
  orbitalElapsedSeconds: number;
  revision: number;
  scaledDeltaSeconds: number;
  smoothedDeltaSeconds: number;
  isPlaying: boolean;
  mode: SimulationMode;
  timeDirection: -1 | 1;
  timeScale: number;
}

const MAX_FRAME_DELTA_SECONDS = 1 / 20;
const TIME_SCALE_RESPONSE = 8;
const DAY_MS = 86_400_000;
const ORBITAL_PREVIEW_DAY_SCALE = 720;

export const toOrbitalElapsedSeconds = (timeMs: number): number =>
  (timeMs / DAY_MS) * ORBITAL_PREVIEW_DAY_SCALE;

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
    const boundedDelta = Math.min(delta, MAX_FRAME_DELTA_SECONDS);
    const scaleBlend = 1 - Math.exp(-TIME_SCALE_RESPONSE * boundedDelta);
    clock.effectiveTimeScale += (clock.timeScale - clock.effectiveTimeScale) * scaleBlend;
    const scaledDeltaSeconds =
      clock.mode === "realtime"
        ? boundedDelta
        : clock.isPlaying
          ? boundedDelta * clock.effectiveTimeScale * clock.timeDirection
          : 0;

    clock.scaledDeltaSeconds = scaledDeltaSeconds;
    clock.smoothedDeltaSeconds = boundedDelta;

    if (clock.mode === "realtime") {
      const realtimeMs = Date.now();
      clock.currentTimeMs = realtimeMs;
      clock.orbitalElapsedSeconds = toOrbitalElapsedSeconds(realtimeMs);
      return;
    }

    if (!clock.isPlaying) {
      return;
    }

    clock.currentTimeMs += scaledDeltaSeconds * 1000;
    clock.orbitalElapsedSeconds = toOrbitalElapsedSeconds(clock.currentTimeMs);
  }, -100);

  return null;
}
