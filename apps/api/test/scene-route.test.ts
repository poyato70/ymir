import Fastify from "fastify";
import { describe, expect, it } from "vitest";

import { sceneResponseSchema } from "@ymir/domain";
import { NasaHttpError, NasaTimeoutError } from "@ymir/nasa-clients";
import type {
  CadClient,
  CadCloseApproachResponse,
  NeowsClient,
  NeowsFeedParams,
  NeowsFeedResponse,
  NeowsLookupResponse,
  SentryClient,
  SentryObjectResponse,
  SentrySummaryResponse
} from "@ymir/nasa-clients";

import { registerSceneRoute } from "../src/scene-route.js";

const neowsObject = {
  id: "3542519",
  neo_reference_id: "3542519",
  name: "(2010 PK9)",
  is_potentially_hazardous_asteroid: false,
  is_sentry_object: false,
  estimated_diameter: {
    kilometers: {
      estimated_diameter_min: 0.1,
      estimated_diameter_max: 0.2
    }
  },
  close_approach_data: [
    {
      close_approach_date: "2026-05-26",
      relative_velocity: {
        kilometers_per_second: "12.5"
      },
      miss_distance: {
        astronomical: "0.12"
      }
    }
  ]
};

const createFeed = (): NeowsFeedResponse => ({
  element_count: 1,
  near_earth_objects: {
    "2026-05-26": [neowsObject]
  }
});

const createClient = (
  feed: (params: NeowsFeedParams) => Promise<NeowsFeedResponse>,
  lookup: () => Promise<NeowsLookupResponse> = () => Promise.resolve(neowsObject)
): NeowsClient => ({
  feed,
  lookup
});

const createCadClient = (closeApproaches: () => Promise<CadCloseApproachResponse>): CadClient => ({
  closeApproaches
});

const createSentryClient = (summary: () => Promise<SentrySummaryResponse>): SentryClient => ({
  summary,
  object: () =>
    Promise.resolve({
      sourceVersion: "2.0",
      error: null,
      removedAt: null,
      summary: null,
      virtualImpactors: []
    } satisfies SentryObjectResponse)
});

const createTestServer = (
  client: NeowsClient,
  cadClient?: CadClient,
  sentryClient?: SentryClient
) => {
  const server = Fastify({
    logger: false
  });

  registerSceneRoute(server, {
    neowsClient: client,
    ...(cadClient === undefined ? {} : { cadClient }),
    ...(sentryClient === undefined ? {} : { sentryClient })
  });

  return server;
};

