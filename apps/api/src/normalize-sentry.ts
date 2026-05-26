import { createNeoObject } from "@ymir/domain";
import type { NeoObject, RiskLevel } from "@ymir/domain";
import type { SentrySummaryObject } from "@ymir/nasa-clients";

const normalizeKey = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const createNeoKeys = (neo: NeoObject): readonly string[] => {
  const keys = [neo.id, neo.designation, neo.sourceIds.neows, neo.name.replace(/[()]/g, "")].filter(
    (value): value is string => value !== null && value !== undefined && value.length > 0
  );

  return keys.map(normalizeKey);
};

const indexSentryObjects = (
  objects: readonly SentrySummaryObject[]
): ReadonlyMap<string, SentrySummaryObject> => {
  const index = new Map<string, SentrySummaryObject>();

  for (const object of objects) {
    index.set(normalizeKey(object.designation), object);

    if (object.fullName !== null) {
      index.set(normalizeKey(object.fullName.replace(/[()]/g, "")), object);
    }
  }

  return index;
};

const findSentryObject = (
  neo: NeoObject,
  sentryByKey: ReadonlyMap<string, SentrySummaryObject>
): SentrySummaryObject | null => {
  for (const key of createNeoKeys(neo)) {
    const sentryObject = sentryByKey.get(key);

    if (sentryObject !== undefined) {
      return sentryObject;
    }
  }

  return null;
};

const classifyRisk = (sentryObject: SentrySummaryObject): RiskLevel => {
  const torinoScale = sentryObject.torinoScaleMax ?? 0;
  const probability = sentryObject.impactProbability ?? 0;
  const palermoScale = sentryObject.palermoScaleMax ?? sentryObject.palermoScaleCumulative ?? -20;

  if (torinoScale >= 1 || probability >= 1e-4 || palermoScale >= -2) {
    return "high";
  }

  if (probability > 0 || palermoScale > -6) {
    return "medium";
  }

  return "low";
};

export const mergeSentryRisk = (
  neos: readonly NeoObject[],
  sentryObjects: readonly SentrySummaryObject[]
): readonly NeoObject[] => {
  const sentryByKey = indexSentryObjects(sentryObjects);

  return neos.map((neo) => {
    const sentryObject = findSentryObject(neo, sentryByKey);

    if (sentryObject === null) {
      return neo;
    }

    return createNeoObject({
      ...neo,
      designation: neo.designation ?? sentryObject.designation,
      sourceIds: {
        ...neo.sourceIds,
        sentry: sentryObject.sentryId ?? sentryObject.designation
      },
      risk: {
        level: classifyRisk(sentryObject),
        impactProbability: sentryObject.impactProbability,
        source: "sentry"
      }
    });
  });
};
