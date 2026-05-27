import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";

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

export function App(): JSX.Element {
  const [focusSelection, setFocusSelection] = useState<FocusSelection | null>(null);
  const [followSelection, setFollowSelection] = useState(false);
  const [labelDensity, setLabelDensity] = useState<LabelDensity>("essential");
  const [scaleMode, setScaleMode] = useState<SolarScaleMode>("cognitive");
  const [zoomedIn, setZoomedIn] = useState(false);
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
  const setScene = useSceneStore((state) => state.setScene);
  const selectObject = useSceneStore((state) => state.selectObject);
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

  return (
    <main className="app-shell">
      <section className="scene-stage" aria-label="Ymir 3D scene">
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
      <SidePanel
        bodies={REFERENCE_BODIES}
        errorMessage={errorMessage}
        educationalMode={educationalMode}
        isLoading={isLoading}
        onSelectBody={handleSelectBody}
        onSelectObject={handleSelectObject}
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
    </main>
  );
}
