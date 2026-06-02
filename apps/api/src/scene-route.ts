import { detectSceneEvents } from "@ymir/alerts";
import type { YmirCacheClient } from "@ymir/cache";
import type { YmirDbClient } from "@ymir/db";
import { sceneResponseSchema } from "@ymir/domain";
import type {
  NeoObject,
  OrbitalElements,
  SceneApiFeedStatus,
  SceneApiSource,
  SceneApiStatus,
  SceneResponse,
  SceneState
} from "@ymir/domain";
import { createEducationalOverlays } from "@ymir/educational";
import { NasaHttpError, NasaTimeoutError, NasaValidationError } from "@ymir/nasa-clients";
import type {
  CadClient,
  NeowsClient,
  NeowsFeedParams,
  NeowsFeedResponse,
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

const MAX_SCENE_OBJECTS = 10;
const MAX_TRAJECTORY_POINTS = 100;
const MEMORY_CACHE_STALE_SECONDS = 10 * 60;
const MEMORY_NEOWS_FEED_STALE_SECONDS = 30 * 60;
const FEED_TIMEOUT_MS = 2_500;
const ENRICHMENT_TIMEOUT_MS = 250;
const CACHE_TIMEOUT_MS = 80;
const SNAPSHOT_TIMEOUT_MS = 120;
const SBDB_TIMEOUT_MS = 250;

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

class TimeoutGuardError extends Error {
  public constructor(
    public readonly operation: string,
    public readonly timeoutMs: number
  ) {
    super(`${operation} exceeded ${timeoutMs}ms`);
    this.name = "TimeoutGuardError";
  }
}

interface SceneTiming {
  cadDurationMs: number | null;
  cacheDurationMs: number | null;
  fetchDurationMs: number | null;
  propagationDurationMs: number | null;
  responseDurationMs: number | null;
  sceneBuildDurationMs: number | null;
  sentryDurationMs: number | null;
  snapshotDurationMs: number | null;
}

interface MemorySceneCacheEntry {
  readonly expiresAtMs: number;
  readonly response: SceneResponse;
  readonly staleUntilMs: number;
}

interface MemoryNeowsFeedCacheEntry {
  readonly expiresAtMs: number;
  readonly feed: NeowsFeedResponse;
  readonly objectCount: number;
  readonly staleUntilMs: number;
}

const memorySceneCache = new Map<string, MemorySceneCacheEntry>();
const memoryNeowsFeedCache = new Map<string, MemoryNeowsFeedCacheEntry>();

const createEmptyTiming = (): SceneTiming => ({
  cadDurationMs: null,
  cacheDurationMs: null,
  fetchDurationMs: null,
  propagationDurationMs: null,
  responseDurationMs: null,
  sceneBuildDurationMs: null,
  sentryDurationMs: null,
  snapshotDurationMs: null
});

const roundDuration = (startMs: number): number => Math.round(performance.now() - startMs);

const withTimeout = async <T>(
  promise: Promise<T>,
  timeoutMs: number,
  operation: string
): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(new TimeoutGuardError(operation, timeoutMs));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
};

const refreshSceneState = (
  response: SceneResponse,
  sceneState: SceneState,
  generatedAt: string,
  apiStatus: SceneApiStatus = response.apiStatus
): SceneResponse =>
  sceneResponseSchema.parse({
    ...response,
    apiStatus,
    generatedAt,
    state: sceneState,
    timeScale: sceneState.speedMultiplier
  });

const createApiStatus = (
  source: SceneApiSource,
  feedStatus: SceneApiFeedStatus
): SceneApiStatus => ({
  source,
  feedStatus
});

const withApiSource = (response: SceneResponse, source: SceneApiSource): SceneApiStatus =>
  createApiStatus(source, response.apiStatus.feedStatus);

const readMemoryCache = (
  cacheKey: string,
  sceneState: SceneState,
  generatedAt: string,
  allowStale: boolean
): SceneResponse | null => {
  const entry = memorySceneCache.get(cacheKey);

  if (entry === undefined) {
    return null;
  }

  const nowMs = Date.now();
  const isFresh = entry.expiresAtMs > nowMs;
  const isStaleAllowed = allowStale && entry.staleUntilMs > nowMs;

  if (!isFresh && !isStaleAllowed) {
    memorySceneCache.delete(cacheKey);

    return null;
  }

  return refreshSceneState(
    entry.response,
    sceneState,
    generatedAt,
    withApiSource(entry.response, "cache")
  );
};

