import { createPluginRegistry, historicalScenarios } from "../src/index.js";
import { describe, expect, it } from "vitest";

describe("plugins", () => {
  it("registers plugins and prevents duplicates", () => {
    const registry = createPluginRegistry();
    registry.register({ id: "educational", name: "Educational" });

    expect(registry.get("educational")?.name).toBe("Educational");
    expect(() => {
      registry.register({ id: "educational", name: "Duplicate" });
    }).toThrow(/already registered/);
  });

  it("ships historical presets", () => {
    expect(historicalScenarios.map((scenario) => scenario.id)).toEqual([
      "chicxulub",
      "tunguska",
      "apophis-2029"
    ]);
  });
});
