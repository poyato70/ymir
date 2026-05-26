import type { SceneObject } from "@ymir/domain";

export type VisualizationEffectType = "glow" | "trail" | "particle_hint" | "label";

export interface VisualizationEffect {
  readonly objectId: string;
  readonly type: VisualizationEffectType;
  readonly intensity: number;
}

export interface RenderProfile {
  readonly objectCount: number;
  readonly trailPointBudget: number;
  readonly particleBudget: number;
  readonly effects: readonly VisualizationEffect[];
}

const riskIntensity = (riskLevel: SceneObject["riskLevel"]): number => {
  if (riskLevel === "high") {
    return 1;
  }

  if (riskLevel === "medium") {
    return 0.7;
  }

  return 0.35;
};

export const createRenderProfile = (objects: readonly SceneObject[]): RenderProfile => ({
  objectCount: objects.length,
  trailPointBudget: Math.max(24, Math.floor(720 / Math.max(objects.length, 1))),
  particleBudget: Math.min(1200, 40 * objects.length),
  effects: objects.flatMap((object) => [
    {
      objectId: object.id,
      type: "trail" as const,
      intensity: object.trajectory === null ? 0 : 0.6
    },
    {
      objectId: object.id,
      type: "glow" as const,
      intensity: riskIntensity(object.riskLevel)
    }
  ])
});
