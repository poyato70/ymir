import type { RiskLevel } from "@ymir/domain";
import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";

import { fetchScene } from "../api/scene.js";
import { selectSelectedObject, selectVisibleObjects, useSceneStore } from "../store/scene-store.js";
import { FocusCard } from "./FocusCard.js";
import type { OrbitVisibility } from "./orbit-visibility.js";
import {
  VIEW_MODE_PRESETS,
  VIEW_MODE_OPTIONS,
  type BodyRenderMode,
  type RegionDisplayMode,
  type ViewMode
} from "./scene-style.js";
import type { BackgroundMode } from "./SceneBackground.js";
import { SceneViewport } from "./SceneViewport.js";
import { SidePanel } from "./SidePanel.js";
import {
  REFERENCE_BODIES,
  type LabelDensity,
  type ReferenceBodyId,
  type SolarScaleMode
} from "./SolarSystemReference.js";
import { StatusBar } from "./StatusBar.js";
import { TimelineControls } from "./TimelineControls.js";
import {
  type SimulationClockRef,
  toOrbitalElapsedSeconds,
  toSimulationTimeMs
} from "./simulation-clock.js";

type MobileSheetState = "hidden" | "compact" | "expanded";
type MobileHudState = "visible" | "dimmed" | "minimized" | "hidden";
type MobileCatalogFilter = "all" | "star" | "planet" | "moon" | "region" | "asteroid";

const mobileSheetClassNames: Record<MobileSheetState, string> = {
  compact: "mobile-controls-sheet compact",
  expanded: "mobile-controls-sheet expanded",
  hidden: "mobile-controls-sheet hidden"
};

const mobileHudClassNames: Record<MobileHudState, string> = {
  dimmed: "mobile-hud dimmed",
  hidden: "mobile-hud hidden",
  minimized: "mobile-hud minimized",
  visible: "mobile-hud"
};

const MOBILE_QUERY = "(max-width: 860px)";
const MOBILE_BUILD_STAMP = "Ymir v0.2.2 · 2026-06-02";
const SIMULATION_NOTICE_AUTO_HIDE_MS = 9000;
const MOBILE_SIMULATION_NOTICE_AUTO_HIDE_MS = 4200;

const getInitialMobileMatch = (): boolean =>
  typeof window === "undefined" ? false : window.matchMedia(MOBILE_QUERY).matches;

const nextSpeedMultiplier = (currentSpeed: number): number =>
  currentSpeed === 1 ? 10 : currentSpeed === 10 ? 100 : currentSpeed === 100 ? 1000 : 1;

const riskOptions: readonly RiskLevel[] = ["low", "medium", "high", "unknown"];

const mobileCatalogFilters: readonly {
  readonly label: string;
  readonly value: MobileCatalogFilter;
}[] = [
  { label: "All", value: "all" },
  { label: "Star", value: "star" },
  { label: "Planets", value: "planet" },
  { label: "Moons", value: "moon" },
  { label: "Regions", value: "region" },
  { label: "NEOs", value: "asteroid" }
];

const bodyMatchesMobileFilter = (
  body: (typeof REFERENCE_BODIES)[number],
  filter: MobileCatalogFilter
): boolean => {
  if (filter === "all") {
    return true;
  }

  if (filter === "planet") {
    return body.type === "Planet" || body.type === "Dwarf Planet" || body.type === "Comet";
  }

  return body.type.toLowerCase() === filter;
};

