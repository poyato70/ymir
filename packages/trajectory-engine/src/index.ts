import type { NeoObject, Trajectory, TrajectoryPoint, Vector3 } from "@ymir/domain";
import { propagateOrbit } from "@ymir/orbital-engine";

export interface TrajectoryOptions {
  readonly simulationTime?: string;
  readonly points?: number;
  readonly hoursBefore?: number;
  readonly hoursAfter?: number;
}

const DEFAULT_SIMULATION_TIME = "1970-01-01T00:00:00.000Z";
const DEFAULT_POINTS = 48;
const MIN_POINTS = 2;
const MAX_POINTS = 96;
const DEFAULT_HOURS_BEFORE = 72;
const DEFAULT_HOURS_AFTER = 72;
const MIN_DISTANCE_AU = 0.35;
const MAX_DISTANCE_AU = 9.5;
const MAX_SOURCE_DISTANCE_AU = 1.25;
const HOUR_MS = 60 * 60 * 1_000;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const round = (value: number, precision = 6): number => {
  const factor = 10 ** precision;

  return Math.round(value * factor) / factor;
};

const parseTimeMs = (value: string): number => {
  const parsed = Date.parse(value);

  return Number.isFinite(parsed) ? parsed : Date.parse(DEFAULT_SIMULATION_TIME);
};

const toIsoTime = (timeMs: number): string => new Date(timeMs).toISOString();

const hashId = (id: string): number => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};

const getSourceDistanceAu = (neo: NeoObject): number =>
  neo.distanceAu ?? neo.closeApproach?.distanceAu ?? MAX_SOURCE_DISTANCE_AU;

const normalizeDistanceAu = (sourceDistanceAu: number): number => {
  if (!Number.isFinite(sourceDistanceAu)) {
    return MAX_DISTANCE_AU;
  }

  const clampedDistance = clamp(sourceDistanceAu, 0, MAX_SOURCE_DISTANCE_AU);
  const normalized = clampedDistance / MAX_SOURCE_DISTANCE_AU;

  return MIN_DISTANCE_AU + normalized * (MAX_DISTANCE_AU - MIN_DISTANCE_AU);
};

const createBasePosition = (neo: NeoObject): Vector3 => {
  if (neo.position !== null) {
    return neo.position;
  }

  const hash = hashId(neo.id);
  const angle = ((hash % 3600) / 3600) * Math.PI * 2;
  const distance = normalizeDistanceAu(getSourceDistanceAu(neo));
  const inclinationSource = neo.orbitalElements?.inclinationDeg ?? hash % 35;
  const inclinationRadians = (clamp(inclinationSource, -35, 35) * Math.PI) / 180;

  return {
    x: round(Math.cos(angle) * distance),
    y: round(Math.sin(angle) * distance),
    z: round(Math.sin(inclinationRadians) * distance * 0.35),
    unit: "au"
  };
};

const getBaseAngle = (position: Vector3): number => Math.atan2(position.y, position.x);

const getInclination = (neo: NeoObject, hash: number): number => {
  const inclinationDeg = neo.orbitalElements?.inclinationDeg ?? hash % 35;

  return (clamp(inclinationDeg, -35, 35) * Math.PI) / 180;
};

const getAngularVelocity = (neo: NeoObject, hash: number): number => {
  const velocity = neo.velocityKmPerSecond ?? 12;
  const velocityFactor = clamp(velocity / 35, 0.18, 1.6);

  return (0.028 + (hash % 11) * 0.002) * velocityFactor;
};