const writeMemoryCache = (cacheKey: string, response: SceneResponse, ttlSeconds: number): void => {
  const nowMs = Date.now();
  const ttlMs = ttlSeconds * 1_000;

  memorySceneCache.set(cacheKey, {
    expiresAtMs: nowMs + ttlMs,
    response,
    staleUntilMs: nowMs + ttlMs + MEMORY_CACHE_STALE_SECONDS * 1_000
  });
};

const createNeowsFeedCacheKey = (feedParams: NeowsFeedParams): string =>
  JSON.stringify({
    endDate: feedParams.endDate ?? null,
    startDate: feedParams.startDate
  });

const readMemoryNeowsFeedCache = (
  cacheKey: string,
  allowStale: boolean
): MemoryNeowsFeedCacheEntry | null => {
  const entry = memoryNeowsFeedCache.get(cacheKey);

  if (entry === undefined) {
    return null;
  }

  const nowMs = Date.now();
  const isFresh = entry.expiresAtMs > nowMs;
  const isStaleAllowed = allowStale && entry.staleUntilMs > nowMs;

  if (!isFresh && !isStaleAllowed) {
    memoryNeowsFeedCache.delete(cacheKey);

    return null;
  }

  return entry;
};

const writeMemoryNeowsFeedCache = (
  cacheKey: string,
  feed: NeowsFeedResponse,
  ttlSeconds: number
): MemoryNeowsFeedCacheEntry | null => {
  const objectCount = countNeowsFeedObjects(feed);

  if (objectCount === 0) {
    return null;
  }

  const nowMs = Date.now();
  const ttlMs = ttlSeconds * 1_000;
  const entry: MemoryNeowsFeedCacheEntry = {
    expiresAtMs: nowMs + ttlMs,
    feed,
    objectCount,
    staleUntilMs: nowMs + ttlMs + MEMORY_NEOWS_FEED_STALE_SECONDS * 1_000
  };

  memoryNeowsFeedCache.set(cacheKey, entry);

  return entry;
};

const addTimingHeaders = (
  reply: { readonly header: (name: string, value: string) => unknown },
  timing: SceneTiming,
  startedAt: number
): void => {
  timing.responseDurationMs = roundDuration(startedAt);
  reply.header("x-ymir-latency-ms", timing.responseDurationMs.toString());
  reply.header("x-ymir-fetch-ms", (timing.fetchDurationMs ?? 0).toString());
  reply.header("x-ymir-propagation-ms", (timing.propagationDurationMs ?? 0).toString());
  reply.header("x-ymir-scene-build-ms", (timing.sceneBuildDurationMs ?? 0).toString());
  reply.header("x-ymir-response-ms", timing.responseDurationMs.toString());
};

const addApiStatusHeaders = (
  reply: { readonly header: (name: string, value: string) => unknown },
  apiStatus: SceneApiStatus
): void => {
  reply.header("x-ymir-source", apiStatus.source);
  reply.header("x-ymir-feed-status", apiStatus.feedStatus);
};

const logTiming = (
  log: { readonly info: (payload: unknown, message: string) => void },
  timing: SceneTiming,
  cacheStatus: string,
  objectCount: number
): void => {
  log.info(
    {
      cacheStatus,
      objectCount,
      timing
    },
    "Scene API timing"
  );
};

type StructuredLogLevel = "info" | "warn";

interface StructuredLogger {
  readonly info: (payload: unknown, message: string) => void;
  readonly warn: (payload: unknown, message: string) => void;
}

const logPipeline = (
  log: StructuredLogger,
  level: StructuredLogLevel,
  tag: "[NASA]" | "[SCENE_BUILDER]" | "[FILTERS]" | "[SCENE_API]",
  event: string,
  payload: Readonly<Record<string, unknown>>
): void => {
  log[level](
    {
      event,
      tag,
      ...payload
    },
    `${tag} ${event}`
  );
};

const countNeowsFeedObjects = (feed: NeowsFeedResponse | null): number =>
  feed === null ? 0 : Object.values(feed.near_earth_objects).flat().length;

