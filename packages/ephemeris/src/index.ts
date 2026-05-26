import type { EphemerisPoint, EphemerisResponse, OrbitalElements } from "@ymir/domain";
import { propagateOrbit } from "@ymir/orbital-engine";

export interface EphemerisOptions {
  readonly objectId: string;
  readonly label: string;
  readonly elements: OrbitalElements;
  readonly startTime: string;
  readonly endTime: string;
  readonly stepHours: number;
  readonly generatedAt?: string;
}

const HOUR_MS = 60 * 60 * 1_000;
const MAX_POINTS = 720;

export const generateEphemeris = (options: EphemerisOptions): EphemerisResponse => {
  const startMs = Date.parse(options.startTime);
  const endMs = Date.parse(options.endTime);
  const stepMs = options.stepHours * HOUR_MS;

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs || stepMs <= 0) {
    throw new Error("Invalid ephemeris time range");
  }

  const points: EphemerisPoint[] = [];

  for (let timeMs = startMs; timeMs <= endMs && points.length < MAX_POINTS; timeMs += stepMs) {
    const time = new Date(timeMs).toISOString();
    const orbitalState = propagateOrbit(options.objectId, options.elements, time);

    points.push({
      time,
      position: orbitalState.position,
      orbitalState
    });
  }

  return {
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    objectId: options.objectId,
    label: options.label,
    startTime: new Date(startMs).toISOString(),
    endTime: new Date(endMs).toISOString(),
    stepHours: options.stepHours,
    points
  };
};
