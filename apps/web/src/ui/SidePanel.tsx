import type { RiskLevel, SceneObject, SceneState } from "@ymir/domain";
import type { JSX } from "react";
import { useMemo, useState } from "react";

import { useSceneStore } from "../store/scene-store.js";
import { ORBIT_VISIBILITY_OPTIONS, type OrbitVisibility } from "./orbit-visibility.js";
import {
  AU_EXPLANATION,
  DISTANCE_COMPRESSION_NOTE,
  VIEW_MODE_OPTIONS,
  VIEW_MODE_PRESETS,
  type BodyRenderMode,
  type RegionDisplayMode,
  type ViewMode
} from "./scene-style.js";
import type { BackgroundMode } from "./SceneBackground.js";
import type {
  LabelDensity,
  ReferenceBodyId,
  ReferenceBodySummary,
  SolarScaleMode
} from "./SolarSystemReference.js";

interface SidePanelProps {
  readonly bodies: readonly ReferenceBodySummary[];
  readonly errorMessage: string | null;
  readonly isLoading: boolean;
  readonly labelDensity: LabelDensity;
  readonly backgroundMode: BackgroundMode;
  readonly bodyRenderMode: BodyRenderMode;
  readonly objects: readonly SceneObject[];
  readonly onClearSelection: () => void;
  readonly onRequestCollapse: () => void;
  readonly onSelectBody: (bodyId: ReferenceBodyId) => void;
  readonly onSelectObject: (objectId: string) => void;
  readonly orbitVisibility: OrbitVisibility;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly scaleMode: SolarScaleMode;
  readonly sceneState: SceneState;
  readonly selectedBody: ReferenceBodySummary | null;
  readonly selectedObject: SceneObject | null;
  readonly setLabelDensity: (labelDensity: LabelDensity) => void;
  readonly setBackgroundMode: (backgroundMode: BackgroundMode) => void;
  readonly setBodyRenderMode: (bodyRenderMode: BodyRenderMode) => void;
  readonly setOrbitVisibility: (orbitVisibility: OrbitVisibility) => void;
  readonly setRegionDisplayMode: (regionDisplayMode: RegionDisplayMode) => void;
  readonly setScaleMode: (scaleMode: SolarScaleMode) => void;
  readonly setViewMode: (viewMode: ViewMode) => void;
  readonly viewMode: ViewMode;
}

type CatalogFilter =
  | "all"
  | "star"
  | "planet"
  | "moon"
  | "dwarf-planet"
  | "comet"
  | "region"
  | "asteroid";

const formatNumber = (value: number | null, digits = 3): string =>
  value === null ? "n/a" : value.toLocaleString("en-US", { maximumFractionDigits: digits });

const getObjectEarthDistanceAu = (object: SceneObject | null): number | null =>
  object?.neo.distanceAu ?? object?.neo.closeApproach?.distanceAu ?? null;

const riskOptions: readonly RiskLevel[] = ["low", "medium", "high", "unknown"];

const catalogFilters: readonly {
  readonly label: string;
  readonly value: CatalogFilter;
}[] = [
  { label: "All", value: "all" },
  { label: "Star", value: "star" },
  { label: "Planets", value: "planet" },
  { label: "Moons", value: "moon" },
  { label: "Dwarf", value: "dwarf-planet" },
  { label: "Comets", value: "comet" },
  { label: "Regions", value: "region" },
  { label: "NEOs", value: "asteroid" }
];

const scaleModes: readonly {
  readonly description: string;
  readonly label: string;
  readonly value: SolarScaleMode;
}[] = [
  {
    description: "Prioritizes quick recognition and compact navigation.",
    label: "Readable",
    value: "cognitive"
  },
  {
    description: "Compresses real AU distances with a power curve.",
    label: "Compressed AU",
    value: "compressed"
  },
  {
    description: "Uses a logarithmic distance curve for the full system.",
    label: "Log AU",
    value: "logarithmic"
  },
  {
    description: "Keeps AU spacing closer to real proportions where the scene remains navigable.",
    label: "Realistic",
    value: "realistic"
  }
];

