import type { RiskLevel } from "@ymir/domain";
import type { CadCloseApproach, NeowsObject, SentrySummaryObject } from "@ymir/nasa-clients";

import type { PersistedApproachInput, PersistedNeoInput, PersistedRiskInput } from "./types.js";

const parseNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const parseDate = (value: string | null | undefined): Date | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = Date.parse(value);

  return Number.isFinite(parsed) ? new Date(parsed) : null;
};

const extractDesignationFromName = (name: string): string | null => {
  const match = /\(([^)]+)\)/.exec(name);

  return match?.[1]?.trim() ?? null;
};

export const createInternalId = (source: string, id: string): string =>
  `${source}:${id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

const getFirstNeowsApproach = (neo: NeowsObject) => neo.close_approach_data[0];

export const mapNeowsObjectToNeoInput = (neo: NeowsObject): PersistedNeoInput => {
  const approach = getFirstNeowsApproach(neo);
  const kilometers = neo.estimated_diameter?.kilometers;

  return {
    internalId: createInternalId("neows", neo.id),
    name: neo.name,
    designation: extractDesignationFromName(neo.name) ?? neo.neo_reference_id ?? null,
    nasaNeoId: neo.id,
    diameterMinKm: kilometers?.estimated_diameter_min ?? null,
    diameterMaxKm: kilometers?.estimated_diameter_max ?? null,
    currentDistanceAu: parseNumber(approach?.miss_distance.astronomical),
    currentVelocityKps: parseNumber(approach?.relative_velocity.kilometers_per_second),
    lastObservedAt: parseDate(approach?.close_approach_date ?? approach?.close_approach_date_full)
  };
};

export const mapNeowsObjectToApproachInput = (
  neo: NeowsObject
): PersistedApproachInput | null => {
  const approach = getFirstNeowsApproach(neo);

  if (approach === undefined) {
    return null;
  }

  const approachDateText = approach.close_approach_date ?? approach.close_approach_date_full;

  if (approachDateText === undefined) {
    return null;
  }

  return {
    internalId: createInternalId("neows", neo.id),
    source: "neows",
    approachDate: parseDate(approachDateText),
    approachDateText,
    distanceAu: parseNumber(approach.miss_distance.astronomical),
    distanceMinAu: null,
    distanceMaxAu: null,
    relativeVelocityKmPerSecond: parseNumber(approach.relative_velocity.kilometers_per_second)
  };
};

export const mapCadApproachToNeoInput = (approach: CadCloseApproach): PersistedNeoInput => ({
  internalId: createInternalId("cad", approach.designation),
  name: approach.fullName ?? approach.designation,
  designation: approach.designation,
  nasaNeoId: null,
  diameterMinKm: null,
  diameterMaxKm: null,
  currentDistanceAu: approach.distanceAu,
  currentVelocityKps: approach.relativeVelocityKmPerSecond,
  lastObservedAt: parseDate(approach.closeApproachDate)
});

export const mapCadApproachToApproachInput = (
  approach: CadCloseApproach
): PersistedApproachInput => ({
  internalId: createInternalId("cad", approach.designation),
  source: "cad",
  approachDate: parseDate(approach.closeApproachDate),
  approachDateText: approach.closeApproachDate,
  distanceAu: approach.distanceAu,
  distanceMinAu: approach.distanceMinAu,
  distanceMaxAu: approach.distanceMaxAu,
  relativeVelocityKmPerSecond: approach.relativeVelocityKmPerSecond
});

export const mapSentryRiskLevel = (object: SentrySummaryObject): RiskLevel => {
  const torinoScale = object.torinoScaleMax ?? 0;
  const probability = object.impactProbability ?? 0;
  const palermoScale = object.palermoScaleMax ?? object.palermoScaleCumulative ?? -20;

  if (torinoScale >= 1 || probability >= 1e-4 || palermoScale >= -2) {
    return "high";
  }

  if (probability > 0 || palermoScale > -6) {
    return "medium";
  }

  return "low";
};

export const mapSentryObjectToNeoInput = (object: SentrySummaryObject): PersistedNeoInput => ({
  internalId: createInternalId("sentry", object.designation),
  name: object.fullName ?? object.designation,
  designation: object.designation,
  nasaNeoId: null,
  diameterMinKm: object.diameterKm,
  diameterMaxKm: object.diameterKm,
  currentDistanceAu: null,
  currentVelocityKps: null,
  lastObservedAt: parseDate(object.lastObserved)
});

export const mapSentryObjectToRiskInput = (object: SentrySummaryObject): PersistedRiskInput => ({
  internalId: createInternalId("sentry", object.designation),
  source: "sentry",
  level: mapSentryRiskLevel(object),
  impactProbability: object.impactProbability,
  palermoScale: object.palermoScaleMax ?? object.palermoScaleCumulative,
  torinoScale: object.torinoScaleMax,
  impactRange: object.impactRange
});