const countMissingCloseApproaches = (neos: readonly NeoObject[]): number =>
  neos.filter((neo) => neo.closeApproach === null).length;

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
    const timing = createEmptyTiming();
    metrics.increment("scene_requests_total");

    try {
      const query = sceneQuerySchema.parse(request.query);
      const startDate = query.startDate ?? getDefaultStartDate();
      const feedParams: NeowsFeedParams = {
        startDate,
        endDate: query.endDate ?? startDate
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
        includeTrajectories: false,
        maxObjects: MAX_SCENE_OBJECTS,
        timeScale: speedMultiplier,
        trajectoryPoints: MAX_TRAJECTORY_POINTS,
        state: sceneState
      };
      logPipeline(request.log, "info", "[SCENE_API]", "request_received", {
        feedParams,
        sceneState,
        limits: {
          feedTimeoutMs: FEED_TIMEOUT_MS,
          maxSceneObjects: MAX_SCENE_OBJECTS,
          maxTrajectoryPoints: MAX_TRAJECTORY_POINTS
        },
        timeoutConfigured: {
          neowsFeedTimeoutMs: FEED_TIMEOUT_MS
        }
      });
      const cacheIdentity = {
        endDate: feedParams.endDate,
        startDate: feedParams.startDate,
        state: {
          ...sceneState,
          simulationTime: feedParams.startDate
        }
      };
      const cacheKey = createSceneCacheKey(cacheIdentity);
      const neowsFeedCacheKey = createNeowsFeedCacheKey(feedParams);
      const stateHash = createSceneStateHash(cacheIdentity);
      const memoryCached = readMemoryCache(cacheKey, sceneState, generatedAt, false);

      if (memoryCached !== null) {
        metrics.increment("scene_memory_cache_hit_total");
        addApiStatusHeaders(reply, memoryCached.apiStatus);
        reply.header("x-ymir-cache", "memory-hit");
        reply.header("x-ymir-snapshot", "skip");
        addTimingHeaders(reply, timing, startedAt);
        logTiming(request.log, timing, "memory-hit", memoryCached.objects.length);
        logPipeline(request.log, "info", "[SCENE_API]", "response_from_memory_cache", {
          apiStatus: memoryCached.apiStatus,
          objectsReturned: memoryCached.objects.length
        });

        return memoryCached;
      }

      if (options.cacheClient !== undefined) {
        try {
          const cacheStartedAt = performance.now();
          await withTimeout(options.cacheClient.connect(), CACHE_TIMEOUT_MS, "cache connect");
          const cached = await withTimeout(
            options.cacheClient.getJson<SceneResponse>(cacheKey),
            CACHE_TIMEOUT_MS,
            "cache read"
          );
          timing.cacheDurationMs = roundDuration(cacheStartedAt);

          if (cached.hit && cached.value !== null) {
            metrics.increment("scene_cache_hit_total");
            const response = refreshSceneState(
              cached.value,
              sceneState,
              generatedAt,
              withApiSource(cached.value, "cache")
            );
            writeMemoryCache(cacheKey, response, sceneCacheTtlSeconds);
            addApiStatusHeaders(reply, response.apiStatus);
            reply.header("x-ymir-cache", "hit");
            reply.header("x-ymir-snapshot", "skip");
            addTimingHeaders(reply, timing, startedAt);
            logTiming(request.log, timing, "redis-hit", response.objects.length);
            logPipeline(request.log, "info", "[SCENE_API]", "response_from_redis_cache", {
              apiStatus: response.apiStatus,
              objectsReturned: response.objects.length
            });

            return response;
          }

          metrics.increment("scene_cache_miss_total");
        } catch (error: unknown) {
          request.log.warn({ error }, "Scene cache read failed");
          metrics.increment("scene_cache_error_total");
        }
      }

      if (options.dbClient !== undefined) {
        try {
          const snapshotStartedAt = performance.now();
          const snapshot = await withTimeout(
            readSceneSnapshot(options.dbClient, stateHash),
            SNAPSHOT_TIMEOUT_MS,
            "scene snapshot read"
          );
          timing.snapshotDurationMs = roundDuration(snapshotStartedAt);

          if (snapshot !== null) {
            metrics.increment("scene_snapshot_hit_total");
            const response = refreshSceneState(
              snapshot,
              sceneState,
              generatedAt,
              withApiSource(snapshot, "snapshot")
            );
            writeMemoryCache(cacheKey, response, sceneCacheTtlSeconds);
            addApiStatusHeaders(reply, response.apiStatus);
            reply.header("x-ymir-cache", "miss");
            reply.header("x-ymir-snapshot", "hit");
            addTimingHeaders(reply, timing, startedAt);
            logTiming(request.log, timing, "snapshot-hit", response.objects.length);
            logPipeline(request.log, "info", "[SCENE_API]", "response_from_snapshot", {
              apiStatus: response.apiStatus,
              objectsReturned: response.objects.length
            });

            if (options.cacheClient !== undefined) {
              await options.cacheClient
                .setJson(cacheKey, response, { ttlSeconds: sceneCacheTtlSeconds })
                .catch((error: unknown) => {
                  request.log.warn({ error }, "Scene cache write from snapshot failed");
                });
            }

            return response;
          }

          metrics.increment("scene_snapshot_miss_total");
        } catch (error: unknown) {
          request.log.warn({ error }, "Scene snapshot read failed");
          metrics.increment("scene_snapshot_error_total");
        }
      }

      const cadStartedAt = performance.now();
      const cadPromise =
        options.cadClient === undefined
          ? Promise.resolve([])
          : withTimeout(
              options.cadClient.closeApproaches({
                dateMin: feedParams.startDate,
                dateMax: query.endDate ?? toIsoDate(addDays(simulationDate, 7)),
                distMaxAu: 0.2,
                body: "Earth",
                limit: 25
              }),
              ENRICHMENT_TIMEOUT_MS,
              "CAD enrichment"
            )
              .then((response) => {
                timing.cadDurationMs = roundDuration(cadStartedAt);

                return response.approaches;
              })
              .catch((error: unknown) => {
                request.log.warn({ error }, "CAD enrichment failed");
                timing.cadDurationMs = roundDuration(cadStartedAt);

                return [];
              });
      const sentryStartedAt = performance.now();
      const sentryPromise =
        options.sentryClient === undefined
          ? Promise.resolve([])
          : withTimeout(options.sentryClient.summary(), ENRICHMENT_TIMEOUT_MS, "Sentry enrichment")
              .then((response) => {
                timing.sentryDurationMs = roundDuration(sentryStartedAt);

                return response.objects;
              })
              .catch((error: unknown) => {
                request.log.warn({ error }, "Sentry enrichment failed");
                timing.sentryDurationMs = roundDuration(sentryStartedAt);

                return [];
              });
      const fetchStartedAt = performance.now();
      let apiSource: SceneApiSource = "live";
      let feedStatus: SceneApiFeedStatus = "ok";
      let timeoutTriggered = false;
      let feed = await withTimeout(
        options.neowsClient.feed(feedParams),
        FEED_TIMEOUT_MS,
        "NeoWs feed"
      ).catch((error: unknown) => {
        timeoutTriggered = error instanceof TimeoutGuardError || error instanceof NasaTimeoutError;
        feedStatus = timeoutTriggered ? "timeout" : "error";
        request.log.warn({ error }, "NeoWs feed failed");
        logPipeline(request.log, "warn", "[NASA]", "neows_feed_failed", {
          discardedObjects: "unknown",
          feedStatus,
          feedParams,
          reason:
            error instanceof TimeoutGuardError
              ? `timeout guard exceeded ${error.timeoutMs}ms`
              : error instanceof NasaTimeoutError
                ? `NASA request timed out after ${error.timeoutMs}ms`
                : error instanceof Error
                  ? error.message
                  : "unknown error",
          timeoutConfiguredMs: FEED_TIMEOUT_MS,
          timeoutTriggered
        });

        return null;
      });
      timing.fetchDurationMs = roundDuration(fetchStartedAt);
      const liveRawObjectCount = countNeowsFeedObjects(feed);
      if (feed !== null) {
        feedStatus = liveRawObjectCount === 0 ? "empty" : "ok";
        const cachedFeed = writeMemoryNeowsFeedCache(neowsFeedCacheKey, feed, sceneCacheTtlSeconds);
        logPipeline(request.log, "info", "[NASA]", "neows_feed_cache_write", {
          cached: cachedFeed !== null,
          feedParams,
          objectCount: liveRawObjectCount,
          reason:
            cachedFeed === null ? "empty feeds are not cached as stale data" : "live feed cached"
        });
      } else {
        const staleFeed = readMemoryNeowsFeedCache(neowsFeedCacheKey, true);

        if (staleFeed !== null) {
          apiSource = "cache";
          feed = staleFeed.feed;
          logPipeline(request.log, "warn", "[NASA]", "neows_feed_stale_hit", {
            feedParams,
            liveFeedStatus: feedStatus,
            objectCount: staleFeed.objectCount,
            staleUntilMs: staleFeed.staleUntilMs
          });
        } else {
          logPipeline(request.log, "warn", "[NASA]", "neows_feed_stale_miss", {
            feedParams,
            liveFeedStatus: feedStatus,
            reason: "no stale NeoWs feed available"
          });
        }
      }
      const rawObjectCount = countNeowsFeedObjects(feed);
      logPipeline(request.log, "info", "[NASA]", "neows_feed_result", {
        actualResponseDurationMs: timing.fetchDurationMs,
        elementCount: feed?.element_count ?? null,
        apiSource,
        feedStatus,
        liveRawObjectCount,
        rawObjectCount,
        returnedFeed: feed !== null,
        timeoutConfiguredMs: FEED_TIMEOUT_MS,
        timeoutTriggered
      });
      const [cadApproaches, sentryObjects] = await Promise.all([cadPromise, sentryPromise]);
      const normalizedNeoObjects = feed === null ? [] : normalizeNeowsFeed(feed);
      logPipeline(request.log, "info", "[NASA]", "neows_normalized", {
        feedStatus,
        missingCloseApproaches: countMissingCloseApproaches(normalizedNeoObjects),
        normalizedObjectCount: normalizedNeoObjects.length,
        rawObjectCount
      });
      const mergedNeoObjects = mergeSentryRisk(
        mergeCadCloseApproaches(normalizedNeoObjects, cadApproaches),
        sentryObjects
      ).slice(0, MAX_SCENE_OBJECTS);
      logPipeline(request.log, "info", "[FILTERS]", "scene_api_limits_applied", {
        cadApproachCount: cadApproaches.length,
        discardedByMaxObjects: Math.max(0, normalizedNeoObjects.length - mergedNeoObjects.length),
        inputObjectCount: normalizedNeoObjects.length,
        maxSceneObjects: MAX_SCENE_OBJECTS,
        outputObjectCount: mergedNeoObjects.length,
        sentryObjectCount: sentryObjects.length
      });
      const propagationStartedAt = performance.now();
      const neoObjects = await withTimeout(
        enrichSelectedWithSbdb(
          mergedNeoObjects,
          query.selectedObjectId ?? null,
          options.dbClient,
          options.sbdbClient,
          request.log
        ),
        SBDB_TIMEOUT_MS,
        "SBDB selected enrichment"
      ).catch((error: unknown) => {
        request.log.warn({ error }, "SBDB selected enrichment skipped");

        return mergedNeoObjects;
      });
      timing.propagationDurationMs = roundDuration(propagationStartedAt);
      logPipeline(request.log, "info", "[SCENE_API]", "enrichment_result", {
        durationMs: timing.propagationDurationMs,
        inputObjectCount: mergedNeoObjects.length,
        outputObjectCount: neoObjects.length
      });
      const sceneBuildStartedAt = performance.now();
      const apiStatus = createApiStatus(apiSource, feedStatus);
      logPipeline(request.log, "info", "[SCENE_BUILDER]", "build_started", {
        apiStatus,
        includeTrajectories: sceneOptions.includeTrajectories,
        inputNeoCount: neoObjects.length,
        maxObjects: sceneOptions.maxObjects,
        trajectoryPoints: sceneOptions.trajectoryPoints
      });
      const scene = buildSceneResponse(neoObjects, {
        ...sceneOptions,
        apiStatus
      });
      logPipeline(request.log, "info", "[SCENE_BUILDER]", "build_completed", {
        apiStatus: scene.apiStatus,
        discardedByBuilder: Math.max(0, neoObjects.length - scene.objects.length),
        inputNeoCount: neoObjects.length,
        sceneObjectCount: scene.objects.length
      });
      const events = detectSceneEvents(scene.objects);
      const selectedObject =
        scene.state.selectedObjectId === null
          ? null
          : (scene.objects.find((object) => object.id === scene.state.selectedObjectId) ?? null);
      const response = sceneResponseSchema.parse({
        ...scene,
        events,
        educationalOverlays: createEducationalOverlays(selectedObject, events)
      });
      timing.sceneBuildDurationMs = roundDuration(sceneBuildStartedAt);
      metrics.increment("scene_generated_total");
      if (response.objects.length > 0 && response.apiStatus.source === "live") {
        writeMemoryCache(cacheKey, response, sceneCacheTtlSeconds);
      }
      if (options.dbClient !== undefined && response.apiStatus.source === "live") {
        await writeSceneSnapshot(options.dbClient, stateHash, response, sceneCacheTtlSeconds).catch(
          (error: unknown) => {
            request.log.warn({ error }, "Scene snapshot write failed");
            metrics.increment("scene_snapshot_error_total");
          }
        );
      }

      if (options.cacheClient !== undefined && response.apiStatus.source === "live") {
        await options.cacheClient
          .setJson(cacheKey, response, { ttlSeconds: sceneCacheTtlSeconds })
          .catch((error: unknown) => {
            request.log.warn({ error }, "Scene cache write failed");
            metrics.increment("scene_cache_error_total");
          });
      }

      reply.header("x-ymir-cache", "miss");
      reply.header("x-ymir-snapshot", "miss");
      addApiStatusHeaders(reply, response.apiStatus);
      addTimingHeaders(reply, timing, startedAt);
      logTiming(request.log, timing, "miss", response.objects.length);
      logPipeline(request.log, "info", "[SCENE_API]", "response_serialized", {
        apiStatus: response.apiStatus,
        eventsReturned: response.events.length,
        objectsReturned: response.objects.length,
        overlaysReturned: response.educationalOverlays.length
      });

      return response;
    } catch (error) {
      const query = sceneQuerySchema.safeParse(request.query);
      const generatedAt = new Date().toISOString();
      const speedMultiplier = query.success
        ? (query.data.speedMultiplier ?? query.data.timeScale ?? 1)
        : 1;
      const sceneState: SceneState = {
        mode: query.success ? (query.data.mode ?? "realtime") : "realtime",
        simulationTime: query.success ? (query.data.time ?? generatedAt) : generatedAt,
        selectedObjectId: query.success ? (query.data.selectedObjectId ?? null) : null,
        speedMultiplier,
        showOrbits: query.success ? query.data.showOrbits : true,
        riskFilter: [],
        maxDistanceAu: null,
        searchQuery: "",
        sortBy: "proximity"
      };
      const fallbackCacheKey = query.success
        ? createSceneCacheKey({
            endDate: query.data.endDate,
            startDate: query.data.startDate ?? getDefaultStartDate(),
            state: {
              ...sceneState,
              simulationTime: query.data.startDate ?? getDefaultStartDate()
            }
          })
        : null;
      const staleResponse =
        fallbackCacheKey === null
          ? null
          : readMemoryCache(fallbackCacheKey, sceneState, generatedAt, true);

      if (staleResponse !== null) {
        metrics.increment("scene_memory_cache_stale_total");
        addApiStatusHeaders(reply, staleResponse.apiStatus);
        reply.header("x-ymir-cache", "memory-stale");
        reply.header("x-ymir-snapshot", "skip");
        addTimingHeaders(reply, timing, startedAt);
        logTiming(request.log, timing, "memory-stale", staleResponse.objects.length);
        logPipeline(request.log, "warn", "[SCENE_API]", "response_from_stale_memory_cache", {
          apiStatus: staleResponse.apiStatus,
          objectsReturned: staleResponse.objects.length
        });

        return staleResponse;
      }

      const sceneApiError = toSceneApiError(error);
      metrics.increment("scene_error_total");

      request.log.error({ error }, sceneApiError.message);

      if (sceneApiError.statusCode === 502 || sceneApiError.statusCode === 504) {
        const fallbackFeedStatus: SceneApiFeedStatus =
          sceneApiError.statusCode === 504 ? "timeout" : "error";
        const response = sceneResponseSchema.parse(
          buildSceneResponse([], {
            apiStatus: createApiStatus("live", fallbackFeedStatus),
            generatedAt,
            includeTrajectories: false,
            maxObjects: MAX_SCENE_OBJECTS,
            state: sceneState,
            timeScale: speedMultiplier,
            trajectoryPoints: MAX_TRAJECTORY_POINTS
          })
        );
        metrics.increment("scene_empty_fallback_total");
        addApiStatusHeaders(reply, response.apiStatus);
        reply.header("x-ymir-cache", "empty-fallback");
        reply.header("x-ymir-snapshot", "skip");
        addTimingHeaders(reply, timing, startedAt);
        logTiming(request.log, timing, "empty-fallback", response.objects.length);
        logPipeline(request.log, "warn", "[SCENE_API]", "empty_fallback_response", {
          apiStatus: response.apiStatus,
          objectsReturned: response.objects.length,
          reason: sceneApiError.message,
          statusCode: sceneApiError.statusCode
        });

        return response;
      }

      return reply.status(sceneApiError.statusCode).send({
        error: sceneApiError.name,
        message: sceneApiError.message
      });
    }
  });
};
