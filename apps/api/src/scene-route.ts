import { detectSceneEvents } from "@ymir/alerts";
import type { YmirCacheClient } from "@ymir/cache";
import type { YmirDbClient } from "@ymir/db";
import { sceneResponseSchema } from "@ymir/domain";
import type { NeoObject, OrbitalElements, SceneResponse, SceneState } from "@ymir/domain";
import { createEducationalOverlays } from "@ymir/educational";
import { NasaHttpError, NasaTimeoutError, NasaValidationError } from "@ymir/nasa-clients";
import type {
  CadClient,
  NeowsClient,
  NeowsFeedParams,
  SbdbClient,
  SentryClient
} from "@ymir/nasa-clients";
import { createMetricsRegistry } from "@ymir/observability";
import type { MetricsRegistry } from "@ymir/observability";
import { buildSceneResponse } from "@ymir/scene-builder";
import type { SceneBuilderOptions } from "@ymir/scene-builder";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { SceneApiError } from "./errors.js";
import { mergeCadCloseApproaches } from "./normalize-cad.js";
import { normalizeNeowsFeed } from "./normalize-neows.js";
import { mergeSentryRisk } from "./normalize-sentry.js";
import { normalizeSbdbOrbitalElements } from "./normalize-sbdb.js";
import {
  createSceneCacheKey,
  createSceneStateHash,
  readSceneSnapshot,
  writeSceneSnapshot
} from "./scene-cache.js";

const sceneQuerySchema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  timeScale: z.coerce.number().positive().optional(),
  mode: z.enum(["realtime", "simulation"]).optional(),
  time: z.string().datetime().optional(),
  speedMultiplier: z.coerce.number().positive().optional(),
  selectedObjectId: z.string().min(1).optional(),
  showOrbits: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value !== "false")
});

const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

const getDefaultStartDate = (): string => toIsoDate(new Date());

const addDays = (date: Date, days: number): Date => {
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + days);

  return nextDate;
};

const getSimulationDate = (time: string | undefined): Date => {
  if (time === undefined) {
    return new Date();
  }

  return new Date(Date.parse(time));
};

const toSceneApiError = (error: unknown): SceneApiError => {
  if (error instanceof SceneApiError) {
    return error;
  }

  if (error instanceof NasaTimeoutError) {
    return new SceneApiError("NASA request timed out", 504, { cause: error });
  }

  if (error instanceof NasaHttpError) {
    return new SceneApiError("NASA request failed", 502, { cause: error });
  }

  if (error instanceof NasaValidationError) {
    return new SceneApiError("NASA response validation failed", 502, { cause: error });
  }

  return new SceneApiError("Scene generation failed", 500, { cause: error });
};

const getSbdbLookupString = (neo: NeoObject): string =>
  neo.designation ?? neo.name.replace(/[()]/g, "").trim();