export function App(): JSX.Element {
  const [followSelection, setFollowSelection] = useState(false);
  const [isDesktopMenuCollapsed, setIsDesktopMenuCollapsed] = useState(true);
  const [isTimelineCollapsed, setIsTimelineCollapsed] = useState(true);
  const [mobileHudState, setMobileHudState] = useState<MobileHudState>("visible");
  const [mobileSheetState, setMobileSheetState] = useState<MobileSheetState>("hidden");
  const [mobileCatalogFilter, setMobileCatalogFilter] = useState<MobileCatalogFilter>("all");
  const [isMobile, setIsMobile] = useState(getInitialMobileMatch);
  const [viewMode, setViewMode] = useState<ViewMode>("normal");
  const [labelDensity, setLabelDensity] = useState<LabelDensity>(
    VIEW_MODE_PRESETS.normal.labelDensity
  );
  const [orbitVisibility, setOrbitVisibility] = useState<OrbitVisibility>(
    VIEW_MODE_PRESETS.normal.orbitVisibility
  );
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>(
    VIEW_MODE_PRESETS.normal.backgroundMode
  );
  const [bodyRenderMode, setBodyRenderMode] = useState<BodyRenderMode>(
    VIEW_MODE_PRESETS.normal.bodyRenderMode
  );
  const [focusExpandRequestId, setFocusExpandRequestId] = useState(0);
  const [regionDisplayMode, setRegionDisplayMode] = useState<RegionDisplayMode>(
    VIEW_MODE_PRESETS.normal.regionDisplayMode
  );
  const [scaleMode, setScaleMode] = useState<SolarScaleMode>(VIEW_MODE_PRESETS.normal.scaleMode);
  const [showSimulationNotice, setShowSimulationNotice] = useState(true);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [zoomRequestId, setZoomRequestId] = useState(0);
  const mobileHudDimTimerRef = useRef<number | null>(null);
  const mobileHudIdleTimerRef = useRef<number | null>(null);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);
  const simulationClockRef = useRef<SimulationClockRef>({
    currentTimeMs: toSimulationTimeMs(new Date().toISOString()),
    effectiveTimeScale: 100,
    orbitalElapsedSeconds: toOrbitalElapsedSeconds(toSimulationTimeMs(new Date().toISOString())),
    revision: 0,
    scaledDeltaSeconds: 0,
    smoothedDeltaSeconds: 0,
    isPlaying: true,
    mode: "simulation",
    timeDirection: 1,
    timeScale: 100
  });
  const errorMessage = useSceneStore((state) => state.errorMessage);
  const isPlaying = useSceneStore((state) => state.isPlaying);
  const isLoading = useSceneStore((state) => state.isLoading);
  const scene = useSceneStore((state) => state.scene);
  const selection = useSceneStore((state) => state.selection);
  const sceneState = useSceneStore((state) => state.state);
  const initialSceneStateRef = useRef(sceneState);
  const timeDirection = useSceneStore((state) => state.timeDirection);
  const timeOffsetHours = useSceneStore((state) => state.timeOffsetHours);
  const setError = useSceneStore((state) => state.setError);
  const setLoading = useSceneStore((state) => state.setLoading);
  const setIsPlaying = useSceneStore((state) => state.setIsPlaying);
  const setEducationalMode = useSceneStore((state) => state.setEducationalMode);
  const setMode = useSceneStore((state) => state.setMode);
  const setMaxDistanceAu = useSceneStore((state) => state.setMaxDistanceAu);
  const setRiskFilter = useSceneStore((state) => state.setRiskFilter);
  const setScene = useSceneStore((state) => state.setScene);
  const setSearchQuery = useSceneStore((state) => state.setSearchQuery);
  const setScientificMode = useSceneStore((state) => state.setScientificMode);
  const setShowOrbits = useSceneStore((state) => state.setShowOrbits);
  const clearStoreSelection = useSceneStore((state) => state.clearSelection);
  const setSelection = useSceneStore((state) => state.setSelection);
  const setSpeedMultiplier = useSceneStore((state) => state.setSpeedMultiplier);
  const setTimeDirection = useSceneStore((state) => state.setTimeDirection);
  const visibleObjects = useMemo(
    () => selectVisibleObjects(scene, sceneState),
    [scene, sceneState]
  );
  const viewModePreset = VIEW_MODE_PRESETS[viewMode];
  const presentedObjects = useMemo(
    () => (viewModePreset.showNeoObjects ? visibleObjects : []),
    [viewModePreset.showNeoObjects, visibleObjects]
  );
  const selectedObjectId = selection?.type === "neo" ? selection.id : null;
  const selectedObject = viewModePreset.showNeoObjects
    ? (presentedObjects.find((sceneObject) => sceneObject.id === selectedObjectId) ??
      selectSelectedObject(scene, selectedObjectId))
    : null;
  const selectedBody =
    selection?.type === "body"
      ? (REFERENCE_BODIES.find((body) => body.id === selection.id) ?? null)
      : null;
  const visibleMobileBodies = useMemo(
    () => REFERENCE_BODIES.filter((body) => bodyMatchesMobileFilter(body, mobileCatalogFilter)),
    [mobileCatalogFilter]
  );
  const showMobileBodies = mobileCatalogFilter !== "asteroid";
  const showMobileObjects =
    viewModePreset.showNeoObjects &&
    (mobileCatalogFilter === "all" || mobileCatalogFilter === "asteroid");
  const availableMobileCatalogFilters = useMemo(
    () =>
      viewModePreset.showNeoObjects
        ? mobileCatalogFilters
        : mobileCatalogFilters.filter((filter) => filter.value !== "asteroid"),
    [viewModePreset.showNeoObjects]
  );
  const noNeoDataAvailable =
    scene !== null && scene.objects.length === 0 && scene.apiStatus.feedStatus === "empty";
  const visibleSceneObjectCount = viewModePreset.showNeoObjects
    ? presentedObjects.length
    : REFERENCE_BODIES.length;
  const totalSceneObjectCount = viewModePreset.showNeoObjects
    ? (scene?.objects.length ?? 0)
    : REFERENCE_BODIES.length;
  const mobileObjectCountLabel =
    isLoading || scene === null
      ? "--/--"
      : viewModePreset.showNeoObjects
        ? `${presentedObjects.length}/${scene.objects.length}`
        : `${REFERENCE_BODIES.length} bodies`;
  const selectedBodyId = selectedBody?.id ?? null;
  const focusTarget =
    selection?.focused === true && selection.type === "body" && selectedBody !== null
      ? { body: selectedBody, kind: "body" as const }
      : selection?.focused === true && selectedObject !== null && selection.type === "neo"
        ? { kind: "object" as const, object: selectedObject }
        : null;

  const handleSelectBody = (bodyId: ReferenceBodyId): void => {
    setSelection({ type: "body", id: bodyId, focused: true });
    setFollowSelection(false);
    setZoomedIn(false);
  };

  const handleSelectObject = (objectId: string): void => {
    setSelection({ type: "neo", id: objectId, focused: true });
    setFollowSelection(false);
    setZoomedIn(false);
  };

  const clearSelection = (): void => {
    clearStoreSelection();
    setFollowSelection(false);
    setZoomedIn(false);
  };

  const applyViewMode = (mode: ViewMode): void => {
    const nextPreset = VIEW_MODE_PRESETS[mode];

    setViewMode(mode);
    setBackgroundMode(nextPreset.backgroundMode);
    setBodyRenderMode(nextPreset.bodyRenderMode);
    setLabelDensity(nextPreset.labelDensity);
    setOrbitVisibility(nextPreset.orbitVisibility);
    setRegionDisplayMode(nextPreset.regionDisplayMode);
    setScaleMode(nextPreset.scaleMode);
    setEducationalMode(mode === "educational");
    setScientificMode(mode === "scientific");
  };

  const clearMobileHudTimers = (): void => {
    if (mobileHudDimTimerRef.current !== null) {
      window.clearTimeout(mobileHudDimTimerRef.current);
      mobileHudDimTimerRef.current = null;
    }

    if (mobileHudIdleTimerRef.current !== null) {
      window.clearTimeout(mobileHudIdleTimerRef.current);
      mobileHudIdleTimerRef.current = null;
    }
  };

  const scheduleMobileHudMinimize = (delayMs = 3600): void => {
    if (isMobile) {
      return;
    }

    if (mobileHudIdleTimerRef.current !== null) {
      window.clearTimeout(mobileHudIdleTimerRef.current);
    }

    mobileHudIdleTimerRef.current = window.setTimeout(() => {
      setMobileHudState("minimized");
      mobileHudIdleTimerRef.current = null;
    }, delayMs);
  };

  const revealMobileHud = (delayMs = 4200): void => {
    clearMobileHudTimers();
    setMobileHudState("visible");
    scheduleMobileHudMinimize(delayMs);
  };

  const handleSceneInteraction = (): void => {
    if (isMobile) {
      return;
    }

    clearMobileHudTimers();
    setMobileHudState((currentState) =>
      currentState === "hidden" || currentState === "minimized" ? "visible" : "dimmed"
    );
    setMobileSheetState((currentState) => (currentState === "expanded" ? "compact" : currentState));

    mobileHudDimTimerRef.current = window.setTimeout(() => {
      setMobileHudState("visible");
      mobileHudDimTimerRef.current = null;
      scheduleMobileHudMinimize(2200);
    }, 900);
  };

  const hideMobileUi = (): void => {
    clearMobileHudTimers();
    setMobileSheetState("hidden");
    setMobileHudState("hidden");
  };

  useEffect(() => {
    const nextTimeMs = toSimulationTimeMs(sceneState.simulationTime);

    simulationClockRef.current.currentTimeMs = nextTimeMs;
    simulationClockRef.current.orbitalElapsedSeconds = toOrbitalElapsedSeconds(nextTimeMs);
    simulationClockRef.current.revision += 1;
  }, [sceneState.simulationTime]);

  useEffect(() => {
    simulationClockRef.current.isPlaying = isPlaying;
    simulationClockRef.current.mode = sceneState.mode;
    simulationClockRef.current.timeScale = sceneState.speedMultiplier;
    simulationClockRef.current.timeDirection = timeDirection;
  }, [isPlaying, sceneState.mode, sceneState.speedMultiplier, timeDirection]);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    fetchScene(initialSceneStateRef.current, controller.signal)
      .then((nextScene) => {
        setScene(nextScene);
        setError(null);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setError(error instanceof Error ? error.message : "Unable to load scene");
      })
      .finally(() => {
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [setError, setLoading, setScene]);

  useEffect(() => {
    const mediaQueryList = window.matchMedia(MOBILE_QUERY);
    const handleChange = (event: MediaQueryListEvent): void => {
      setIsMobile(event.matches);
      setMobileSheetState("hidden");
      setMobileHudState("visible");
    };

    setIsMobile(mediaQueryList.matches);
    mediaQueryList.addEventListener("change", handleChange);

    return () => {
      mediaQueryList.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    scheduleMobileHudMinimize(4800);

    return () => {
      clearMobileHudTimers();
    };
  }, [isMobile]);

  useEffect(() => {
    const noticeTimerId = window.setTimeout(
      () => {
        setShowSimulationNotice(false);
      },
      isMobile ? MOBILE_SIMULATION_NOTICE_AUTO_HIDE_MS : SIMULATION_NOTICE_AUTO_HIDE_MS
    );

    return () => {
      window.clearTimeout(noticeTimerId);
    };
  }, [isMobile]);

  useEffect(() => {
    if (mobileSheetState !== "hidden") {
      revealMobileHud(5200);
    }
  }, [mobileSheetState]);

  useEffect(() => {
    if (!viewModePreset.showNeoObjects && mobileCatalogFilter === "asteroid") {
      setMobileCatalogFilter("all");
    }
  }, [mobileCatalogFilter, viewModePreset.showNeoObjects]);

  return (
    <main className={isDesktopMenuCollapsed ? "app-shell side-panel-collapsed" : "app-shell"}>
      <section
        className="scene-stage"
        aria-label="Ymir 3D scene"
        onPointerDown={handleSceneInteraction}
      >
        <SceneViewport
          clockRef={simulationClockRef}
          onSelectBody={handleSelectBody}
          onSelectObject={handleSelectObject}
          orbitVisibility={orbitVisibility}
          objects={presentedObjects}
          selectedBodyId={selectedBodyId}
          selectedObjectId={selectedObjectId}
          showOrbits={sceneState.showOrbits}
          simulationTime={sceneState.simulationTime}
          scaleMode={scaleMode}
          followSelection={followSelection}
          labelDensity={labelDensity}
          backgroundMode={backgroundMode}
          bodyRenderMode={bodyRenderMode}
          regionDisplayMode={regionDisplayMode}
          viewMode={viewMode}
          zoomedIn={zoomedIn}
          zoomRequestId={zoomRequestId}
        />
        {!isMobile && isDesktopMenuCollapsed ? (
          <button
            className="desktop-panel-toggle"
            onClick={() => {
              setIsDesktopMenuCollapsed(false);
            }}
            type="button"
          >
            Menu
          </button>
        ) : null}
        {focusTarget === null ? null : (
          <FocusCard
            expandRequestId={focusExpandRequestId}
            following={followSelection}
            mobile={isMobile}
            onClose={clearSelection}
            onFollow={() => {
              setFollowSelection((value) => !value);
            }}
            onZoom={() => {
              setZoomedIn((value) => !value);
              setZoomRequestId((value) => value + 1);
            }}
            target={focusTarget}
            zoomedIn={zoomedIn}
          />
        )}
        {noNeoDataAvailable ? (
          <aside className="scene-empty-state" aria-live="polite">
            <strong>No NEO data available</strong>
            <span>NASA NeoWs returned zero near-Earth objects for this scene window.</span>
          </aside>
        ) : null}
        {showSimulationNotice ? (
          <aside className="simulation-notice" aria-live="polite">
            <strong>Animacao simulada</strong>
            <span>
              {isMobile
                ? "Simulation, Play e 100x. Use Realtime para tempo real."
                : "A cena iniciou em Simulation, Play e 100x. Para uma visao em tempo real, clique em Realtime."}
            </span>
            <button
              aria-label="Fechar aviso de simulacao"
              onClick={() => {
                setShowSimulationNotice(false);
              }}
              type="button"
            >
              Fechar
            </button>
          </aside>
        ) : null}
        {!isMobile && isTimelineCollapsed ? (
          <button
            className="timeline-toggle"
            onClick={() => {
              setIsTimelineCollapsed(false);
            }}
            type="button"
          >
            Time
          </button>
        ) : null}
        {!isMobile && !isTimelineCollapsed ? (
          <TimelineControls
            clockRef={simulationClockRef}
            isPlaying={isPlaying}
            onMinimize={() => {
              setIsTimelineCollapsed(true);
            }}
            state={sceneState}
            timeDirection={timeDirection}
            timeOffsetHours={timeOffsetHours}
          />
        ) : null}
        <div
          className={mobileHudClassNames[mobileHudState]}
          aria-label="Mobile scene controls"
          onFocus={() => {
            revealMobileHud();
          }}
          onPointerDown={(event) => {
            event.stopPropagation();
            revealMobileHud();
          }}
        >
          <button
            className="mobile-hud-button primary"
            onClick={() => {
              setIsPlaying(!isPlaying);
              setMode("simulation");
              revealMobileHud();
            }}
            type="button"
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            className="mobile-hud-button"
            onClick={() => {
              setSpeedMultiplier(nextSpeedMultiplier(sceneState.speedMultiplier));
              setMode("simulation");
              revealMobileHud();
            }}
            type="button"
          >
            {sceneState.speedMultiplier.toLocaleString("en-US")}x
          </button>
          <button
            className="mobile-hud-pill"
            onClick={() => {
              setMobileSheetState("compact");
              revealMobileHud();
            }}
            type="button"
            aria-label={isLoading || scene === null ? "Objects loading" : "Visible objects"}
          >
            {mobileObjectCountLabel}
          </button>
          <button
            className="mobile-hud-button"
            onClick={() => {
              setMobileSheetState((currentState) =>
                currentState === "hidden" ? "compact" : "hidden"
              );
              revealMobileHud();
            }}
            type="button"
          >
            Menu
          </button>
          <button className="mobile-hud-button quiet" onClick={hideMobileUi} type="button">
            Hide
          </button>
        </div>
        <span className="mobile-build-stamp" aria-label={MOBILE_BUILD_STAMP}>
          {MOBILE_BUILD_STAMP}
        </span>
        <StatusBar
          clockRef={simulationClockRef}
          errorMessage={errorMessage}
          generatedAt={scene?.generatedAt ?? null}
          isLoading={isLoading}
          mode={sceneState.mode}
          objectCount={visibleSceneObjectCount}
          simulationTime={sceneState.simulationTime}
          totalObjectCount={totalSceneObjectCount}
          timeScale={sceneState.speedMultiplier}
        />
      </section>
      {isMobile ? (
        <>
          <div
            className={
              mobileSheetState === "expanded"
                ? "mobile-sheet-backdrop open"
                : "mobile-sheet-backdrop"
            }
            onClick={() => {
              setMobileSheetState("hidden");
            }}
          />
          <div className={mobileSheetClassNames[mobileSheetState]} ref={mobileSheetRef}>
            <button
              aria-label="Toggle advanced controls"
              className="mobile-sheet-handle"
              onClick={() => {
                setMobileSheetState((currentState) =>
                  currentState === "expanded" ? "compact" : "expanded"
                );
              }}
              type="button"
            >
              <span />
              <strong>
                {mobileSheetState === "expanded" ? "Full controls" : "Quick controls"}
              </strong>
            </button>
            <button
              className="mobile-sheet-close"
              onClick={() => {
                setMobileSheetState("hidden");
              }}
              type="button"
            >
              Close
            </button>
            <div className="mobile-advanced-controls">
              {mobileSheetState === "compact" ? (
                <section className="mobile-sheet-section mobile-sheet-summary">
                  <div>
                    <span>Time</span>
                    <strong>
                      {sceneState.mode} · {sceneState.speedMultiplier.toLocaleString("en-US")}x
                    </strong>
                  </div>
                  <div>
                    <span>Objects</span>
                    <strong>{mobileObjectCountLabel}</strong>
                  </div>
                  <div className="mobile-compact-actions">
                    <button
                      className="control-button"
                      onClick={() => {
                        setIsPlaying(!isPlaying);
                        setMode("simulation");
                      }}
                      type="button"
                    >
                      {isPlaying ? "Pause" : "Play"}
                    </button>
                    <button
                      className={
                        timeDirection < 0 && isPlaying ? "control-button active" : "control-button"
                      }
                      onClick={() => {
                        setTimeDirection(timeDirection < 0 ? 1 : -1);
                        setIsPlaying(true);
                        setMode("simulation");
                      }}
                      type="button"
                    >
                      Reverse
                    </button>
                    <button
                      className="control-button"
                      onClick={() => {
                        setMobileSheetState("expanded");
                      }}
                      type="button"
                    >
                      More
                    </button>
                  </div>
                  {focusTarget === null ? (
                    <p className="muted-text">Select an object or open the catalog for details.</p>
                  ) : (
                    <div className="mobile-selected-summary">
                      <span>Selected</span>
                      <strong>{selectedBody?.name ?? selectedObject?.label}</strong>
                      <button
                        className="control-button"
                        onClick={() => {
                          setFocusExpandRequestId((value) => value + 1);
                          setMobileSheetState("hidden");
                        }}
                        type="button"
                      >
                        More Info
                      </button>
                    </div>
                  )}
                </section>
              ) : (
                <>
                  <section className="mobile-sheet-section" aria-label="Mobile time controls">
                    <h2>Time</h2>
                    <TimelineControls
                      className="timeline-panel mobile-timeline-panel"
                      clockRef={simulationClockRef}
                      idPrefix="mobile-simulation"
                      isPlaying={isPlaying}
                      state={sceneState}
                      timeDirection={timeDirection}
                      timeOffsetHours={timeOffsetHours}
                    />
                  </section>
                  <section className="mobile-sheet-section" aria-label="Mobile scene controls">
                    <h2>Scene</h2>
                    <div className="mobile-control-group">
                      <span>View Mode</span>
                      <div className="mobile-chip-row">
                        {VIEW_MODE_OPTIONS.map((mode) => (
                          <button
                            className={viewMode === mode ? "filter-chip active" : "filter-chip"}
                            key={mode}
                            onClick={() => {
                              applyViewMode(mode);
                            }}
                            type="button"
                          >
                            {VIEW_MODE_PRESETS[mode].label}
                          </button>
                        ))}
                      </div>
                      <p className="mode-note">{VIEW_MODE_PRESETS[viewMode].description}</p>
                    </div>
                    {viewModePreset.showEducationalHints ? (
                      <p className="mode-note">
                        AU means Astronomical Unit. 1 AU is about the average Earth-Sun distance:
                        149.6 million km.
                      </p>
                    ) : null}
                    <details className="advanced-settings">
                      <summary>Advanced Settings</summary>
                      <div className="mobile-control-group">
                        <span>Background</span>
                        <button
                          className="filter-chip active"
                          onClick={() => {
                            setBackgroundMode((currentMode) =>
                              currentMode === "galactic"
                                ? "grid"
                                : currentMode === "grid"
                                  ? "realistic"
                                  : currentMode === "realistic"
                                    ? "none"
                                    : "galactic"
                            );
                          }}
                          type="button"
                        >
                          {backgroundMode}
                        </button>
                      </div>
                      <div className="mobile-control-group">
                        <span>Body Style</span>
                        <button
                          className="filter-chip active"
                          onClick={() => {
                            setBodyRenderMode((currentMode) =>
                              currentMode === "realistic"
                                ? "simplified"
                                : currentMode === "simplified"
                                  ? "wireframe"
                                  : currentMode === "wireframe"
                                    ? "blueprint"
                                    : "realistic"
                            );
                          }}
                          type="button"
                        >
                          {bodyRenderMode}
                        </button>
                      </div>
                      <div className="mobile-control-group">
                        <span>Scale Mode</span>
                        <div className="mobile-chip-row">
                          {(["cognitive", "compressed", "logarithmic", "realistic"] as const).map(
                            (mode) => (
                              <button
                                className={
                                  scaleMode === mode ? "filter-chip active" : "filter-chip"
                                }
                                key={mode}
                                onClick={() => {
                                  setScaleMode(mode);
                                }}
                                type="button"
                              >
                                {mode === "cognitive"
                                  ? "Readable"
                                  : mode === "compressed"
                                    ? "Compressed"
                                    : mode === "logarithmic"
                                      ? "Log"
                                      : "Realistic"}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                      <div className="mobile-chip-row">
                        <button
                          className={labelDensity === "all" ? "filter-chip active" : "filter-chip"}
                          onClick={() => {
                            setLabelDensity(labelDensity === "essential" ? "all" : "essential");
                          }}
                          type="button"
                        >
                          Labels
                        </button>
                        <button
                          className={sceneState.showOrbits ? "filter-chip active" : "filter-chip"}
                          onClick={() => {
                            setShowOrbits(!sceneState.showOrbits);
                          }}
                          type="button"
                        >
                          Orbits
                        </button>
                        <button
                          className={
                            regionDisplayMode === "highlight" ? "filter-chip active" : "filter-chip"
                          }
                          onClick={() => {
                            setRegionDisplayMode((currentMode) =>
                              currentMode === "visible"
                                ? "highlight"
                                : currentMode === "highlight"
                                  ? "hidden"
                                  : "visible"
                            );
                          }}
                          type="button"
                        >
                          Regions: {regionDisplayMode}
                        </button>
                      </div>
                    </details>
                  </section>
                  {viewModePreset.showAdvancedFilters ? (
                    <section className="mobile-sheet-section" aria-label="Mobile filters">
                      <h2>Filters</h2>
                      <div className="mobile-chip-row">
                        {riskOptions.map((risk) => (
                          <button
                            className={
                              sceneState.riskFilter.includes(risk)
                                ? "filter-chip active"
                                : "filter-chip"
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
                      <div className="mobile-filter-grid">
                        <label>
                          <span>Earth close approach distance</span>
                          <select
                            onChange={(event) => {
                              const value = event.currentTarget.value;
                              setMaxDistanceAu(value === "all" ? null : Number(value));
                            }}
                            value={
                              sceneState.maxDistanceAu === null
                                ? "all"
                                : String(sceneState.maxDistanceAu)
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
                          <span>Search</span>
                          <input
                            onChange={(event) => {
                              setSearchQuery(event.currentTarget.value);
                            }}
                            type="search"
                            value={sceneState.searchQuery}
                          />
                        </label>
                      </div>
                    </section>
                  ) : null}
                  <section className="mobile-sheet-section" aria-label="Mobile catalog">
                    <h2>Catalog</h2>
                    <div className="mobile-chip-row">
                      {availableMobileCatalogFilters.map((filter) => (
                        <button
                          className={
                            mobileCatalogFilter === filter.value
                              ? "filter-chip active"
                              : "filter-chip"
                          }
                          key={filter.value}
                          onClick={() => {
                            setMobileCatalogFilter(filter.value);
                          }}
                          type="button"
                        >
                          {filter.label}
                        </button>
                      ))}
                    </div>
                    <div className="mobile-catalog-list">
                      {showMobileBodies
                        ? visibleMobileBodies.map((body) => (
                            <button
                              aria-label={`Select ${body.name}`}
                              className={
                                body.id === selectedBody?.id ? "object-row selected" : "object-row"
                              }
                              key={body.id}
                              onClick={() => {
                                handleSelectBody(body.id);
                                setMobileSheetState("hidden");
                              }}
                              type="button"
                            >
                              <span
                                className="swatch"
                                style={{ backgroundColor: body.displayColor }}
                              />
                              <span>{body.name}</span>
                              <strong className="object-kind">{body.type}</strong>
                            </button>
                          ))
                        : null}
                      {showMobileObjects
                        ? presentedObjects.map((sceneObject) => (
                            <button
                              aria-label={`Select ${sceneObject.label}`}
                              className={
                                sceneObject.id === selectedObject?.id
                                  ? "object-row selected"
                                  : "object-row"
                              }
                              key={sceneObject.id}
                              onClick={() => {
                                handleSelectObject(sceneObject.id);
                                setMobileSheetState("hidden");
                              }}
                              type="button"
                            >
                              <span
                                className="swatch"
                                style={{ backgroundColor: sceneObject.visual.color }}
                              />
                              <span>{sceneObject.label}</span>
                              <strong className={`risk-badge risk-${sceneObject.riskLevel}`}>
                                {sceneObject.riskLevel}
                              </strong>
                            </button>
                          ))
                        : null}
                    </div>
                  </section>
                  <section className="mobile-sheet-section" aria-label="Mobile selected object">
                    <h2>Selected Object</h2>
                    {focusTarget === null ? (
                      <p className="muted-text">No object selected.</p>
                    ) : (
                      <div className="mobile-selected-card">
                        <strong>{selectedBody?.name ?? selectedObject?.label}</strong>
                        <span>
                          {selectedBody?.type ?? selectedObject?.riskLevel ?? "Near-Earth object"}
                        </span>
                        <div className="mobile-compact-actions">
                          <button
                            className="control-button"
                            onClick={() => {
                              setFocusExpandRequestId((value) => value + 1);
                              setMobileSheetState("hidden");
                            }}
                            type="button"
                          >
                            More Info
                          </button>
                          <button
                            className={followSelection ? "control-button active" : "control-button"}
                            onClick={() => {
                              setFollowSelection((value) => !value);
                              setMobileSheetState("hidden");
                            }}
                            type="button"
                          >
                            Follow
                          </button>
                          <button className="control-button" onClick={clearSelection} type="button">
                            Clear
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="side-panel-shell">
          <SidePanel
            bodies={REFERENCE_BODIES}
            errorMessage={errorMessage}
            isLoading={isLoading}
            onClearSelection={clearSelection}
            onSelectBody={handleSelectBody}
            onSelectObject={handleSelectObject}
            objects={presentedObjects}
            labelDensity={labelDensity}
            backgroundMode={backgroundMode}
            bodyRenderMode={bodyRenderMode}
            orbitVisibility={orbitVisibility}
            regionDisplayMode={regionDisplayMode}
            sceneState={sceneState}
            scaleMode={scaleMode}
            setLabelDensity={setLabelDensity}
            setBackgroundMode={(mode) => {
              setBackgroundMode(mode);
            }}
            setBodyRenderMode={(mode) => {
              setBodyRenderMode(mode);
            }}
            setOrbitVisibility={(visibility) => {
              setOrbitVisibility(visibility);
            }}
            setRegionDisplayMode={(mode) => {
              setRegionDisplayMode(mode);
            }}
            setScaleMode={(mode) => {
              setScaleMode(mode);
            }}
            setViewMode={applyViewMode}
            viewMode={viewMode}
            onRequestCollapse={() => {
              setIsDesktopMenuCollapsed(true);
            }}
            selectedBody={selectedBody}
            selectedObject={selectedObject}
          />
        </div>
      )}
    </main>
  );
}