const bodyRenderModes: readonly {
  readonly description: string;
  readonly label: string;
  readonly value: BodyRenderMode;
}[] = [
  {
    description: "Textured/procedural planets for natural exploration.",
    label: "Realistic",
    value: "realistic"
  },
  {
    description: "Clean colored bodies with reduced texture detail.",
    label: "Simplified",
    value: "simplified"
  },
  {
    description: "Wireframe geometry for structure and orbital reading.",
    label: "Wireframe",
    value: "wireframe"
  },
  {
    description: "Cyan technical wireframe designed to pair with Grid background.",
    label: "Blueprint",
    value: "blueprint"
  }
];

const regionDisplayModes: readonly {
  readonly description: string;
  readonly label: string;
  readonly value: RegionDisplayMode;
}[] = [
  {
    description: "Show Solar System regions with their normal visual weight.",
    label: "Visible",
    value: "visible"
  },
  {
    description: "Increase region density, opacity and label priority.",
    label: "Highlight",
    value: "highlight"
  },
  {
    description: "Hide region layers from the 3D scene.",
    label: "Hidden",
    value: "hidden"
  }
];

const labelDensityModes: readonly {
  readonly label: string;
  readonly value: LabelDensity;
}[] = [
  { label: "Essential", value: "essential" },
  { label: "All labels", value: "all" }
];

const backgroundModes: readonly {
  readonly description: string;
  readonly label: string;
  readonly value: BackgroundMode;
}[] = [
  {
    description: "Turns off environmental background layers.",
    label: "None",
    value: "none"
  },
  {
    description: "Sparse starfield for a quieter physical-space reading.",
    label: "Realistic",
    value: "realistic"
  },
  {
    description: "Visible starfield with a soft Milky Way band.",
    label: "Galactic",
    value: "galactic"
  },
  {
    description: "Technical spatial grid with blue axes and coordinate ticks.",
    label: "Grid",
    value: "grid"
  }
];

const bodyColor = (body: ReferenceBodySummary): string => body.displayColor;

const bodyTypeFilterValue = (body: ReferenceBodySummary): CatalogFilter => {
  if (body.type === "Dwarf Planet") {
    return "dwarf-planet";
  }

  return body.type.toLowerCase() as CatalogFilter;
};