const createTrajectoryPoint = (
  neo: NeoObject,
  timeMs: number,
  centerTimeMs: number,
  basePosition: Vector3,
  hash: number
): TrajectoryPoint => {
  const elapsedHours = (timeMs - centerTimeMs) / HOUR_MS;
  const distance = Math.hypot(basePosition.x, basePosition.y);
  const eccentricity = clamp(neo.orbitalElements?.eccentricity ?? (hash % 24) / 100, 0, 0.62);
  const radius = distance * (1 + eccentricity * Math.sin(elapsedHours * 0.035 + hash));
  const angle = getBaseAngle(basePosition) + elapsedHours * getAngularVelocity(neo, hash);
  const inclination = getInclination(neo, hash);

  return {
    time: toIsoTime(timeMs),
    position: {
      x: round(Math.cos(angle) * radius),
      y: round(Math.sin(angle) * radius),
      z: round(Math.sin(angle * 0.5 + hash) * Math.sin(inclination) * radius * 0.35),
      unit: "au"
    },
    distanceAu: round(Math.max(0, radius))
  };
};

export const generateTrajectory = (neo: NeoObject, options: TrajectoryOptions = {}): Trajectory => {
  const centerTimeMs = parseTimeMs(
    options.simulationTime ?? neo.closeApproach?.date ?? DEFAULT_SIMULATION_TIME
  );
  const pointCount = Math.floor(clamp(options.points ?? DEFAULT_POINTS, MIN_POINTS, MAX_POINTS));
  const hoursBefore = Math.max(0, options.hoursBefore ?? DEFAULT_HOURS_BEFORE);
  const hoursAfter = Math.max(0, options.hoursAfter ?? DEFAULT_HOURS_AFTER);
  const spanHours = Math.max(1, hoursBefore + hoursAfter);
  const startTimeMs = centerTimeMs - hoursBefore * HOUR_MS;
  const stepMs = (spanHours * HOUR_MS) / (pointCount - 1);
  const orbitalElements = neo.orbitalElements;

  if (orbitalElements !== null) {
    return {
      objectId: neo.id,
      points: Array.from({ length: pointCount }, (_value, index) => {
        const time = toIsoTime(startTimeMs + stepMs * index);
        const orbitalState = propagateOrbit(neo.id, orbitalElements, time);

        return {
          time,
          position: orbitalState.position,
          distanceAu: orbitalState.radiusAu
        };
      })
    };
  }
  const basePosition = createBasePosition(neo);
  const hash = hashId(neo.id);

  return {
    objectId: neo.id,
    points: Array.from({ length: pointCount }, (_value, index) =>
      createTrajectoryPoint(neo, startTimeMs + stepMs * index, centerTimeMs, basePosition, hash)
    )
  };
};

export const interpolateTrajectory = (trajectory: Trajectory, time: string): TrajectoryPoint => {
  const [firstPoint] = trajectory.points;

  if (firstPoint === undefined) {
    throw new Error("Cannot interpolate an empty trajectory");
  }

  const targetMs = parseTimeMs(time);

  if (targetMs <= parseTimeMs(firstPoint.time)) {
    return firstPoint;
  }

  for (let index = 1; index < trajectory.points.length; index += 1) {
    const nextPoint = trajectory.points[index];
    const previousPoint = trajectory.points[index - 1];

    if (nextPoint === undefined || previousPoint === undefined) {
      continue;
    }

    const nextMs = parseTimeMs(nextPoint.time);

    if (targetMs <= nextMs) {
      const previousMs = parseTimeMs(previousPoint.time);
      const ratio = clamp((targetMs - previousMs) / (nextMs - previousMs), 0, 1);

      return {
        time: toIsoTime(targetMs),
        position: {
          x: round(
            previousPoint.position.x + (nextPoint.position.x - previousPoint.position.x) * ratio
          ),
          y: round(
            previousPoint.position.y + (nextPoint.position.y - previousPoint.position.y) * ratio
          ),
          z: round(
            previousPoint.position.z + (nextPoint.position.z - previousPoint.position.z) * ratio
          ),
          unit: previousPoint.position.unit
        },
        distanceAu: round(
          previousPoint.distanceAu + (nextPoint.distanceAu - previousPoint.distanceAu) * ratio
        )
      };
    }
  }

  const lastPoint = trajectory.points[trajectory.points.length - 1];

  if (lastPoint === undefined) {
    return firstPoint;
  }

  return lastPoint;
};
