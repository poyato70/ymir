import type { Prisma, YmirDbClient } from "@ymir/db";

import type {
  IngestionPersistence,
  PersistedApproachInput,
  PersistedNeoInput,
  PersistedOrbitalElementInput,
  PersistedRiskInput,
  RawPayloadInput
} from "./types.js";

const toJsonInput = (value: unknown): Prisma.InputJsonValue => value as Prisma.InputJsonValue;

export const createPrismaIngestionPersistence = (db: YmirDbClient): IngestionPersistence => ({
  startRun: async (source) => {
    const run = await db.ingestionRun.create({
      data: {
        source,
        status: "running"
      },
      select: {
        id: true
      }
    });

    return run;
  },
  completeRun: async (runId, errorMessage) => {
    await db.ingestionRun.update({
      where: {
        id: runId
      },
      data: {
        completedAt: new Date(),
        status: errorMessage === undefined ? "completed" : "failed",
        errorMessage: errorMessage ?? null
      }
    });
  },
  upsertNeo: async (input: PersistedNeoInput) => {
    await db.neo.upsert({
      where: {
        internalId: input.internalId
      },
      create: input,
      update: {
        name: input.name,
        designation: input.designation,
        diameterMinKm: input.diameterMinKm,
        diameterMaxKm: input.diameterMaxKm,
        currentDistanceAu: input.currentDistanceAu,
        currentVelocityKps: input.currentVelocityKps,
        lastObservedAt: input.lastObservedAt
      }
    });
  },
  upsertApproach: async (input: PersistedApproachInput) => {
    const neo = await db.neo.findUniqueOrThrow({
      where: {
        internalId: input.internalId
      },
      select: {
        id: true
      }
    });

    await db.approach.upsert({
      where: {
        neoId_source_approachDateText: {
          neoId: neo.id,
          source: input.source,
          approachDateText: input.approachDateText
        }
      },
      create: {
        neoId: neo.id,
        source: input.source,
        approachDate: input.approachDate,
        approachDateText: input.approachDateText,
        distanceAu: input.distanceAu,
        distanceMinAu: input.distanceMinAu,
        distanceMaxAu: input.distanceMaxAu,
        relativeVelocityKmPerSecond: input.relativeVelocityKmPerSecond
      },
      update: {
        approachDate: input.approachDate,
        distanceAu: input.distanceAu,
        distanceMinAu: input.distanceMinAu,
        distanceMaxAu: input.distanceMaxAu,
        relativeVelocityKmPerSecond: input.relativeVelocityKmPerSecond
      }
    });
  },
  upsertRisk: async (input: PersistedRiskInput) => {
    const neo = await db.neo.findUniqueOrThrow({
      where: {
        internalId: input.internalId
      },
      select: {
        id: true
      }
    });

    await db.riskAssessment.upsert({
      where: {
        neoId_source: {
          neoId: neo.id,
          source: input.source
        }
      },
      create: {
        neoId: neo.id,
        source: input.source,
        level: input.level,
        impactProbability: input.impactProbability,
        palermoScale: input.palermoScale,
        torinoScale: input.torinoScale,
        impactRange: input.impactRange
      },
      update: {
        level: input.level,
        impactProbability: input.impactProbability,
        palermoScale: input.palermoScale,
        torinoScale: input.torinoScale,
        impactRange: input.impactRange,
        assessedAt: new Date()
      }
    });
  },
  upsertOrbitalElements: async (input: PersistedOrbitalElementInput) => {
    const neo = await db.neo.findUniqueOrThrow({
      where: {
        internalId: input.internalId
      },
      select: {
        id: true
      }
    });

    await db.orbitalElement.upsert({
      where: {
        neoId_source: {
          neoId: neo.id,
          source: input.source
        }
      },
      create: {
        neoId: neo.id,
        source: input.source,
        epoch: input.epoch,
        epochJulianDay: input.epochJulianDay,
        semiMajorAxisAu: input.semiMajorAxisAu,
        eccentricity: input.eccentricity,
        inclinationDeg: input.inclinationDeg,
        longitudeAscendingNodeDeg: input.longitudeAscendingNodeDeg,
        argumentOfPeriapsisDeg: input.argumentOfPeriapsisDeg,
        meanAnomalyDeg: input.meanAnomalyDeg,
        orbitalPeriodDays: input.orbitalPeriodDays,
        meanMotionDegPerDay: input.meanMotionDegPerDay,
        perihelionDistanceAu: input.perihelionDistanceAu,
        aphelionDistanceAu: input.aphelionDistanceAu
      },
      update: {
        epoch: input.epoch,
        epochJulianDay: input.epochJulianDay,
        semiMajorAxisAu: input.semiMajorAxisAu,
        eccentricity: input.eccentricity,
        inclinationDeg: input.inclinationDeg,
        longitudeAscendingNodeDeg: input.longitudeAscendingNodeDeg,
        argumentOfPeriapsisDeg: input.argumentOfPeriapsisDeg,
        meanAnomalyDeg: input.meanAnomalyDeg,
        orbitalPeriodDays: input.orbitalPeriodDays,
        meanMotionDegPerDay: input.meanMotionDegPerDay,
        perihelionDistanceAu: input.perihelionDistanceAu,
        aphelionDistanceAu: input.aphelionDistanceAu,
        assessedAt: new Date()
      }
    });
  },
  storeRawPayload: async (input: RawPayloadInput) => {
    const neo =
      input.internalId === null
        ? null
        : await db.neo.findUnique({
            where: {
              internalId: input.internalId
            },
            select: {
              id: true
            }
          });

    await db.rawNasaPayload.upsert({
      where: {
        source_sourceKey: {
          source: input.source,
          sourceKey: input.sourceKey
        }
      },
      create: {
        neoId: neo?.id ?? null,
        source: input.source,
        sourceKey: input.sourceKey,
        payload: toJsonInput(input.payload)
      },
      update: {
        neoId: neo?.id ?? null,
        fetchedAt: new Date(),
        payload: toJsonInput(input.payload)
      }
    });
  }
});
