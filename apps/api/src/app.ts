import { createCacheClient } from "@ymir/cache";
import { createDbClient } from "@ymir/db";
import { createCadClient, createNeowsClient, createSbdbClient, createSentryClient } from "@ymir/nasa-clients";
import type { CadClientOptions, NeowsClientOptions, SbdbClientOptions, SentryClientOptions } from "@ymir/nasa-clients";
import { createMetricsRegistry } from "@ymir/observability";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";

import type { ApiConfig } from "./config.js";
import { registerHealthRoutes } from "./health-route.js";
import { registerSceneRoute } from "./scene-route.js";
import { registerSimulateRoute } from "./simulate-route.js";

export const createApiServer = (config: ApiConfig): FastifyInstance => {
  const server = Fastify({
    logger: true
  });
  const metrics = createMetricsRegistry();
  const neowsOptions: NeowsClientOptions = {
    ...(config.nasaApiKey === undefined
      ? {}
      : {
          apiKey: config.nasaApiKey
        }),
    timeoutMs: 1_300,
    retry: {
      retries: 1,
      baseDelayMs: 100,
      maxDelayMs: 250
    }
  };

  const neowsClient = createNeowsClient(neowsOptions);
  const cadOptions: CadClientOptions = {
    timeoutMs: 1_300,
    retry: {
      retries: 1,
      baseDelayMs: 100,
      maxDelayMs: 250
    }
  };
  const cadClient = createCadClient(cadOptions);
  const sentryOptions: SentryClientOptions = {
    timeoutMs: 1_300,
    retry: {
      retries: 1,
      baseDelayMs: 100,
      maxDelayMs: 250
    }
  };
  const sentryClient = createSentryClient(sentryOptions);
  const sbdbOptions: SbdbClientOptions = {
    timeoutMs: 2_000,
    retry: {
      retries: 1,
      baseDelayMs: 100,
      maxDelayMs: 400
    }
  };
  const sbdbClient = createSbdbClient(sbdbOptions);
  const cacheClient =
    config.redisUrl === undefined
      ? undefined
      : createCacheClient({
          namespace: "ymir-api",
          url: config.redisUrl
        });
  const dbClient =
    config.databaseUrl === undefined
      ? undefined
      : createDbClient({
          databaseUrl: config.databaseUrl
        });

  server.addHook("onClose", async () => {
    await Promise.allSettled([cacheClient?.disconnect(), dbClient?.$disconnect()]);
  });

  registerHealthRoutes(server, { cacheClient, dbClient, metrics });
  registerSimulateRoute(server, { metrics, sbdbClient });
  registerSceneRoute(server, {
    cadClient,
    metrics,
    neowsClient,
    sceneCacheTtlSeconds: config.sceneCacheTtlSeconds,
    sbdbClient,
    sentryClient,
    ...(cacheClient === undefined ? {} : { cacheClient }),
    ...(dbClient === undefined ? {} : { dbClient })
  });

  return server;
};