const toNullableDate = (value: string | null): Date | null => {
  if (value === null) {
    return null;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? new Date(timestamp) : null;
};

const persistOrbitalElements = async (
  dbClient: YmirDbClient | undefined,
  neo: NeoObject,
  orbitalElements: OrbitalElements
): Promise<void> => {
  if (dbClient === undefined) {
    return;
  }

  const internalId = `neows-${neo.id.toLowerCase()}`;
  const lastObservedAt = toNullableDate(neo.closeApproach?.date ?? null);
  const persistedNeo = await dbClient.neo.upsert({
    create: {
      internalId,
      name: neo.name,
      designation: neo.designation,
      nasaNeoId: neo.sourceIds.neows ?? neo.id,
      diameterMinKm: neo.diameter?.minKm ?? null,
      diameterMaxKm: neo.diameter?.maxKm ?? null,
      currentDistanceAu: neo.distanceAu,
      currentVelocityKps: neo.velocityKmPerSecond,
      lastObservedAt
    },
    select: {
      id: true
    },
    update: {
      name: neo.name,
      designation: neo.designation,
      diameterMinKm: neo.diameter?.minKm ?? null,
      diameterMaxKm: neo.diameter?.maxKm ?? null,
      currentDistanceAu: neo.distanceAu,
      currentVelocityKps: neo.velocityKmPerSecond,
      lastObservedAt
    },
    where: {
      internalId
    }
  });

  await dbClient.orbitalElement.upsert({
    create: {
      neoId: persistedNeo.id,
      source: "sbdb",
      epoch: orbitalElements.epoch,
      epochJulianDay: orbitalElements.epochJulianDay,
      semiMajorAxisAu: orbitalElements.semiMajorAxisAu,
      eccentricity: orbitalElements.eccentricity,
      inclinationDeg: orbitalElements.inclinationDeg,
      longitudeAscendingNodeDeg: orbitalElements.longitudeAscendingNodeDeg,
      argumentOfPeriapsisDeg: orbitalElements.argumentOfPeriapsisDeg,
      meanAnomalyDeg: orbitalElements.meanAnomalyDeg,
      orbitalPeriodDays: orbitalElements.orbitalPeriodDays,
      meanMotionDegPerDay: orbitalElements.meanMotionDegPerDay,
      perihelionDistanceAu: orbitalElements.perihelionDistanceAu,
      aphelionDistanceAu: orbitalElements.aphelionDistanceAu
    },
    update: {
      epoch: orbitalElements.epoch,
      epochJulianDay: orbitalElements.epochJulianDay,
      semiMajorAxisAu: orbitalElements.semiMajorAxisAu,
      eccentricity: orbitalElements.eccentricity,
      inclinationDeg: orbitalElements.inclinationDeg,
      longitudeAscendingNodeDeg: orbitalElements.longitudeAscendingNodeDeg,
      argumentOfPeriapsisDeg: orbitalElements.argumentOfPeriapsisDeg,
      meanAnomalyDeg: orbitalElements.meanAnomalyDeg,
      orbitalPeriodDays: orbitalElements.orbitalPeriodDays,
      meanMotionDegPerDay: orbitalElements.meanMotionDegPerDay,
      perihelionDistanceAu: orbitalElements.perihelionDistanceAu,
      aphelionDistanceAu: orbitalElements.aphelionDistanceAu,
      assessedAt: new Date()
    },
    where: {
      neoId_source: {
        neoId: persistedNeo.id,
        source: "sbdb"
      }
    }
  });
};

const enrichSelectedWithSbdb = async (
  neos: readonly NeoObject[],
  selectedObjectId: string | null,
  dbClient: YmirDbClient | undefined,
  sbdbClient: SbdbClient | undefined,
  log: { readonly warn: (payload: unknown, message: string) => void }
): Promise<readonly NeoObject[]> => {
  if (selectedObjectId === null || sbdbClient === undefined) {
    return neos;
  }

  const selected = neos.find((neo) => neo.id === selectedObjectId);

  if (selected === undefined) {
    return neos;
  }

  try {
    const response = await sbdbClient.lookup({ sstr: getSbdbLookupString(selected) });
    const orbitalElements = normalizeSbdbOrbitalElements(response);
    await persistOrbitalElements(dbClient, selected, orbitalElements);

    return neos.map((neo) =>
      neo.id === selectedObjectId
        ? {
            ...neo,
            orbitalElements,
            sourceIds: {
              ...neo.sourceIds,
              ...(response.object.spkid === undefined || response.object.spkid === null
                ? {}
                : { sbdb: response.object.spkid })
            }
          }
        : neo
    );
  } catch (error: unknown) {
    log.warn({ error }, "SBDB orbital enrichment failed");

    return neos;
  }
};

export interface SceneRouteOptions {
  readonly cacheClient?: YmirCacheClient;
  readonly dbClient?: YmirDbClient;
  readonly metrics?: MetricsRegistry;
  readonly neowsClient: NeowsClient;
  readonly cadClient?: CadClient;
  readonly sceneCacheTtlSeconds?: number;
  readonly sbdbClient?: SbdbClient;
  readonly sentryClient?: SentryClient;
}

export const registerSceneRoute = (server: FastifyInstance, options: SceneRouteOptions): void => {
  const metrics = options.metrics ?? createMetricsRegistry();
  const sceneCacheTtlSeconds = options.sceneCacheTtlSeconds ?? 60;

  server.get("/api/scene", async (request, reply) => {
    const startedAt = performance.now();
    metrics.increment("scene_requests_total");

    try {
      const query = sceneQuerySchema.parse(request.query);
      const feedParams: NeowsFeedParams = {
        startDate: query.startDate ?? getDefaultStartDate(),
        ...(query.endDate === undefined
          ? {}
          : {
              endDate: query.endDate
            })
      };
      const simulationDate = getSimulationDate(query.time);
      const generatedAt = new Date().toISOString();
      const speedMultiplier = query.speedMultiplier ?? query.timeScale ?? 1;
      const sceneState: SceneState = {
        mode: query.mode ?? "realtime",
        simulationTime: query.time ?? generatedAt,
        selectedObjectId: query.selectedObjectId ?? null,
        speedMultiplier,
        showOrbits: query.showOrbits,
        riskFilter: [],
        maxDistanceAu: null,
        searchQuery: "",
        sortBy: "proximity"
      };
      const sceneOptions: SceneBuilderOptions = {
        generatedAt,
        timeScale: speedMultiplier,
        state: sceneState
      };
      const cacheIdentity = {
        endDate: feedParams.endDate,
        startDate: feedParams.startDate,
        state: {
          ...sceneState,
          simulationTime: query.time ?? feedParams.startDate
        }
      };
      const cacheKey = createSceneCacheKey(cacheIdentity);
      const stateHash = createSceneStateHash(cacheIdentity);

      if (options.cacheClient !== undefined) {
        try {
          await options.cacheClient.connect();
          const cached = await options.cacheClient.getJson<SceneResponse>(cacheKey);

          if (cached.hit && cached.value !== null) {
            metrics.increment("scene_cache_hit_total");
            reply.header("x-ymir-cache", "hit");
            reply.header("x-ymir-latency-ms", Math.round(performance.now() - startedAt).toString());

            return sceneResponseSchema.parse(cached.value);
          }

          metrics.increment("scene_cache_miss_total");
        } catch (error: unknown) {
          request.log.warn({ error }, "Scene cache read failed");
          metrics.increment("scene_cache_error_total");
        }
      }

      if (options.dbClient !== undefined) {
        try {
          const snapshot = await readSceneSnapshot(options.dbClient, stateHash);

          if (snapshot !== null) {
            metrics.increment("scene_snapshot_hit_total");
            reply.header("x-ymir-cache", "miss");
            reply.header("x-ymir-snapshot", "hit");
            reply.header("x-ymir-latency-ms", Math.round(performance.now() - startedAt).toString());

            if (options.cacheClient !== undefined) {
              await options.cacheClient
                .setJson(cacheKey, snapshot, { ttlSeconds: sceneCacheTtlSeconds })
                .catch((error: unknown) => {
                  request.log.warn({ error }, "Scene cache write from snapshot failed");
                });
            }

            return snapshot;
          }

          metrics.increment("scene_snapshot_miss_total");
        } catch (error: unknown) {
          request.log.warn({ error }, "Scene snapshot read failed");
          metrics.increment("scene_snapshot_error_total");
        }
      }

      const cadPromise =
        options.cadClient === undefined
          ? Promise.resolve([])
          : options.cadClient
              .closeApproaches({
                dateMin: feedParams.startDate,
                dateMax: query.endDate ?? toIsoDate(addDays(simulationDate, 7)),
                distMaxAu: 0.2,
                body: "Earth",
                limit: 50
              })
              .then((response) => response.approaches)
              .catch((error: unknown) => {
                request.log.warn({ error }, "CAD enrichment failed");

                return [];
              });
      const sentryPromise =
        options.sentryClient === undefined
          ? Promise.resolve([])
          : options.sentryClient
              .summary()
              .then((response) => response.objects)
              .catch((error: unknown) => {
                request.log.warn({ error }, "Sentry enrichment failed");

                return [];
              });
      const [feed, cadApproaches, sentryObjects] = await Promise.all([
        options.neowsClient.feed(feedParams),
        cadPromise,
        sentryPromise
      ]);
      const mergedNeoObjects = mergeSentryRisk(
        mergeCadCloseApproaches(normalizeNeowsFeed(feed), cadApproaches),
        sentryObjects
      );
      const neoObjects = await enrichSelectedWithSbdb(
        mergedNeoObjects,
        query.selectedObjectId ?? null,
        options.dbClient,
        options.sbdbClient,
        request.log
      );
      const scene = buildSceneResponse(neoObjects, sceneOptions);
      const events = detectSceneEvents(scene.objects);
      const selectedObject =
        scene.state.selectedObjectId === null
          ? null
          : scene.objects.find((object) => object.id === scene.state.selectedObjectId) ?? null;
      const response = sceneResponseSchema.parse({
        ...scene,
        events,
        educationalOverlays: createEducationalOverlays(selectedObject, events)
      });
      metrics.increment("scene_generated_total");
      if (options.dbClient !== undefined) {
        await writeSceneSnapshot(
          options.dbClient,
          stateHash,
          response,
          sceneCacheTtlSeconds
        ).catch((error: unknown) => {
          request.log.warn({ error }, "Scene snapshot write failed");
          metrics.increment("scene_snapshot_error_total");
        });
      }

      if (options.cacheClient !== undefined) {
        await options.cacheClient
          .setJson(cacheKey, response, { ttlSeconds: sceneCacheTtlSeconds })
          .catch((error: unknown) => {
            request.log.warn({ error }, "Scene cache write failed");
            metrics.increment("scene_cache_error_total");
          });
      }

      reply.header("x-ymir-cache", "miss");
      reply.header("x-ymir-snapshot", "miss");
      reply.header("x-ymir-latency-ms", Math.round(performance.now() - startedAt).toString());

      return response;
    } catch (error) {
      const sceneApiError = toSceneApiError(error);
      metrics.increment("scene_error_total");

      request.log.error({ error }, sceneApiError.message);

      return reply.status(sceneApiError.statusCode).send({
        error: sceneApiError.name,
        message: sceneApiError.message
      });
    }
  });
};
