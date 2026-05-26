import { describe, expect, it } from "vitest";

import { createDbClient } from "../src/index.js";

describe("createDbClient", () => {
  it("creates a Prisma client without connecting eagerly", async () => {
    const client = createDbClient({
      databaseUrl: "postgresql://ymir:ymir_dev_password@localhost:5432/ymir"
    });

    expect(client).toHaveProperty("$connect");
    await client.$disconnect();
  });
});
