import { describe, expect, it } from "vitest";

import { createSbdbClient } from "../src/sbdb/client.js";

const createResponse = (payload: unknown): Response =>
  new Response(JSON.stringify(payload), {
    headers: {
      "content-type": "application/json"
    },
    status: 200
  });

describe("SBDB client", () => {
  it("fetches and validates orbital elements", async () => {
    const client = createSbdbClient({
      fetch: () =>
        Promise.resolve(createResponse({
          object: {
            des: "433",
            fullname: "433 Eros (1898 DQ)",
            spkid: "2000433"
          },
          orbit: {
            epoch: "2458200.5",
            elements: [
              { name: "e", value: "0.223" },
              { name: "a", value: "1.46", units: "au" },
              { name: "i", value: "10.8", units: "deg" },
              { name: "om", value: "304", units: "deg" },
              { name: "w", value: "179", units: "deg" },
              { name: "ma", value: "183", units: "deg" },
              { name: "per", value: "643", units: "d" },
              { name: "n", value: "0.56", units: "deg/d" }
            ]
          }
        }))
    });

    const response = await client.lookup({ sstr: "Eros" });

    expect(response.object.des).toBe("433");
    expect(response.orbit.elements).toHaveLength(8);
  });

  it("requires exactly one identifier", async () => {
    const client = createSbdbClient({
      fetch: () => Promise.resolve(createResponse({}))
    });

    await expect(client.lookup({ sstr: "Eros", des: "433" })).rejects.toThrow(
      "exactly one"
    );
  });
});
