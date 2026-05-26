import type { OrbitalElements } from "@ymir/domain";
import { coerceSbdbNumber } from "@ymir/nasa-clients";
import type { SbdbResponse } from "@ymir/nasa-clients";

const elementValue = (response: SbdbResponse, name: string): number | null => {
  const element = response.orbit.elements.find((candidate) => candidate.name === name);

  return coerceSbdbNumber(element?.value);
};

const requireElement = (response: SbdbResponse, name: string): number => {
  const value = elementValue(response, name);

  if (value === null) {
    throw new Error(`SBDB orbital element ${name} is missing`);
  }

  return value;
};

export const normalizeSbdbOrbitalElements = (response: SbdbResponse): OrbitalElements => {
  const epochJulianDay = coerceSbdbNumber(response.orbit.epoch);

  return {
    epoch: String(response.orbit.epoch),
    epochJulianDay,
    semiMajorAxisAu: requireElement(response, "a"),
    eccentricity: requireElement(response, "e"),
    inclinationDeg: requireElement(response, "i"),
    longitudeAscendingNodeDeg: requireElement(response, "om"),
    argumentOfPeriapsisDeg: requireElement(response, "w"),
    meanAnomalyDeg: requireElement(response, "ma"),
    orbitalPeriodDays: elementValue(response, "per"),
    meanMotionDegPerDay: elementValue(response, "n"),
    perihelionDistanceAu: elementValue(response, "q"),
    aphelionDistanceAu: elementValue(response, "ad"),
    source: "sbdb"
  };
};

export const getSbdbObjectLabel = (response: SbdbResponse): string =>
  response.object.shortname ??
  response.object.fullname ??
  response.object.des ??
  response.object.spkid ??
  "SBDB object";

export const getSbdbObjectId = (response: SbdbResponse): string =>
  response.object.spkid ?? response.object.des ?? getSbdbObjectLabel(response);
