import { describe, expect, it } from "vitest";

import {
  NasaValidationError,
  createSentryClient,
  parseSentryObjectResponse,
  parseSentrySummaryResponse
} from "../src/index.js";
import type { FetchLike } from "../src/index.js";

const summaryPayload = {
  signature: {
    version: "2.0",
    source: "NASA/JPL Sentry Data API"
  },
  count: 1,
  data: [
    {
      des: "1979 XB",
      diameter: "0.66",
      fullname: "(1979 XB)",
      id: "bJ79X00B",
      ip: "8.89646e-07",
      n_imp: "5",
      ps_cum: "-2.75",
      ps_max: "-3.12",
      range: "2056-2113",
      ts_max: "0",
      v_inf: "23.7204343975019"
    }
  ]
};

describe("createSentryClient", () => {
  it("calls Sentry summary mode with supported filters", async () => {
    const requestedUrls: URL[] = [];
    const fetch: FetchLike = (input) => {
      requestedUrls.push(input instanceof URL ? input : new URL(input));

      return Promise.resolve(Response.json(summaryPayload));
    };
    const client = createSentryClient({
      baseUrl: "https://example.test/sentry.api",
      fetch
    });

    const response = await client.summary({
      impactProbabilityMin: 1e-6,
      palermoScaleMin: -5,
      absoluteMagnitudeMax: 25,
      observedWithinDays: 30
    });

    expect(response.objects[0]?.designation).toBe("1979 XB");
    expect(response.objects[0]?.impactProbability).toBe(8.89646e-7);
    expect(requestedUrls[0]?.searchParams.get("ip-min")).toBe("0.000001");
    expect(requestedUrls[0]?.searchParams.get("ps-min")).toBe("-5");
    expect(requestedUrls[0]?.searchParams.get("h-max")).toBe("25");
    expect(requestedUrls[0]?.searchParams.get("days")).toBe("30");
  });

  it("calls object mode with designation selectors", async () => {
    const requestedUrls: URL[] = [];
    const fetch: FetchLike = (input) => {
      requestedUrls.push(input instanceof URL ? input : new URL(input));

      return Promise.resolve(
        Response.json({
          signature: {
            version: "2.0"
          },
          summary: summaryPayload.data[0],
          data: [
            {
              date: "2056-01-01.00",
              ip: "1e-7"
            }
          ]
        })
      );
    };
    const client = createSentryClient({
      baseUrl: "https://example.test/sentry.api",
      fetch
    });

    const response = await client.object({
      designation: "1979 XB"
    });

    expect(response.summary?.designation).toBe("1979 XB");
    expect(response.virtualImpactors).toHaveLength(1);
    expect(requestedUrls[0]?.searchParams.get("des")).toBe("1979 XB");
  });

  it("parses removed object responses without treating them as schema failures", () => {
    const response = parseSentryObjectResponse({
      signature: {
        version: "2.0"
      },
      error: "specified object removed",
      removed: "2016-04-01 12:00:00"
    });

    expect(response.error).toBe("specified object removed");
    expect(response.removedAt).toBe("2016-04-01 12:00:00");
    expect(response.summary).toBeNull();
  });

  it("throws validation errors for incompatible summary payloads", () => {
    expect(() =>
      parseSentrySummaryResponse({
        data: "nope"
      })
    ).toThrow(NasaValidationError);
  });
});
