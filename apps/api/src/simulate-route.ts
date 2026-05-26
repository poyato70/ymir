import { ephemerisResponseSchema } from "@ymir/domain";
import type { SbdbClient } from "@ymir/nasa-clients";
import type { MetricsRegistry } from "@ymir/observability";
import { generateEphemeris } from "@ymir/ephemeris";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { getSbdbObjectId, getSbdbObjectLabel, normalizeSbdbOrbitalElements } from "./normalize-sbdb.js";

const simulateQuerySchema = z.object({
  object: z.string().min(1).default("Eros"),
  startTime: z.string().datetime().optional(),
  endTime: z.string().datetime().optional(),
  stepHours: z.coerce.number().positive().max(720).default(24)
});

const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);

  return next;
};

export interface SimulateRouteOptions {
  readonly metrics: MetricsRegistry;
  readonly sbdbClient: SbdbClient;
}

export const registerSimulateRoute = (
  server: FastifyInstance,
  options: SimulateRouteOptions
): void => {
  server.get("/api/simulate", async (request, reply) => {
    options.metrics.increment("simulate_requests_total");

    try {
      const query = simulateQuerySchema.parse(request.query);
      const startTime = query.startTime ?? new Date().toISOString();
      const endTime = query.endTime ?? addDays(new Date(startTime), 30).toISOString();
      const sbdb = await options.sbdbClient.lookup({ sstr: query.object });
      const elements = normalizeSbdbOrbitalElements(sbdb);
      const response = generateEphemeris({
        objectId: getSbdbObjectId(sbdb),
        label: getSbdbObjectLabel(sbdb),
        elements,
        startTime,
        endTime,
        stepHours: query.stepHours
      });

      return ephemerisResponseSchema.parse(response);
    } catch (error) {
      options.metrics.increment("simulate_error_total");
      request.log.error({ error }, "Simulation generation failed");

      return reply.status(502).send({
        error: "SimulationApiError",
        message: error instanceof Error ? error.message : "Simulation generation failed"
      });
    }
  });
};
