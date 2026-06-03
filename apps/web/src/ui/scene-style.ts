import type { OrbitVisibility } from "./orbit-visibility.js";
import type { BackgroundMode } from "./SceneBackground.js";
import type { LabelDensity, SolarScaleMode } from "./SolarSystemReference.js";

export type BodyRenderMode = "realistic" | "simplified" | "wireframe" | "blueprint";
export type RegionDisplayMode = "visible" | "highlight" | "hidden";
export type SceneStylePreset = "explorer" | "scientific" | "blueprint" | "educational";
export type ActiveSceneStylePreset = SceneStylePreset | "custom";

export interface SceneStylePresetConfig {
  readonly backgroundMode: BackgroundMode;
  readonly bodyRenderMode: BodyRenderMode;
  readonly labelDensity: LabelDensity;
  readonly orbitVisibility: OrbitVisibility;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly scaleMode: SolarScaleMode;
}

export const SCENE_STYLE_PRESETS: Readonly<Record<SceneStylePreset, SceneStylePresetConfig>> = {
  blueprint: {
    backgroundMode: "grid",
    bodyRenderMode: "wireframe",
    labelDensity: "all",
    orbitVisibility: "high",
    regionDisplayMode: "highlight",
    scaleMode: "compressed"
  },
  educational: {
    backgroundMode: "galactic",
    bodyRenderMode: "simplified",
    labelDensity: "all",
    orbitVisibility: "high",
    regionDisplayMode: "highlight",
    scaleMode: "cognitive"
  },
  explorer: {
    backgroundMode: "galactic",
    bodyRenderMode: "realistic",
    labelDensity: "essential",
    orbitVisibility: "medium",
    regionDisplayMode: "visible",
    scaleMode: "cognitive"
  },
  scientific: {
    backgroundMode: "grid",
    bodyRenderMode: "simplified",
    labelDensity: "essential",
    orbitVisibility: "scientific",
    regionDisplayMode: "visible",
    scaleMode: "compressed"
  }
};