describe("GET /api/scene", () => {
  it("returns a validated scene response built from NeoWs feed data", async () => {
    const server = createTestServer(createClient(() => Promise.resolve(createFeed())));
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2026-05-26&endDate=2026-05-26&timeScale=100"
    });
    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.timeScale).toBe(100);
    expect(payload.apiStatus).toEqual({
      source: "live",
      feedStatus: "ok"
    });
    expect(payload.state.speedMultiplier).toBe(100);
    expect(payload.state.mode).toBe("realtime");
    expect(payload.objects).toHaveLength(1);
    expect(payload.objects[0]?.neo.sourceIds.neows).toBe("3542519");
    expect(payload.objects[0]?.position.unit).toBe("au");
    expect(payload.objects[0]?.trajectory).toBeNull();
    expect(response.headers["x-ymir-latency-ms"]).toBeDefined();
    expect(response.headers["x-ymir-fetch-ms"]).toBeDefined();
    expect(response.headers["x-ymir-scene-build-ms"]).toBeDefined();
    expect(response.headers["x-ymir-source"]).toBe("live");
    expect(response.headers["x-ymir-feed-status"]).toBe("ok");
  });

  it("uses a one-day NeoWs feed window by default", async () => {
    let capturedParams: NeowsFeedParams | null = null;
    const server = createTestServer(
      createClient((params) => {
        capturedParams = params;

        return Promise.resolve(createFeed());
      })
    );
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-05&endDate=2030-01-05"
    });
    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objects).toHaveLength(1);
    expect(capturedParams).not.toBeNull();
    expect(capturedParams?.endDate).toBe(capturedParams?.startDate);
  });

  it("supports simulation query params and enriches matching NEOs with CAD approaches", async () => {
    const server = createTestServer(
      createClient(() => Promise.resolve(createFeed())),
      createCadClient(() =>
        Promise.resolve({
          count: 1,
          total: null,
          fields: [],
          sourceVersion: "1.5",
          approaches: [
            {
              designation: "2010 PK9",
              orbitId: "1",
              julianDate: null,
              closeApproachDate: "2026-May-27 00:00",
              distanceAu: 0.03,
              distanceMinAu: 0.029,
              distanceMaxAu: 0.031,
              relativeVelocityKmPerSecond: 9.5,
              infinityVelocityKmPerSecond: null,
              absoluteMagnitude: null,
              fullName: "(2010 PK9)"
            }
          ]
        })
      )
    );
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?mode=simulation&time=2026-05-27T00:00:00.000Z&speedMultiplier=10000&showOrbits=false"
    });
    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.state.mode).toBe("simulation");
    expect(payload.state.showOrbits).toBe(false);
    expect(payload.state.speedMultiplier).toBe(10_000);
    expect(payload.objects[0]?.neo.sourceIds.cad).toBe("2010 PK9");
    expect(payload.objects[0]?.neo.distanceAu).toBe(0.03);
    expect(payload.objects[0]?.neo.velocityKmPerSecond).toBe(9.5);
  });

  it("enriches matching NEOs with Sentry risk when available", async () => {
    const server = createTestServer(
      createClient(() => Promise.resolve(createFeed())),
      undefined,
      createSentryClient(() =>
        Promise.resolve({
          count: 1,
          sourceVersion: "2.0",
          objects: [
            {
              designation: "2010 PK9",
              fullName: "(2010 PK9)",
              sentryId: "bK10P09K",
              impactProbability: 0.0002,
              palermoScaleCumulative: -3.5,
              palermoScaleMax: -3.8,
              torinoScaleMax: 0,
              potentialImpactCount: 2,
              impactRange: "2050-2070",
              diameterKm: 0.1,
              infinityVelocityKmPerSecond: 12,
              lastObserved: "2026-05-26"
            }
          ]
        })
      )
    );
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2026-05-26"
    });
    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objects[0]?.neo.sourceIds.sentry).toBe("bK10P09K");
    expect(payload.objects[0]?.neo.risk.source).toBe("sentry");
    expect(payload.objects[0]?.neo.risk.impactProbability).toBe(0.0002);
    expect(payload.objects[0]?.riskLevel).toBe("high");
  });

  it("returns an empty fallback scene for NASA HTTP failures", async () => {
    const server = createTestServer(
      createClient(() =>
        Promise.reject(
          new NasaHttpError({
            status: 429,
            body: "rate limited",
            retryable: true
          })
        )
      )
    );
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-03&endDate=2030-01-03"
    });

    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objects).toHaveLength(0);
    expect(payload.apiStatus).toEqual({
      source: "live",
      feedStatus: "error"
    });
    expect(response.headers["x-ymir-cache"]).toBe("miss");
    expect(response.headers["x-ymir-feed-status"]).toBe("error");
  });

  it("returns an empty fallback scene for NASA timeouts", async () => {
    const server = createTestServer(
      createClient(() => Promise.reject(new NasaTimeoutError(1_300)))
    );
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-04&endDate=2030-01-04"
    });

    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objects).toHaveLength(0);
    expect(payload.apiStatus).toEqual({
      source: "live",
      feedStatus: "timeout"
    });
    expect(response.headers["x-ymir-cache"]).toBe("miss");
    expect(response.headers["x-ymir-feed-status"]).toBe("timeout");
  });

  it("uses stale NeoWs feed cache when the next live request times out", async () => {
    let feedCalls = 0;
    const server = createTestServer(
      createClient(() => {
        feedCalls += 1;

        return feedCalls === 1
          ? Promise.resolve(createFeed())
          : Promise.reject(new NasaTimeoutError(2_500));
      })
    );
    const firstResponse = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-01&endDate=2030-01-01&speedMultiplier=1"
    });
    const secondResponse = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-01&endDate=2030-01-01&speedMultiplier=10"
    });

    const firstPayload = sceneResponseSchema.parse(firstResponse.json());
    const secondPayload = sceneResponseSchema.parse(secondResponse.json());

    expect(firstResponse.statusCode).toBe(200);
    expect(firstPayload.objects).toHaveLength(1);
    expect(firstPayload.apiStatus).toEqual({
      source: "live",
      feedStatus: "ok"
    });
    expect(secondResponse.statusCode).toBe(200);
    expect(secondPayload.objects).toHaveLength(1);
    expect(secondPayload.apiStatus).toEqual({
      source: "cache",
      feedStatus: "timeout"
    });
    expect(secondResponse.headers["x-ymir-source"]).toBe("cache");
    expect(secondResponse.headers["x-ymir-feed-status"]).toBe("timeout");
  });

  it("does not use stale NeoWs feed cache when NASA returns a valid empty feed", async () => {
    let feedCalls = 0;
    const server = createTestServer(
      createClient(() => {
        feedCalls += 1;

        return feedCalls === 1
          ? Promise.resolve(createFeed())
          : Promise.resolve({
              element_count: 0,
              near_earth_objects: {}
            });
      })
    );
    await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-02&endDate=2030-01-02&speedMultiplier=1"
    });
    const response = await server.inject({
      method: "GET",
      url: "/api/scene?startDate=2030-01-02&endDate=2030-01-02&speedMultiplier=10"
    });

    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objects).toHaveLength(0);
    expect(payload.apiStatus).toEqual({
      source: "live",
      feedStatus: "empty"
    });
    expect(response.headers["x-ymir-source"]).toBe("live");
    expect(response.headers["x-ymir-feed-status"]).toBe("empty");
  });

  it("marks a successful empty NeoWs feed distinctly from failures", async () => {
    const server = createTestServer(
      createClient(() =>
        Promise.resolve({
          element_count: 0,
          near_earth_objects: {}
        })
      )
    );
    const response = await server.inject({
      method: "GET",
      url: "/api/scene"
    });

    const payload = sceneResponseSchema.parse(response.json());

    expect(response.statusCode).toBe(200);
    expect(payload.objects).toHaveLength(0);
    expect(payload.apiStatus).toEqual({
      source: "live",
      feedStatus: "empty"
    });
    expect(response.headers["x-ymir-cache"]).toBe("miss");
    expect(response.headers["x-ymir-feed-status"]).toBe("empty");
  });
});
