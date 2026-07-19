import type { OrbitVisibility } from "./orbit-visibility.js";
import type { BackgroundMode } from "./SceneBackground.js";
import type { LabelDensity, SolarScaleMode } from "./SolarSystemReference.js";

export type BodyRenderMode = "realistic" | "simplified" | "wireframe" | "blueprint";
export type RegionDisplayMode = "visible" | "highlight" | "hidden";
export type ViewMode = "normal" | "educational" | "scientific";

export interface SceneStylePresetConfig {
  readonly backgroundMode: BackgroundMode;
  readonly bodyRenderMode: BodyRenderMode;
  readonly labelDensity: LabelDensity;
  readonly orbitVisibility: OrbitVisibility;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly scaleMode: SolarScaleMode;
}

export interface ViewModePreset extends SceneStylePresetConfig {
  readonly description: string;
  readonly label: string;
  readonly showAdvancedFilters: boolean;
  readonly showEducationalHints: boolean;
  readonly showNeoLabels: boolean;
  readonly showNeoObjects: boolean;
  readonly showTechnicalData: boolean;
}

export const AU_EXPLANATION =
  "AU means Astronomical Unit. 1 AU is approximately the average distance between Earth and the Sun: about 149.6 million km.";

export const DISTANCE_COMPRESSION_NOTE = "Distances are compressed for readability.";

export const VIEW_MODE_OPTIONS: readonly ViewMode[] = ["normal", "educational", "scientific"];

export const VIEW_MODE_PRESETS: Readonly<Record<ViewMode, ViewModePreset>> = {
  educational: {
    backgroundMode: "galactic",
    bodyRenderMode: "simplified",
    description: "Learning mode with explanatory labels, clearer regions and friendly NEO wording.",
    label: "Educational",
    labelDensity: "all",
    orbitVisibility: "high",
    regionDisplayMode: "highlight",
    scaleMode: "compressed",
    showAdvancedFilters: true,
    showEducationalHints: true,
    showNeoLabels: true,
    showNeoObjects: true,
    showTechnicalData: false
  },
  normal: {
    backgroundMode: "galactic",
    bodyRenderMode: "realistic",
    description:
      "Simple artistic exploration with readable distances and minimal technical detail.",
    label: "Normal",
    labelDensity: "essential",
    orbitVisibility: "medium",
    regionDisplayMode: "visible",
    scaleMode: "cognitive",
    showAdvancedFilters: false,
    showEducationalHints: false,
    showNeoLabels: false,
    showNeoObjects: false,
    showTechnicalData: false
  },
  scientific: {
    backgroundMode: "grid",
    bodyRenderMode: "simplified",
    description:
      "Technical mode with AU-based scale, clearer orbital data and precise distance labels.",
    label: "Scientific",
    labelDensity: "all",
    orbitVisibility: "scientific",
    regionDisplayMode: "visible",
    scaleMode: "realistic",
    showAdvancedFilters: true,
    showEducationalHints: true,
    showNeoLabels: true,
    showNeoObjects: true,
    showTechnicalData: true
  }
};
