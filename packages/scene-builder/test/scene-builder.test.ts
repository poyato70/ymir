import { describe, expect, it } from "vitest";

import type { NeoObject, RiskLevel } from "@ymir/domain";

import { buildSceneObject, buildSceneResponse } from "../src/index.js";

const createNeo = (params: {
  readonly id: string;
  readonly distanceAu: number | null;
  readonly riskLevel?: RiskLevel;
  readonly diameterKm?: number;
}): NeoObject => ({
  id: params.id,
  name: `NEO ${params.id}`,
  designation: null,
  sourceIds: {
    neows: params.id
  },
  diameter:
    params.diameterKm === undefined
      ? null
      : {
          minKm: params.diameterKm,
          maxKm: params.diameterKm
        },
  velocityKmPerSecond: null,
  distanceAu: params.distanceAu,
  closeApproach:
    params.distanceAu === null
      ? null
      : {
          date: "2026-05-26",
          distanceAu: params.distanceAu,
          velocityKmPerSecond: 12
        },
  risk: {
    level: params.riskLevel ?? "unknown",
    impactProbability: null,
    source: "neows"
  },
  orbitalElements: null,
  position: null
});

describe("buildSceneResponse", () => {
  it("sorts objects by proximity and limits output to 20 objects", () => {
    const neos = Array.from({ length: 25 }, (_value, index) =>
      createNeo({
        id: `neo-${String(index).padStart(2, "0")}`,
        distanceAu: 25 - index
      })
    );

    const scene = buildSceneResponse(neos, {
      generatedAt: "2026-05-26T00:00:00.000Z",
      timeScale: 100
    });

    expect(scene.objects).toHaveLength(20);
    expect(scene.objects[0]?.id).toBe("neo-24");
    expect(scene.objects[19]?.id).toBe("neo-05");
    expect(scene.timeScale).toBe(100);
  });

  it("uses id as deterministic tie breaker for equal proximity", () => {
    const scene = buildSceneResponse([
      createNeo({
        id: "b",
        distanceAu: 0.2
      }),
      createNeo({
        id: "a",
        distanceAu: 0.2
      })
    ]);

    expect(scene.objects.map((object) => object.id)).toEqual(["a", "b"]);
  });

  it("generates deterministic positions for objects without orbital positions", () => {
    const neo = createNeo({
      id: "stable",
      distanceAu: 0.42
    });
    const firstScene = buildSceneResponse([neo]);
    const secondScene = buildSceneResponse([neo]);

    expect(firstScene).toEqual(secondScene);
    expect(firstScene.objects[0]?.position.unit).toBe("au");
    expect(firstScene.objects[0]?.position).toEqual(secondScene.objects[0]?.position);
  });

  it("preserves precomputed positions when available", () => {
    const neo: NeoObject = {
      ...createNeo({
        id: "positioned",
        distanceAu: 0.5
      }),
      position: {
        x: 1,
        y: 2,
        z: 3,
        unit: "km"
      }
    };

    const scene = buildSceneResponse([neo]);

    expect(scene.objects[0]?.position).toEqual({
      x: 1,
      y: 2,
      z: 3,
      unit: "km"
    });
  });

  it("derives visual config from risk and diameter", () => {
    const highRiskNeo = createNeo({
      id: "risk",
      distanceAu: 0.1,
      riskLevel: "high",
      diameterKm: 4
    });

    const sceneObject = buildSceneObject(highRiskNeo, 1);

    expect(sceneObject.visual.color).toBe("#ef4444");
    expect(sceneObject.visual.opacity).toBe(1);
    expect(sceneObject.visual.radiusKm).toBe(2);
    expect(sceneObject.riskLevel).toBe("high");
  });
});
