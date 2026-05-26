import type { RiskLevel, SceneObject, SceneState } from "@ymir/domain";
import type { JSX } from "react";

import { useSceneStore } from "../store/scene-store.js";

interface SidePanelProps {
  readonly errorMessage: string | null;
  readonly educationalMode: boolean;
  readonly isLoading: boolean;
  readonly objects: readonly SceneObject[];
  readonly sceneState: SceneState;
  readonly scientificMode: boolean;
  readonly selectedObject: SceneObject | null;
}

const formatNumber = (value: number | null, digits = 3): string =>
  value === null ? "n/a" : value.toLocaleString("en-US", { maximumFractionDigits: digits });

const riskOptions: readonly RiskLevel[] = ["low", "medium", "high", "unknown"];

export function SidePanel({
  errorMessage,
  educationalMode,
  isLoading,
  objects,
  sceneState,
  scientificMode,
  selectedObject
}: SidePanelProps): JSX.Element {
  const selectObject = useSceneStore((state) => state.selectObject);
  const setEducationalMode = useSceneStore((state) => state.setEducationalMode);
  const setMaxDistanceAu = useSceneStore((state) => state.setMaxDistanceAu);
  const setRiskFilter = useSceneStore((state) => state.setRiskFilter);
  const setSearchQuery = useSceneStore((state) => state.setSearchQuery);
  const setScientificMode = useSceneStore((state) => state.setScientificMode);
  const setSortBy = useSceneStore((state) => state.setSortBy);

  return (
    <aside className="side-panel" aria-label="Scene object details">
      <header className="panel-header">
        <p className="eyebrow">Ymir</p>
        <h1>Near-Earth Objects</h1>
      </header>

      {errorMessage === null ? null : <p className="error-text">{errorMessage}</p>}
      {isLoading ? <p className="muted-text">Loading scene...</p> : null}

      <section className="risk-legend" aria-label="Risk legend">
        {riskOptions.map((risk) => (
          <span className={`risk-badge risk-${risk}`} key={risk}>
            {risk}
          </span>
        ))}
      </section>

      <section className="filter-block" aria-label="Scene filters">
        <label className="toggle-control">
          <input
            checked={scientificMode}
            id="scientific-mode"
            name="scientific-mode"
            onChange={(event) => {
              setScientificMode(event.currentTarget.checked);
            }}
            type="checkbox"
          />
          <span>Scientific mode</span>
        </label>
        <label className="toggle-control">
          <input
            checked={educationalMode}
            id="educational-mode"
            name="educational-mode"
            onChange={(event) => {
              setEducationalMode(event.currentTarget.checked);
            }}
            type="checkbox"
          />
          <span>Educational mode</span>
        </label>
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
        <label>
          <span>Distance</span>
          <select
            id="distance-filter"
            name="distance-filter"
            onChange={(event) => {
              const value = event.currentTarget.value;
              setMaxDistanceAu(value === "all" ? null : Number(value));
            }}
            value={sceneState.maxDistanceAu === null ? "all" : String(sceneState.maxDistanceAu)}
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
            className={sceneState.riskFilter.length === 0 ? "filter-chip active" : "filter-chip"}
            onClick={() => {
              setRiskFilter([]);
            }}
            type="button"
          >
            All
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
      </section>

      <section className="selection-block">
        <h2>{selectedObject?.label ?? "No object selected"}</h2>
        <dl>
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
            <dt>Distance</dt>
            <dd>{formatNumber(selectedObject?.neo.distanceAu ?? null)} AU</dd>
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
        </dl>
      </section>

      {scientificMode ? (
        <section className="selection-block scientific-block">
          <h2>Orbital parameters</h2>
          {selectedObject?.neo.orbitalElements === null || selectedObject === null ? (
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

      {educationalMode ? (
        <section className="selection-block educational-block">
          <h2>Guided exploration</h2>
          {selectedObject?.neo.orbitalElements === undefined ||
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

      <nav className="object-list" aria-label="Scene objects">
        {objects.map((sceneObject) => (
          <button
            className={sceneObject.id === selectedObject?.id ? "object-row selected" : "object-row"}
            key={sceneObject.id}
            onClick={() => {
              selectObject(sceneObject.id);
            }}
            type="button"
          >
            <span className="swatch" style={{ backgroundColor: sceneObject.visual.color }} />
            <span>{sceneObject.label}</span>
            <strong className={`risk-badge risk-${sceneObject.riskLevel}`}>
              {sceneObject.riskLevel}
            </strong>
          </button>
        ))}
      </nav>
    </aside>
  );
}
