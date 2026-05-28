import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX, PointerEvent } from "react";

import { fetchScene } from "../api/scene.js";
import { selectSelectedObject, selectVisibleObjects, useSceneStore } from "../store/scene-store.js";
import { FocusCard } from "./FocusCard.js";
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

type FocusSelection =
  | {
      readonly id: ReferenceBodyId;
      readonly kind: "body";
    }
  | {
      readonly id: string;
      readonly kind: "object";
    };

type MobileSheetState = "hidden" | "compact" | "expanded";
type MobileHudState = "visible" | "dimmed" | "minimized";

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
  minimized: "mobile-hud minimized",
  visible: "mobile-hud"
};

export function App(): JSX.Element {
  const [focusSelection, setFocusSelection] = useState<FocusSelection | null>(null);
  const [followSelection, setFollowSelection] = useState(false);
  const [mobileHudState, setMobileHudState] = useState<MobileHudState>("visible");
  const [mobileSheetState, setMobileSheetState] = useState<MobileSheetState>("hidden");
  const [labelDensity, setLabelDensity] = useState<LabelDensity>("essential");
  const [scaleMode, setScaleMode] = useState<SolarScaleMode>("cognitive");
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
    orbitalElapsedSeconds: toOrbitalElapsedSeconds(toSimulationTimeMs(new Date().toISOString())),
    revision: 0,
    scaledDeltaSeconds: 0,
    isPlaying: false,
    mode: "realtime",
    timeScale: 1
  });
  const errorMessage = useSceneStore((state) => state.errorMessage);
  const educationalMode = useSceneStore((state) => state.educationalMode);
  const isPlaying = useSceneStore((state) => state.isPlaying);
  const isLoading = useSceneStore((state) => state.isLoading);
  const scene = useSceneStore((state) => state.scene);
  const scientificMode = useSceneStore((state) => state.scientificMode);
  const sceneState = useSceneStore((state) => state.state);
  const timeOffsetHours = useSceneStore((state) => state.timeOffsetHours);
  const setError = useSceneStore((state) => state.setError);
  const setLoading = useSceneStore((state) => state.setLoading);
  const setIsPlaying = useSceneStore((state) => state.setIsPlaying);
  const setMode = useSceneStore((state) => state.setMode);
  const setScene = useSceneStore((state) => state.setScene);
  const selectObject = useSceneStore((state) => state.selectObject);
  const setSpeedMultiplier = useSceneStore((state) => state.setSpeedMultiplier);
  const visibleObjects = useMemo(
    () => selectVisibleObjects(scene, sceneState),
    [scene, sceneState]
  );
  const selectedObject =
    visibleObjects.find((sceneObject) => sceneObject.id === sceneState.selectedObjectId) ??
    selectSelectedObject(scene, sceneState.selectedObjectId);
  const selectedBody =
    focusSelection?.kind === "body"
      ? REFERENCE_BODIES.find((body) => body.id === focusSelection.id) ?? null
      : null;
  const focusTarget =
    focusSelection?.kind === "body" && selectedBody !== null
      ? { body: selectedBody, kind: "body" as const }
      : selectedObject !== null && focusSelection?.kind === "object"
        ? { kind: "object" as const, object: selectedObject }
        : null;

  const handleSelectBody = (bodyId: ReferenceBodyId): void => {
    selectObject(null);
    setFocusSelection({ id: bodyId, kind: "body" });
    setFollowSelection(false);
    setZoomedIn(false);
  };

  const handleSelectObject = (objectId: string): void => {
    selectObject(objectId);
    setFocusSelection({ id: objectId, kind: "object" });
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
    setMobileHudState((currentState) => (currentState === "minimized" ? "visible" : "dimmed"));
    setMobileSheetState((currentState) => (currentState === "expanded" ? "compact" : currentState));

    mobileHudDimTimerRef.current = window.setTimeout(() => {
      setMobileHudState("visible");
      mobileHudDimTimerRef.current = null;
      scheduleMobileHudMinimize(2200);
    }, 900);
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
  }, [isPlaying, sceneState.mode, sceneState.speedMultiplier]);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    fetchScene(sceneState, controller.signal)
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
  }, [
    sceneState.mode,
    sceneState.selectedObjectId,
    sceneState.showOrbits,
    sceneState.simulationTime,
    sceneState.speedMultiplier,
    setError,
    setLoading,
    setScene
  ]);

  useEffect(() => {
    scheduleMobileHudMinimize(4800);

    return () => {
      clearMobileHudTimers();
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
          objects={visibleObjects}
          selectedBodyId={focusSelection?.kind === "body" ? focusSelection.id : null}
          selectedObjectId={sceneState.selectedObjectId}
          showOrbits={sceneState.showOrbits}
          simulationTime={sceneState.simulationTime}
          scaleMode={scaleMode}
          followSelection={followSelection}
          labelDensity={labelDensity}
          zoomedIn={zoomedIn}
        />
        {focusTarget === null ? null : (
          <FocusCard
            following={followSelection}
            onClose={() => {
              setFocusSelection(null);
              selectObject(null);
              setFollowSelection(false);
              setZoomedIn(false);
            }}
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
        <TimelineControls
          clockRef={simulationClockRef}
          isPlaying={isPlaying}
          state={sceneState}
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
                  ? 100
                  : sceneState.speedMultiplier === 100
                    ? 10_000
                    : 1;
              setSpeedMultiplier(nextSpeed);
              setMode("simulation");
              revealMobileHud();
            }}
            type="button"
          >
            {sceneState.speedMultiplier.toLocaleString("en-US")}x
          </button>
          <span className="mobile-hud-pill">
            {visibleObjects.length}/{scene?.objects.length ?? 0}
          </span>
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
          mobileSheetState === "expanded"
            ? "mobile-sheet-backdrop open"
            : "mobile-sheet-backdrop"
        }
        onClick={() => {
          setMobileSheetState("compact");
        }}
      />
      <div
        className={mobileSheetClassNames[mobileSheetState]}
        ref={mobileSheetRef}
      >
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
        <div className="mobile-advanced-controls">
          <TimelineControls
            className="timeline-panel mobile-timeline-panel"
            clockRef={simulationClockRef}
            idPrefix="mobile-simulation"
            isPlaying={isPlaying}
            state={sceneState}
            timeOffsetHours={timeOffsetHours}
          />
        </div>
        <SidePanel
          bodies={REFERENCE_BODIES}
          errorMessage={errorMessage}
          educationalMode={educationalMode}
          isLoading={isLoading}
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
          sceneState={sceneState}
          scaleMode={scaleMode}
          scientificMode={scientificMode}
          setLabelDensity={setLabelDensity}
          setScaleMode={setScaleMode}
          selectedBody={selectedBody}
          selectedObject={selectedObject}
        />
      </div>
    </main>
  );
}