export function SidePanel({
  bodies,
  errorMessage,
  isLoading,
  labelDensity,
  backgroundMode,
  bodyRenderMode,
  objects,
  onClearSelection,
  onRequestCollapse,
  onSelectBody,
  onSelectObject,
  orbitVisibility,
  regionDisplayMode,
  scaleMode,
  sceneState,
  selectedBody,
  selectedObject,
  setLabelDensity,
  setBackgroundMode,
  setBodyRenderMode,
  setOrbitVisibility,
  setRegionDisplayMode,
  setScaleMode,
  setViewMode,
  viewMode
}: SidePanelProps): JSX.Element {
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>("all");
  const setMaxDistanceAu = useSceneStore((state) => state.setMaxDistanceAu);
  const setRiskFilter = useSceneStore((state) => state.setRiskFilter);
  const setSearchQuery = useSceneStore((state) => state.setSearchQuery);
  const setSortBy = useSceneStore((state) => state.setSortBy);
  const viewModePreset = VIEW_MODE_PRESETS[viewMode];
  const availableCatalogFilters = viewModePreset.showNeoObjects
    ? catalogFilters
    : catalogFilters.filter((filter) => filter.value !== "asteroid");
  const effectiveCatalogFilter =
    !viewModePreset.showNeoObjects && catalogFilter === "asteroid" ? "all" : catalogFilter;
  const normalizedQuery = sceneState.searchQuery.trim().toLowerCase();
  const visibleBodies = useMemo(
    () =>
      bodies.filter((body) => {
        const matchesType =
          effectiveCatalogFilter === "all" || bodyTypeFilterValue(body) === effectiveCatalogFilter;
        const matchesSearch =
          normalizedQuery.length === 0 || body.name.toLowerCase().includes(normalizedQuery);

        return matchesType && matchesSearch;
      }),
    [bodies, effectiveCatalogFilter, normalizedQuery]
  );
  const showBodies = effectiveCatalogFilter !== "asteroid";
  const showAsteroids =
    viewModePreset.showNeoObjects &&
    (effectiveCatalogFilter === "all" || effectiveCatalogFilter === "asteroid");
  const selectedTitle = selectedBody?.name ?? selectedObject?.label ?? "No object selected";

  return (
    <aside className="side-panel" aria-label="Scene object details">
      <header className="panel-header">
        <div>
          <p className="eyebrow">Ymir</p>
          <h1>Solar System Explorer</h1>
        </div>
        <button className="panel-collapse-button" onClick={onRequestCollapse} type="button">
          Minimize
        </button>
      </header>

      {errorMessage === null ? null : <p className="error-text">{errorMessage}</p>}
      {isLoading ? <p className="muted-text">Loading scene...</p> : null}

      <section className="filter-block" aria-label="Scene filters">
        <div className="scale-control" aria-label="View mode">
          <span>View Mode</span>
          <div className="segmented-control three-up">
            {VIEW_MODE_OPTIONS.map((mode) => (
              <button
                className={viewMode === mode ? "filter-chip active" : "filter-chip"}
                key={mode}
                onClick={() => {
                  setViewMode(mode);
                }}
                title={VIEW_MODE_PRESETS[mode].description}
                type="button"
              >
                {VIEW_MODE_PRESETS[mode].label}
              </button>
            ))}
          </div>
          <p className="mode-note">{viewModePreset.description}</p>
        </div>
        {viewModePreset.showEducationalHints ? (
          <p className="mode-note">
            {AU_EXPLANATION} {DISTANCE_COMPRESSION_NOTE}
          </p>
        ) : null}
        <label>
          <span>Search</span>
          <input
            id="neo-search"
            name="neo-search"
            onChange={(event) => {
              setSearchQuery(event.currentTarget.value);
            }}
            type="search"
            value={sceneState.searchQuery}
          />
        </label>
        <details className="advanced-settings">
          <summary>Advanced Settings</summary>
          {viewModePreset.showAdvancedFilters ? (
            <>
              <label>
                <span>Earth close approach distance</span>
                <select
                  id="distance-filter"
                  name="distance-filter"
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setMaxDistanceAu(value === "all" ? null : Number(value));
                  }}
                  value={
                    sceneState.maxDistanceAu === null ? "all" : String(sceneState.maxDistanceAu)
                  }
                >
                  <option value="all">All</option>
                  <option value="0.05">0.05 AU</option>
                  <option value="0.1">0.10 AU</option>
                  <option value="0.2">0.20 AU</option>
                  <option value="0.5">0.50 AU</option>
                </select>
              </label>
              <label>
                <span>Sort</span>
                <select
                  id="sort-mode"
                  name="sort-mode"
                  onChange={(event) => {
                    setSortBy(event.currentTarget.value as SceneState["sortBy"]);
                  }}
                  value={sceneState.sortBy}
                >
                  <option value="proximity">Proximity</option>
                  <option value="risk">Risk</option>
                  <option value="name">Name</option>
                </select>
              </label>
              <div className="risk-filter" aria-label="Risk filter">
                <button
                  className={
                    sceneState.riskFilter.length === 0 ? "filter-chip active" : "filter-chip"
                  }
                  onClick={() => {
                    setRiskFilter([]);
                  }}
                  type="button"
                >
                  All risk
                </button>
                {riskOptions.map((risk) => (
                  <button
                    className={
                      sceneState.riskFilter.includes(risk) ? "filter-chip active" : "filter-chip"
                    }
                    key={risk}
                    onClick={() => {
                      setRiskFilter(sceneState.riskFilter.includes(risk) ? [] : [risk]);
                    }}
                    type="button"
                  >
                    {risk}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <div className="scale-control" aria-label="Solar distance scale">
            <span>Scale</span>
            <div className="segmented-control four-up">
              {scaleModes.map((mode) => (
                <button
                  className={scaleMode === mode.value ? "filter-chip active" : "filter-chip"}
                  key={mode.value}
                  onClick={() => {
                    setScaleMode(mode.value);
                  }}
                  title={mode.description}
                  type="button"
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
          <div className="scale-control" aria-label="Label density">
            <span>Labels</span>
            <div className="segmented-control two-up">
              {labelDensityModes.map((mode) => (
                <button
                  className={labelDensity === mode.value ? "filter-chip active" : "filter-chip"}
                  key={mode.value}
                  onClick={() => {
                    setLabelDensity(mode.value);
                  }}
                  type="button"
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
          <div className="scale-control" aria-label="Orbital visibility">
            <span>Orbital Visibility</span>
            <div className="segmented-control four-up">
              {ORBIT_VISIBILITY_OPTIONS.map((mode) => (
                <button
                  className={orbitVisibility === mode.value ? "filter-chip active" : "filter-chip"}
                  key={mode.value}
                  onClick={() => {
                    setOrbitVisibility(mode.value);
                  }}
                  type="button"
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
          <div className="scale-control" aria-label="Scene background">
            <span>Background</span>
            <div className="segmented-control four-up">
              {backgroundModes.map((mode) => (
                <button
                  className={backgroundMode === mode.value ? "filter-chip active" : "filter-chip"}
                  key={mode.value}
                  onClick={() => {
                    setBackgroundMode(mode.value);
                  }}
                  title={mode.description}
                  type="button"
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
          <div className="scale-control" aria-label="Body render mode">
            <span>Body Render</span>
            <div className="segmented-control four-up">
              {bodyRenderModes.map((mode) => (
                <button
                  className={bodyRenderMode === mode.value ? "filter-chip active" : "filter-chip"}
                  key={mode.value}
                  onClick={() => {
                    setBodyRenderMode(mode.value);
                  }}
                  title={mode.description}
                  type="button"
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
          <div className="scale-control" aria-label="Region display mode">
            <span>Regions</span>
            <div className="segmented-control">
              {regionDisplayModes.map((mode) => (
                <button
                  className={
                    regionDisplayMode === mode.value ? "filter-chip active" : "filter-chip"
                  }
                  key={mode.value}
                  onClick={() => {
                    setRegionDisplayMode(mode.value);
                  }}
                  title={mode.description}
                  type="button"
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </details>
      </section>

      {selectedBody === null && selectedObject === null ? null : (
        <section className="selection-block">
          <h2>{selectedTitle}</h2>
          <button className="control-button" onClick={onClearSelection} type="button">
            Clear Selection
          </button>
          <dl>
            <div>
              <dt>Type</dt>
              <dd>
                {selectedBody?.type ?? (selectedObject === null ? "n/a" : "Near-Earth object")}
              </dd>
            </div>
            {selectedBody === null ? (
              <>
                <div>
                  <dt>Risk</dt>
                  <dd>
                    {selectedObject === null ? (
                      "n/a"
                    ) : (
                      <span className={`risk-badge risk-${selectedObject.riskLevel}`}>
                        {selectedObject.riskLevel}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Earth close approach distance</dt>
                  <dd>{formatNumber(getObjectEarthDistanceAu(selectedObject))} AU</dd>
                </div>
                <div>
                  <dt>Velocity</dt>
                  <dd>{formatNumber(selectedObject?.neo.velocityKmPerSecond ?? null, 2)} km/s</dd>
                </div>
                <div>
                  <dt>Diameter</dt>
                  <dd>
                    {selectedObject?.neo.diameter === null || selectedObject === null
                      ? "n/a"
                      : `${formatNumber(selectedObject.neo.diameter.minKm, 4)}-${formatNumber(
                          selectedObject.neo.diameter.maxKm,
                          4
                        )} km`}
                  </dd>
                </div>
              </>
            ) : (
              <>
                {selectedBody.type === "Region" ? null : (
                  <div>
                    <dt>Radius</dt>
                    <dd>{selectedBody.radiusKm.toLocaleString("en-US")} km</dd>
                  </div>
                )}
                <div>
                  <dt>Role</dt>
                  <dd>{selectedBody.shortInfo}</dd>
                </div>
              </>
            )}
          </dl>
        </section>
      )}

      <section className="catalog-block" aria-label="Object catalog">
        <div className="catalog-tabs" role="tablist" aria-label="Catalog type">
          {availableCatalogFilters.map((filter) => (
            <button
              aria-selected={effectiveCatalogFilter === filter.value}
              className={
                effectiveCatalogFilter === filter.value ? "filter-chip active" : "filter-chip"
              }
              key={filter.value}
              onClick={() => {
                setCatalogFilter(filter.value);
              }}
              role="tab"
              type="button"
            >
              {filter.label}
            </button>
          ))}
        </div>
        <nav className="object-list catalog-list" aria-label="Scene catalog">
          {showBodies
            ? visibleBodies.map((body) => (
                <button
                  className={body.id === selectedBody?.id ? "object-row selected" : "object-row"}
                  key={body.id}
                  onClick={() => {
                    onSelectBody(body.id);
                  }}
                  type="button"
                >
                  <span className="swatch" style={{ backgroundColor: bodyColor(body) }} />
                  <span>{body.name}</span>
                  <strong className="object-kind">{body.type}</strong>
                </button>
              ))
            : null}
          {showAsteroids
            ? objects.map((sceneObject) => (
                <button
                  className={
                    sceneObject.id === selectedObject?.id ? "object-row selected" : "object-row"
                  }
                  key={sceneObject.id}
                  onClick={() => {
                    onSelectObject(sceneObject.id);
                  }}
                  type="button"
                >
                  <span className="swatch" style={{ backgroundColor: sceneObject.visual.color }} />
                  <span>{sceneObject.label}</span>
                  <strong className={`risk-badge risk-${sceneObject.riskLevel}`}>
                    {sceneObject.riskLevel}
                  </strong>
                </button>
              ))
            : null}
        </nav>
      </section>

      {viewModePreset.showTechnicalData ? (
        <section className="selection-block scientific-block">
          <h2>Orbital parameters</h2>
          {selectedBody !== null ? (
            <p className="muted-text">
              Planetary distances are currently rendered in {scaleMode} scale. Physical values stay
              available in object details while the view keeps a navigable false scale.
            </p>
          ) : selectedObject?.neo.orbitalElements === null || selectedObject === null ? (
            <p className="muted-text">Select an object again to request SBDB orbital elements.</p>
          ) : (
            <dl>
              <div>
                <dt>a</dt>
                <dd>{formatNumber(selectedObject.neo.orbitalElements.semiMajorAxisAu, 5)} AU</dd>
              </div>
              <div>
                <dt>e</dt>
                <dd>{formatNumber(selectedObject.neo.orbitalElements.eccentricity, 5)}</dd>
              </div>
              <div>
                <dt>i</dt>
                <dd>{formatNumber(selectedObject.neo.orbitalElements.inclinationDeg, 3)} deg</dd>
              </div>
              <div>
                <dt>M</dt>
                <dd>{formatNumber(selectedObject.neo.orbitalElements.meanAnomalyDeg, 3)} deg</dd>
              </div>
              <div>
                <dt>Position</dt>
                <dd>
                  {formatNumber(selectedObject.position.x, 3)},{" "}
                  {formatNumber(selectedObject.position.y, 3)},{" "}
                  {formatNumber(selectedObject.position.z, 3)} AU
                </dd>
              </div>
            </dl>
          )}
        </section>
      ) : null}

      {viewModePreset.showEducationalHints ? (
        <section className="selection-block educational-block">
          <h2>Guided exploration</h2>
          {selectedBody !== null ? (
            <p className="muted-text">
              Reference bodies anchor the scene so NEO trajectories have readable spatial context.
            </p>
          ) : selectedObject?.neo.orbitalElements === undefined ||
            selectedObject.neo.orbitalElements === null ? (
            <p className="muted-text">Select an enriched object to see contextual guidance.</p>
          ) : (
            <ul className="education-list">
              <li>Orbit shape comes from semi-major axis, eccentricity and inclination.</li>
              <li>Timeline changes the canonical SceneState before the scene is fetched.</li>
              <li>Risk badges indicate review priority, not certainty of impact.</li>
            </ul>
          )}
        </section>
      ) : null}
    </aside>
  );
}
