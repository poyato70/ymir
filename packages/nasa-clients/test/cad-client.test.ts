import { describe, expect, it } from "vitest";

import { NasaValidationError, createCadClient, parseCadResponse } from "../src/index.js";
import type { FetchLike } from "../src/index.js";

const cadPayload = {
  signature: {
    source: "NASA/JPL SBDB Close Approach Data API",
    version: "1.5"
  },
  count: "1",
  fields: ["des", "orbit_id", "jd", "cd", "dist", "dist_min", "dist_max", "v_rel", "v_inf", "h"],
  data: [
    [
      "99942",
      "206",
      "2462240.407091595",
      "2029-Apr-13 21:46",
      "0.000254099098170977",
      "0.000254085852623379",
      "0.000254112343772133",
      "7.42249308586014",
      "5.84135545611464",
      "19.7"
    ]
  ]
};

describe("createCadClient", () => {
  it("calls CAD with documented close approach query params", async () => {
    const requestedUrls: URL[] = [];
    const fetch: FetchLike = (input) => {
      requestedUrls.push(input instanceof URL ? input : new URL(input));

      return Promise.resolve(Response.json(cadPayload));
    };
    const client = createCadClient({
      baseUrl: "https://example.test/cad.api",
      fetch
    });

    const response = await client.closeApproaches({
      dateMin: "2026-05-26",
      dateMax: "2026-06-02",
      distMaxAu: 0.2,
      body: "Earth",
      limit: 20
    });

    expect(response.approaches[0]?.designation).toBe("99942");
    expect(requestedUrls[0]?.searchParams.get("date-min")).toBe("2026-05-26");
    expect(requestedUrls[0]?.searchParams.get("date-max")).toBe("2026-06-02");
    expect(requestedUrls[0]?.searchParams.get("dist-max")).toBe("0.2");
    expect(requestedUrls[0]?.searchParams.get("body")).toBe("Earth");
    expect(requestedUrls[0]?.searchParams.get("limit")).toBe("20");
    expect(requestedUrls[0]?.searchParams.get("sort")).toBe("date");
  });

  it("parses records using field names instead of array position", () => {
    const response = parseCadResponse({
      count: 1,
      fields: ["cd", "v_rel", "des", "dist"],
      data: [["2029-Apr-13 21:46", "7.4", "99942", "0.00025"]]
    });

    expect(response.approaches).toEqual([
      expect.objectContaining({
        designation: "99942",
        closeApproachDate: "2029-Apr-13 21:46",
        distanceAu: 0.00025,
        relativeVelocityKmPerSecond: 7.4
      })
    ]);
  });

  it("retries HTTP 429 responses before parsing CAD payload", async () => {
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

      return Promise.resolve(Response.json(cadPayload));
    };
    const client = createCadClient({
      fetch,
      retry: {
        retries: 1,
        baseDelayMs: 0,
        maxDelayMs: 0
      }
    });

    const response = await client.closeApproaches();

    expect(response.count).toBe(1);
    expect(attempts).toBe(2);
  });

  it("throws a validation error for incompatible CAD payloads", () => {
    expect(() =>
      parseCadResponse({
        fields: "des,cd"
      })
    ).toThrow(NasaValidationError);
  });
});
