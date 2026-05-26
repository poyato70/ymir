import type { OrbitalElements, OrbitalState, Vector3 } from "@ymir/domain";

const JULIAN_UNIX_EPOCH = 2_440_587.5;
const MS_PER_DAY = 86_400_000;
const GAUSSIAN_GRAVITATIONAL_CONSTANT_RAD_PER_DAY = 0.017_202_098_95;
const MAX_KEPLER_ITERATIONS = 30;
const KEPLER_TOLERANCE = 1e-10;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
const toDegrees = (radians: number): number => (radians * 180) / Math.PI;

const normalizeRadians = (radians: number): number => {
  const fullTurn = Math.PI * 2;
  const normalized = radians % fullTurn;

  return normalized < 0 ? normalized + fullTurn : normalized;
};

const round = (value: number, precision = 9): number => {
  const factor = 10 ** precision;

  return Math.round(value * factor) / factor;
};

export const dateToJulianDay = (time: string): number =>
  Date.parse(time) / MS_PER_DAY + JULIAN_UNIX_EPOCH;

export const solveKeplerEquation = (meanAnomalyRad: number, eccentricity: number): number => {
  const normalizedMeanAnomaly = normalizeRadians(meanAnomalyRad);
  let eccentricAnomaly =
    eccentricity < 0.8 ? normalizedMeanAnomaly : Math.PI;

  for (let iteration = 0; iteration < MAX_KEPLER_ITERATIONS; iteration += 1) {
    const delta =
      (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - normalizedMeanAnomaly) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
    eccentricAnomaly -= delta;

    if (Math.abs(delta) < KEPLER_TOLERANCE) {
      break;
    }
  }

  return normalizeRadians(eccentricAnomaly);
};

export const eccentricToTrueAnomaly = (
  eccentricAnomalyRad: number,
  eccentricity: number
): number => {
  const numerator = Math.sqrt(1 + eccentricity) * Math.sin(eccentricAnomalyRad / 2);
  const denominator = Math.sqrt(1 - eccentricity) * Math.cos(eccentricAnomalyRad / 2);

  return normalizeRadians(2 * Math.atan2(numerator, denominator));
};

const getMeanMotionRadPerDay = (elements: OrbitalElements): number => {
  if (elements.meanMotionDegPerDay !== null) {
    return toRadians(elements.meanMotionDegPerDay);
  }

  return GAUSSIAN_GRAVITATIONAL_CONSTANT_RAD_PER_DAY / elements.semiMajorAxisAu ** 1.5;
};

const rotatePerifocalToEcliptic = (
  xPerifocal: number,
  yPerifocal: number,
  elements: OrbitalElements
): Vector3 => {
  const longitudeNode = toRadians(elements.longitudeAscendingNodeDeg);
  const inclination = toRadians(elements.inclinationDeg);
  const argumentPeriapsis = toRadians(elements.argumentOfPeriapsisDeg);
  const cosNode = Math.cos(longitudeNode);
  const sinNode = Math.sin(longitudeNode);
  const cosInclination = Math.cos(inclination);
  const sinInclination = Math.sin(inclination);
  const cosArgument = Math.cos(argumentPeriapsis);
  const sinArgument = Math.sin(argumentPeriapsis);

  return {
    x: round(
      (cosNode * cosArgument - sinNode * sinArgument * cosInclination) * xPerifocal +
        (-cosNode * sinArgument - sinNode * cosArgument * cosInclination) * yPerifocal
    ),
    y: round(
      (sinNode * cosArgument + cosNode * sinArgument * cosInclination) * xPerifocal +
        (-sinNode * sinArgument + cosNode * cosArgument * cosInclination) * yPerifocal
    ),
    z: round(sinArgument * sinInclination * xPerifocal + cosArgument * sinInclination * yPerifocal),
    unit: "au"
  };
};

export const propagateOrbit = (
  objectId: string,
  elements: OrbitalElements,
  targetTime: string
): OrbitalState => {
  const epochJulianDay = elements.epochJulianDay ?? Number(elements.epoch);
  const targetJulianDay = dateToJulianDay(targetTime);
  const deltaDays = targetJulianDay - epochJulianDay;
  const meanMotion = getMeanMotionRadPerDay(elements);
  const meanAnomaly = normalizeRadians(toRadians(elements.meanAnomalyDeg) + meanMotion * deltaDays);
  const eccentricAnomaly = solveKeplerEquation(meanAnomaly, elements.eccentricity);
  const trueAnomaly = eccentricToTrueAnomaly(eccentricAnomaly, elements.eccentricity);
  const radiusAu = elements.semiMajorAxisAu * (1 - elements.eccentricity * Math.cos(eccentricAnomaly));
  const xPerifocal = radiusAu * Math.cos(trueAnomaly);
  const yPerifocal = radiusAu * Math.sin(trueAnomaly);
  const position = rotatePerifocalToEcliptic(xPerifocal, yPerifocal, elements);

  return {
    objectId,
    epoch: targetTime,
    position,
    trueAnomalyDeg: round(toDegrees(trueAnomaly), 6),
    eccentricAnomalyDeg: round(toDegrees(eccentricAnomaly), 6),
    meanAnomalyDeg: round(toDegrees(meanAnomaly), 6),
    radiusAu: round(radiusAu)
  };
};
