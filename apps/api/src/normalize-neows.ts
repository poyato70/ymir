import { createNeoObject } from "@ymir/domain";
import type { CloseApproach, DiameterRange, NeoObject, RiskLevel } from "@ymir/domain";
import type { NeowsFeedResponse, NeowsObject } from "@ymir/nasa-clients";

const parseFiniteNumber = (value: string | number | undefined): number | null => {
  if (value === undefined) {
    return null;
  }

  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeDiameter = (neo: NeowsObject): DiameterRange | null => {
  const kilometers = neo.estimated_diameter?.kilometers;

  if (kilometers === undefined) {
    return null;
  }

  return {
    minKm: kilometers.estimated_diameter_min,
    maxKm: kilometers.estimated_diameter_max
  };
};

const normalizeCloseApproach = (neo: NeowsObject): CloseApproach | null => {
  const [approach] = neo.close_approach_data;

  if (approach === undefined) {
    return null;
  }

  const distanceAu = parseFiniteNumber(approach.miss_distance.astronomical);
  const velocityKmPerSecond = parseFiniteNumber(approach.relative_velocity.kilometers_per_second);

  if (distanceAu === null || velocityKmPerSecond === null) {
    return null;
  }

  return {
    date: approach.close_approach_date ?? approach.close_approach_date_full ?? "unknown",
    distanceAu,
    velocityKmPerSecond
  };
};

const extractDesignationFromName = (name: string): string | null => {
  const match = /\(([^)]+)\)/.exec(name);

  if (match?.[1] === undefined) {
    return null;
  }

  return match[1].trim();
};

const normalizeRiskLevel = (neo: NeowsObject): RiskLevel => {
  if (neo.is_sentry_object === true) {
    return "high";
  }

  return neo.is_potentially_hazardous_asteroid ? "medium" : "low";
};

export const normalizeNeowsObject = (neo: NeowsObject): NeoObject => {
  const closeApproach = normalizeCloseApproach(neo);

  return createNeoObject({
    id: neo.id,
    name: neo.name,
    designation: extractDesignationFromName(neo.name) ?? neo.neo_reference_id ?? null,
    sourceIds: {
      neows: neo.id
    },
    diameter: normalizeDiameter(neo),
    velocityKmPerSecond: closeApproach?.velocityKmPerSecond ?? null,
    distanceAu: closeApproach?.distanceAu ?? null,
    closeApproach,
    risk: {
      level: normalizeRiskLevel(neo),
      impactProbability: null,
      source: "neows"
    },
    orbitalElements: null,
    position: null
  });
};

export const normalizeNeowsFeed = (feed: NeowsFeedResponse): readonly NeoObject[] =>
  Object.values(feed.near_earth_objects)
    .flat()
    .map((neo) => normalizeNeowsObject(neo));
