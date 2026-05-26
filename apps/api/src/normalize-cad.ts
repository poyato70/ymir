import { createNeoObject } from "@ymir/domain";
import type { CloseApproach, NeoObject } from "@ymir/domain";
import type { CadCloseApproach } from "@ymir/nasa-clients";

const normalizeKey = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const createNeoKeys = (neo: NeoObject): readonly string[] => {
  const keys = [neo.id, neo.designation, neo.sourceIds.neows, neo.name.replace(/[()]/g, "")].filter(
    (value): value is string => value !== null && value !== undefined && value.length > 0
  );

  return keys.map(normalizeKey);
};

const toCloseApproach = (approach: CadCloseApproach): CloseApproach | null => {
  if (approach.distanceAu === null || approach.relativeVelocityKmPerSecond === null) {
    return null;
  }

  return {
    date: approach.closeApproachDate,
    distanceAu: approach.distanceAu,
    velocityKmPerSecond: approach.relativeVelocityKmPerSecond
  };
};

const indexCadApproaches = (
  approaches: readonly CadCloseApproach[]
): ReadonlyMap<string, CadCloseApproach> => {
  const index = new Map<string, CadCloseApproach>();

  for (const approach of approaches) {
    index.set(normalizeKey(approach.designation), approach);

    if (approach.fullName !== null) {
      index.set(normalizeKey(approach.fullName.replace(/[()]/g, "")), approach);
    }
  }

  return index;
};

const findApproach = (
  neo: NeoObject,
  approachesByKey: ReadonlyMap<string, CadCloseApproach>
): CadCloseApproach | null => {
  for (const key of createNeoKeys(neo)) {
    const approach = approachesByKey.get(key);

    if (approach !== undefined) {
      return approach;
    }
  }

  return null;
};

export const mergeCadCloseApproaches = (
  neos: readonly NeoObject[],
  approaches: readonly CadCloseApproach[]
): readonly NeoObject[] => {
  const approachesByKey = indexCadApproaches(approaches);

  return neos.map((neo) => {
    const cadApproach = findApproach(neo, approachesByKey);
    const closeApproach = cadApproach === null ? null : toCloseApproach(cadApproach);

    if (cadApproach === null || closeApproach === null) {
      return neo;
    }

    return createNeoObject({
      ...neo,
      designation: neo.designation ?? cadApproach.designation,
      sourceIds: {
        ...neo.sourceIds,
        cad: cadApproach.designation
      },
      velocityKmPerSecond: closeApproach.velocityKmPerSecond,
      distanceAu: closeApproach.distanceAu,
      closeApproach,
      risk: {
        ...neo.risk,
        source: neo.risk.source ?? "cad"
      }
    });
  });
};
