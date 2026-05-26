import type { YmirCacheClient } from "@ymir/cache";
import type { YmirDbClient } from "@ymir/db";
import { runHealthChecks } from "@ymir/observability";
import type { MetricsRegistry } from "@ymir/observability";
import type { FastifyInstance } from "fastify";

export interface HealthRouteOptions {
  readonly cacheClient: YmirCacheClient | undefined;
  readonly dbClient: YmirDbClient | undefined;
  readonly metrics: MetricsRegistry;
}

export const registerHealthRoutes = (server: FastifyInstance, options: HealthRouteOptions): void => {
  server.get("/health", async (_request, reply) => {
    const report = await runHealthChecks([
      {
        name: "api",
        check: () => Promise.resolve(true)
      },
      {
        name: "database",
        check: async () => {
          if (options.dbClient === undefined) {
            return true;
          }

          await options.dbClient.$queryRaw`SELECT 1`;

          return true;
        }
      },
      {
        name: "cache",
        check: async () => {
          if (options.cacheClient === undefined) {
            return true;
          }

          await options.cacheClient.connect();

          return true;
        }
      }
    ]);

    return reply.status(report.ok ? 200 : 503).send(report);
  });

  server.get("/metrics", (_request, reply) =>
    reply.type("text/plain; version=0.0.4").send(options.metrics.toPrometheus())
  );
};
