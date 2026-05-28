import type { SceneObject, Vector3 as DomainVector3 } from "@ymir/domain";

import type { OrbitPoint } from "./OrbitPathLine.js";

export interface AsteroidOrbitalElements {
  readonly semiMajorAxis: number;
  readonly eccentricity: number;
  readonly inclination: number;
  readonly orbitalPeriod: number;
  readonly meanAnomaly: number;
}

const AU_TO_SCENE_UNITS = 3;
const MIN_ORBIT_RADIUS = 0.75;
const MAX_ORBIT_RADIUS = 15.5;
const MIN_ORBITAL_PERIOD = 90;
const TWO_PI = Math.PI * 2;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const round = (value: number, precision = 6): number => {
  const factor = 10 ** precision;

  return Math.round(value * factor) / factor;
};

const normalizeAngle = (angle: number): number => {
  const normalized = angle % TWO_PI;

  return normalized < 0 ? normalized + TWO_PI : normalized;
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const hashId = (id: string): number => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};

const distanceFromPosition = (position: DomainVector3): number =>
  Math.hypot(position.x, position.z);

const periodFromSemiMajorAxis = (semiMajorAxisAu: number): number =>
  Math.max(MIN_ORBITAL_PERIOD, Math.sqrt(semiMajorAxisAu ** 3) * 365.25);

export const createAsteroidOrbitalElements = (
  sceneObject: SceneObject
): AsteroidOrbitalElements => {
  const sourceElements = sceneObject.neo.orbitalElements;

  if (sourceElements !== null) {
    const semiMajorAxis = clamp(
      sourceElements.semiMajorAxisAu * AU_TO_SCENE_UNITS,
      MIN_ORBIT_RADIUS,
      MAX_ORBIT_RADIUS
    );
    const orbitalPeriod =
      sourceElements.orbitalPeriodDays ?? periodFromSemiMajorAxis(sourceElements.semiMajorAxisAu);

    return {
      eccentricity: clamp(sourceElements.eccentricity, 0, 0.88),
      inclination: toRadians(clamp(sourceElements.inclinationDeg, -55, 55)),
      meanAnomaly: toRadians(sourceElements.meanAnomalyDeg),
      orbitalPeriod: Math.max(MIN_ORBITAL_PERIOD, orbitalPeriod),
      semiMajorAxis
    };
  }

  const hash = hashId(sceneObject.id);
  const sourceDistance = Math.max(distanceFromPosition(sceneObject.position), MIN_ORBIT_RADIUS);
  const semiMajorAxis = clamp(sourceDistance * (1.08 + (hash % 17) / 100), 0.9, MAX_ORBIT_RADIUS);
  const estimatedAu = semiMajorAxis / AU_TO_SCENE_UNITS;

  return {
    eccentricity: 0.08 + ((hash >> 4) % 34) / 100,
    inclination: toRadians(-18 + ((hash >> 9) % 36)),
    meanAnomaly: ((hash % 3600) / 3600) * TWO_PI,
    orbitalPeriod: periodFromSemiMajorAxis(Math.max(0.35, estimatedAu)),
    semiMajorAxis
  };
};

export const getOrbitalSpeed = (elements: AsteroidOrbitalElements): number =>
  TWO_PI / elements.orbitalPeriod;

export const solveKepler = (meanAnomaly: number, eccentricity: number): number => {
  const normalizedMeanAnomaly = normalizeAngle(meanAnomaly);
  let eccentricAnomaly =
    eccentricity < 0.8 ? normalizedMeanAnomaly : Math.PI;

  for (let iteration = 0; iteration < 7; iteration += 1) {
    const numerator =
      eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - normalizedMeanAnomaly;
    const denominator = 1 - eccentricity * Math.cos(eccentricAnomaly);

    eccentricAnomaly -= numerator / denominator;
  }

  return eccentricAnomaly;
};

export const trueAnomalyFromEccentricAnomaly = (
  eccentricAnomaly: number,
  eccentricity: number
): number =>
  Math.atan2(
    Math.sqrt(1 - eccentricity ** 2) * Math.sin(eccentricAnomaly),
    Math.cos(eccentricAnomaly) - eccentricity
  );

export const propagateAsteroidOrbit = (
  elements: AsteroidOrbitalElements,
  meanAnomaly: number
): DomainVector3 => {
  const eccentricAnomaly = solveKepler(meanAnomaly, elements.eccentricity);
  const trueAnomaly = trueAnomalyFromEccentricAnomaly(
    eccentricAnomaly,
    elements.eccentricity
  );
  const radius = elements.semiMajorAxis * (1 - elements.eccentricity * Math.cos(eccentricAnomaly));
  const orbitalX = Math.cos(trueAnomaly) * radius;
  const orbitalZ = Math.sin(trueAnomaly) * radius;
  const inclinedY = orbitalZ * Math.sin(elements.inclination) * 0.55;
  const inclinedZ = orbitalZ * Math.cos(elements.inclination);

  return {
    unit: "au",
    x: round(orbitalX),
    y: round(inclinedY),
    z: round(inclinedZ)
  };
};

export const getAsteroidPositionAtElapsedDays = (
  sceneObject: SceneObject,
  elapsedDays: number
): DomainVector3 => {
  const elements = createAsteroidOrbitalElements(sceneObject);
  const meanAnomaly = elements.meanAnomaly + getOrbitalSpeed(elements) * elapsedDays;

  return propagateAsteroidOrbit(elements, meanAnomaly);
};

export const createAsteroidOrbitPoints = (
  sceneObject: SceneObject,
  sampleCount: number
): readonly OrbitPoint[] => {
  const elements = createAsteroidOrbitalElements(sceneObject);
  const orbitalSpeed = getOrbitalSpeed(elements);
  const stepDays = elements.orbitalPeriod / sampleCount;

  return Array.from({ length: sampleCount }, (_value, index) => {
    const meanAnomaly = elements.meanAnomaly + orbitalSpeed * stepDays * index;
    const position = propagateAsteroidOrbit(elements, meanAnomaly);

    return [position.x, position.y, position.z] as const;
  });
};
