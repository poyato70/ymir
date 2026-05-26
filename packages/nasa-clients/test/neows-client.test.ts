import { describe, expect, it } from "vitest";

import { NasaTimeoutError, NasaValidationError, createNeowsClient } from "../src/index.js";
import type { FetchLike } from "../src/index.js";

const neowsObjectPayload = {
  id: "3542519",
  neo_reference_id: "3542519",
  name: "(2010 PK9)",
  is_potentially_hazardous_asteroid: false,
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

const neowsFeedPayload = {
  element_count: 1,
  near_earth_objects: {
    "2026-05-26": [neowsObjectPayload]
  }
};

describe("createNeowsClient", () => {
  it("calls the feed endpoint with date params and validates the response", async () => {
    const requestedUrls: URL[] = [];
    const fetch: FetchLike = (input) => {
      requestedUrls.push(input instanceof URL ? input : new URL(input));

      return Promise.resolve(Response.json(neowsFeedPayload));
    };

    const client = createNeowsClient({
      apiKey: "test-key",
      baseUrl: "https://example.test/neo/rest/v1",
      fetch
    });

    const response = await client.feed({
      startDate: "2026-05-26",
      endDate: "2026-05-27"
    });

    expect(response.element_count).toBe(1);
    expect(response.near_earth_objects["2026-05-26"]?.[0]?.id).toBe("3542519");
    expect(requestedUrls).toHaveLength(1);
    expect(requestedUrls[0]?.pathname).toBe("/neo/rest/v1/feed");
    expect(requestedUrls[0]?.searchParams.get("start_date")).toBe("2026-05-26");
    expect(requestedUrls[0]?.searchParams.get("end_date")).toBe("2026-05-27");
    expect(requestedUrls[0]?.searchParams.get("api_key")).toBe("test-key");
  });

  it("calls the lookup endpoint with an encoded asteroid id", async () => {
    const requestedUrls: URL[] = [];
    const fetch: FetchLike = (input) => {
      requestedUrls.push(input instanceof URL ? input : new URL(input));

      return Promise.resolve(Response.json(neowsObjectPayload));
    };

    const client = createNeowsClient({
      baseUrl: "https://example.test/neo/rest/v1",
      fetch
    });

    const response = await client.lookup("3542519");

    expect(response.id).toBe("3542519");
    expect(requestedUrls[0]?.pathname).toBe("/neo/rest/v1/neo/3542519");
  });

  it("retries HTTP 429 responses before returning a validated payload", async () => {
    let attempts = 0;
    const fetch: FetchLike = () => {
      attempts += 1;

      if (attempts === 1) {
        return Promise.resolve(
          new Response("rate limited", {
            status: 429,
            headers: {
              "retry-after": "0"
            }
          })
        );
      }

      return Promise.resolve(Response.json(neowsObjectPayload));
    };

    const client = createNeowsClient({
      fetch,
      retry: {
        retries: 1,
        baseDelayMs: 0,
        maxDelayMs: 0
      }
    });

    const response = await client.lookup("3542519");

    expect(response.id).toBe("3542519");
    expect(attempts).toBe(2);
  });

  it("throws a validation error when NeoWs returns an unexpected shape", async () => {
    const fetch: FetchLike = () =>
      Promise.resolve(
        Response.json({
          near_earth_objects: []
        })
      );

    const client = createNeowsClient({
      fetch
    });

    await expect(
      client.feed({
        startDate: "2026-05-26"
      })
    ).rejects.toBeInstanceOf(NasaValidationError);
  });

  it("aborts slow requests with a timeout error", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Request aborted", "AbortError"));
        });
      });

    const client = createNeowsClient({
      fetch,
      timeoutMs: 1,
      retry: {
        retries: 0,
        baseDelayMs: 0,
        maxDelayMs: 0
      }
    });

    await expect(client.lookup("3542519")).rejects.toBeInstanceOf(NasaTimeoutError);
  });
});
