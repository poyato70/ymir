import { ephemerisResponseSchema } from "@ymir/domain";
import type { SbdbClient, SbdbResponse } from "@ymir/nasa-clients";
import { createMetricsRegistry } from "@ymir/observability";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";

import { registerSimulateRoute } from "../src/simulate-route.js";

const sbdbResponse: SbdbResponse = {
  object: {
    des: "433",
    fullname: "433 Eros",
    shortname: "433 Eros",
    spkid: "2000433"
  },
  orbit: {
    epoch: "2451545.0",
    elements: [
      { name: "a", value: "1.458" },
      { name: "e", value: "0.223" },
      { name: "i", value: "10.83" },
      { name: "om", value: "304.3" },
      { name: "w", value: "178.9" },
      { name: "ma", value: "246.9" },
      { name: "per", value: "643.2" },
      { name: "n", value: "0.5597" }
    ]
  }
};

const createServer = (client: SbdbClient) => {
  const server = Fastify({
    logger: false
  });

  registerSimulateRoute(server, {
    metrics: createMetricsRegistry(),
    sbdbClient: client
  });

  return server;
};

describe("GET /api/simulate", () => {
  it("returns validated ephemeris points", async () => {
    const server = createServer({
      lookup: () => Promise.resolve(sbdbResponse)
    });
    const response = await server.inject({
      method: "GET",
      url: "/api/simulate?object=Eros&startTime=2026-05-26T00:00:00.000Z&endTime=2026-05-28T00:00:00.000Z&stepHours=24"
    });
    const payload = ephemerisResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objectId).toBe("2000433");
    expect(payload.points).toHaveLength(3);
    expect(payload.points[0]?.position.unit).toBe("au");
  });

  it("maps simulation failures to a 502 response", async () => {
    const server = createServer({
      lookup: () => Promise.reject(new Error("SBDB unavailable"))
    });
    const response = await server.inject({
      method: "GET",
      url: "/api/simulate?object=Eros"
    });

    expect(response.statusCode).toBe(502);
    expect(response.json()).toEqual({
      error: "SimulationApiError",
      message: "SBDB unavailable"
    });
  });
});
