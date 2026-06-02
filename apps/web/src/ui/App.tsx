import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX, PointerEvent } from "react";

import { fetchScene } from "../api/scene.js";
import { selectSelectedObject, selectVisibleObjects, useSceneStore } from "../store/scene-store.js";
import { FocusCard } from "./FocusCard.js";
import type { OrbitVisibility } from "./orbit-visibility.js";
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

interface MobileSheetDragState {
  readonly startState: MobileSheetState;
  active: boolean;
  lastY: number;
  startY: number;
}

const mobileSheetClassNames: Record<MobileSheetState, string> = {
  compact: "side-panel-shell compact",
  expanded: "side-panel-shell expanded",
  hidden: "side-panel-shell hidden"
};

const mobileHudClassNames: Record<MobileHudState, string> = {
  dimmed: "mobile-hud dimmed",
  hidden: "mobile-hud hidden",
  minimized: "mobile-hud minimized",
  visible: "mobile-hud"
};

export function App(): JSX.Element {
  const [followSelection, setFollowSelection] = useState(false);
  const [mobileHudState, setMobileHudState] = useState<MobileHudState>("visible");
  const [mobileSheetState, setMobileSheetState] = useState<MobileSheetState>("hidden");
  const [labelDensity, setLabelDensity] = useState<LabelDensity>("essential");
  const [orbitVisibility, setOrbitVisibility] = useState<OrbitVisibility>("medium");
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>("galactic");
  const [scaleMode, setScaleMode] = useState<SolarScaleMode>("cognitive");
  const [showSimulationNotice, setShowSimulationNotice] = useState(true);
  const [zoomedIn, setZoomedIn] = useState(false);
  const mobileHudDimTimerRef = useRef<number | null>(null);
  const mobileHudIdleTimerRef = useRef<number | null>(null);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);
  const mobileSheetDragRef = useRef<MobileSheetDragState>({
    active: false,
    lastY: 0,
    startState: "hidden",
    startY: 0
  });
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
  const educationalMode = useSceneStore((state) => state.educationalMode);
  const isPlaying = useSceneStore((state) => state.isPlaying);
  const isLoading = useSceneStore((state) => state.isLoading);
  const scene = useSceneStore((state) => state.scene);
  const scientificMode = useSceneStore((state) => state.scientificMode);
  const selection = useSceneStore((state) => state.selection);
  const sceneState = useSceneStore((state) => state.state);
  const initialSceneStateRef = useRef(sceneState);
  const timeDirection = useSceneStore((state) => state.timeDirection);
  const timeOffsetHours = useSceneStore((state) => state.timeOffsetHours);
  const setError = useSceneStore((state) => state.setError);
  const setLoading = useSceneStore((state) => state.setLoading);
  const setIsPlaying = useSceneStore((state) => state.setIsPlaying);
  const setMode = useSceneStore((state) => state.setMode);
  const setScene = useSceneStore((state) => state.setScene);
  const clearStoreSelection = useSceneStore((state) => state.clearSelection);
  const setSelection = useSceneStore((state) => state.setSelection);
  const setSpeedMultiplier = useSceneStore((state) => state.setSpeedMultiplier);
  const visibleObjects = useMemo(
    () => selectVisibleObjects(scene, sceneState),
    [scene, sceneState]
  );
  const selectedObjectId = selection?.type === "neo" ? selection.id : null;
  const selectedObject =
    visibleObjects.find((sceneObject) => sceneObject.id === selectedObjectId) ??
    selectSelectedObject(scene, selectedObjectId);
  const selectedBody =
    selection?.type === "body"
      ? (REFERENCE_BODIES.find((body) => body.id === selection.id) ?? null)
      : null;
  const noNeoDataAvailable =
    scene !== null && scene.objects.length === 0 && scene.apiStatus.feedStatus === "empty";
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

  const resetMobileSheetTransform = (): void => {
    const sheet = mobileSheetRef.current;

    if (sheet === null) {
      return;
    }

    sheet.style.transform = "";
    sheet.classList.remove("dragging");
  };

  const getMobileSheetTranslateY = (state: MobileSheetState): number => {
    const sheet = mobileSheetRef.current;

    if (sheet === null) {
      return 0;
    }

    const sheetHeight = sheet.getBoundingClientRect().height;
    const compactHeight = 176;

    if (state === "expanded") {
      return 0;
    }

    if (state === "compact") {
      return Math.max(0, sheetHeight - compactHeight);
    }

    return sheetHeight + 24;
  };

  const handleMobileSheetPointerDown = (event: PointerEvent<HTMLButtonElement>): void => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const sheet = mobileSheetRef.current;

    if (sheet === null) {
      return;
    }

    mobileSheetDragRef.current = {
      active: true,
      lastY: event.clientY,
      startState: mobileSheetState,
      startY: event.clientY
    };
    sheet.classList.add("dragging");
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleMobileSheetPointerMove = (event: PointerEvent<HTMLButtonElement>): void => {
    const dragState = mobileSheetDragRef.current;
    const sheet = mobileSheetRef.current;

    if (!dragState.active || sheet === null) {
      return;
    }

    const baseTranslateY = getMobileSheetTranslateY(dragState.startState);
    const deltaY = event.clientY - dragState.startY;
    const nextTranslateY = Math.max(0, baseTranslateY + deltaY);

    dragState.lastY = event.clientY;
    sheet.style.transform = `translateY(${nextTranslateY}px)`;
  };

  const handleMobileSheetPointerUp = (event: PointerEvent<HTMLButtonElement>): void => {
    const dragState = mobileSheetDragRef.current;

    if (!dragState.active) {
      return;
    }

    const deltaY = dragState.lastY - dragState.startY;
    const absoluteDeltaY = Math.abs(deltaY);

    mobileSheetDragRef.current.active = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resetMobileSheetTransform();

    if (absoluteDeltaY < 18) {
      setMobileSheetState((currentState) => (currentState === "expanded" ? "compact" : "expanded"));
      return;
    }

    if (deltaY < -56) {
      setMobileSheetState("expanded");
      return;
    }

    if (deltaY > 190) {
      setMobileSheetState("hidden");
      return;
    }

    if (deltaY > 56) {
      setMobileSheetState("compact");
    }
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
    scheduleMobileHudMinimize(4800);

    return () => {
      clearMobileHudTimers();
    };
  }, []);

  useEffect(() => {
    const noticeTimerId = window.setTimeout(() => {
      setShowSimulationNotice(false);
    }, 9000);

    return () => {
      window.clearTimeout(noticeTimerId);
    };
  }, []);

  useEffect(() => {
    if (mobileSheetState !== "hidden") {
      revealMobileHud(5200);
    }
  }, [mobileSheetState]);

  return (
    <main className="app-shell">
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
          objects={visibleObjects}
          selectedBodyId={selectedBodyId}
          selectedObjectId={selectedObjectId}
          showOrbits={sceneState.showOrbits}
          simulationTime={sceneState.simulationTime}
          scaleMode={scaleMode}
          followSelection={followSelection}
          labelDensity={labelDensity}
          backgroundMode={backgroundMode}
          zoomedIn={zoomedIn}
        />
        {focusTarget === null ? null : (
          <FocusCard
            following={followSelection}
            onClose={clearSelection}
            onFollow={() => {
              setFollowSelection((value) => !value);
            }}
            onZoom={() => {
              setZoomedIn((value) => !value);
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
              A cena iniciou em Simulation, Play e 100x. Para uma visao em tempo real, clique em
              Realtime.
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
        <TimelineControls
          clockRef={simulationClockRef}
          isPlaying={isPlaying}
          state={sceneState}
          timeDirection={timeDirection}
          timeOffsetHours={timeOffsetHours}
        />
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
              const nextSpeed =
                sceneState.speedMultiplier === 1
                  ? 10
                  : sceneState.speedMultiplier === 10
                    ? 100
                    : sceneState.speedMultiplier === 100
                      ? 1000
                      : 1;
              setSpeedMultiplier(nextSpeed);
              setMode("simulation");
              revealMobileHud();
            }}
            type="button"
          >
            {sceneState.speedMultiplier.toLocaleString("en-US")}x
          </button>
          <button
            className="mobile-hud-pill"
            type="button"
            onClick={() => {
              setMobileSheetState("compact");
              revealMobileHud();
            }}
          >
            {visibleObjects.length}/{scene?.objects.length ?? 0}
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
        </div>
        <StatusBar
          clockRef={simulationClockRef}
          errorMessage={errorMessage}
          generatedAt={scene?.generatedAt ?? null}
          isLoading={isLoading}
          mode={sceneState.mode}
          objectCount={visibleObjects.length}
          simulationTime={sceneState.simulationTime}
          totalObjectCount={scene?.objects.length ?? 0}
          timeScale={sceneState.speedMultiplier}
        />
      </section>
      <div
        className={
          mobileSheetState === "expanded" ? "mobile-sheet-backdrop open" : "mobile-sheet-backdrop"
        }
        onClick={() => {
          setMobileSheetState("compact");
        }}
      />
      <div className={mobileSheetClassNames[mobileSheetState]} ref={mobileSheetRef}>
        <button
          aria-label="Drag simulator controls"
          className="mobile-sheet-handle"
          onPointerCancel={handleMobileSheetPointerUp}
          onPointerDown={handleMobileSheetPointerDown}
          onPointerMove={handleMobileSheetPointerMove}
          onPointerUp={handleMobileSheetPointerUp}
          type="button"
        >
          <span />
          <strong>{mobileSheetState === "expanded" ? "Controls" : "Timeline"}</strong>
        </button>
        <button
          className="mobile-sheet-close"
          onClick={() => {
            setMobileSheetState("hidden");
          }}
          type="button"
        >
          Hide
        </button>
        <button className="mobile-ui-hide" onClick={hideMobileUi} type="button">
          Hide UI
        </button>
        <div className="mobile-advanced-controls">
          <TimelineControls
            className="timeline-panel mobile-timeline-panel"
            clockRef={simulationClockRef}
            idPrefix="mobile-simulation"
            isPlaying={isPlaying}
            state={sceneState}
            timeDirection={timeDirection}
            timeOffsetHours={timeOffsetHours}
          />
          <section className="mobile-debug-info" aria-label="Scene debug information">
            <span>
              {noNeoDataAvailable
                ? "No NEO data available"
                : (errorMessage ?? (isLoading ? "Loading" : "Live"))}
            </span>
            <span>
              {visibleObjects.length}/{scene?.objects.length ?? 0} objects
            </span>
            <span>{sceneState.mode}</span>
            <span>{sceneState.speedMultiplier.toLocaleString("en-US")}x</span>
            <time dateTime={sceneState.simulationTime}>{sceneState.simulationTime}</time>
            <time dateTime={scene?.generatedAt ?? undefined}>
              {scene?.generatedAt ?? "pending"}
            </time>
          </section>
        </div>
        <SidePanel
          bodies={REFERENCE_BODIES}
          errorMessage={errorMessage}
          educationalMode={educationalMode}
          isLoading={isLoading}
          onClearSelection={clearSelection}
          onSelectBody={(bodyId) => {
            handleSelectBody(bodyId);
            setMobileSheetState("compact");
          }}
          onSelectObject={(objectId) => {
            handleSelectObject(objectId);
            setMobileSheetState("compact");
          }}
          objects={visibleObjects}
          labelDensity={labelDensity}
          backgroundMode={backgroundMode}
          orbitVisibility={orbitVisibility}
          sceneState={sceneState}
          scaleMode={scaleMode}
          scientificMode={scientificMode}
          setLabelDensity={setLabelDensity}
          setBackgroundMode={setBackgroundMode}
          setOrbitVisibility={setOrbitVisibility}
          setScaleMode={setScaleMode}
          selectedBody={selectedBody}
          selectedObject={selectedObject}
        />
      </div>
    </main>
  );
}
