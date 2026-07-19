import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { SceneObject } from "@ymir/domain";
import type { ComponentRef } from "react";
import type { JSX } from "react";
import type { MutableRefObject } from "react";
import { useEffect, useMemo, useRef } from "react";
import { Vector3 } from "three";

import { AsteroidMesh } from "./AsteroidMesh.js";
import { OrbitLine } from "./OrbitLine.js";
import { SceneBackground, type BackgroundMode } from "./SceneBackground.js";
import {
  getReferenceBodyPosition,
  getReferenceBodyPositionAtElapsedSeconds,
  type LabelDensity,
  type ReferenceBodyId,
  type SolarScaleMode,
  SolarSystemReference
} from "./SolarSystemReference.js";
import { getAsteroidPositionAtElapsedDays } from "./asteroid-orbit.js";
import type { OrbitVisibility } from "./orbit-visibility.js";
import type { BodyRenderMode, RegionDisplayMode, ViewMode } from "./scene-style.js";
import { SimulationClock, type SimulationClockRef } from "./simulation-clock.js";

interface SceneViewportProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly objects: readonly SceneObject[];
  readonly onSelectBody: (bodyId: ReferenceBodyId) => void;
  readonly onSelectObject: (objectId: string) => void;
  readonly orbitVisibility: OrbitVisibility;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly selectedObjectId: string | null;
  readonly showOrbits: boolean;
  readonly simulationTime: string;
  readonly scaleMode: SolarScaleMode;
  readonly followSelection: boolean;
  readonly labelDensity: LabelDensity;
  readonly backgroundMode: BackgroundMode;
  readonly bodyRenderMode: BodyRenderMode;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly viewMode: ViewMode;
  readonly zoomedIn: boolean;
  readonly zoomRequestId: number;
}

const CAMERA_CONFIG = {
  fov: 50,
  near: 0.1,
  far: 180,
  position: [0, 12.8, 23.5] as const
};
const CANVAS_DPR: [number, number] = [1, 2];
const GL_CONFIG = {
  antialias: true,
  alpha: false
};
const ORIGIN = [0, 0, 0] as const;
const COOL_LIGHT_POSITION = [8, 6, 10] as const;
const CAMERA_FOLLOW_OFFSET = new Vector3(1.4, 1.1, 2.1);
const CAMERA_ZOOM_OFFSET = CAMERA_FOLLOW_OFFSET.clone().multiplyScalar(0.52);
const CAMERA_HOME = new Vector3(...CAMERA_CONFIG.position);
const lerpFactorFromDelta = (deltaSeconds: number, stiffness: number): number =>
  1 - Math.exp(-stiffness * deltaSeconds);

interface YmirCameraDebugState {
  readonly cameraPosition: readonly [number, number, number];
  readonly cameraTargetDistance: number | null;
  readonly controlsTarget: readonly [number, number, number] | null;
  readonly controlsEnabled: boolean | null;
  readonly controlsEnablePan: boolean | null;
  readonly controlsEnableRotate: boolean | null;
  readonly controlsEnableZoom: boolean | null;
  readonly followEnabled: boolean;
  readonly lastPointerEvent: YmirCameraInputEvent | null;
  readonly lastWheelEvent: YmirCameraInputEvent | null;
  readonly mode: "follow" | "free" | "zoom-transition";
  readonly offsetLength: number | null;
  readonly selectedId: string | null;
  readonly targetWorldPosition: readonly [number, number, number] | null;
  readonly timestamp: number;
  readonly userInteractionActive: boolean;
  readonly zoomedIn: boolean;
}

interface YmirCameraInputEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly deltaY?: number;
  readonly pointerType?: string;
  readonly targetTagName: string | null;
  readonly timestamp: number;
}

declare global {
  interface Window {
    __YMIR_CAMERA_DEBUG__?: YmirCameraDebugState;
    __YMIR_CAMERA_DEBUG_HISTORY__?: YmirCameraDebugState[];
  }
}

interface CameraRigProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly followSelection: boolean;
  readonly focusKey: string | null;
  readonly focusPosition: Vector3 | null;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly selectedObject: SceneObject | null;
  readonly zoomedIn: boolean;
  readonly zoomRequestId: number;
}

function CameraRig({
  clockRef,
  followSelection,
  focusKey,
  focusPosition,
  scaleMode,
  selectedBodyId,
  selectedObject,
  zoomedIn,
  zoomRequestId
}: CameraRigProps): JSX.Element {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const followKeyRef = useRef<string | null>(null);
  const isAnimatingRef = useRef(false);
  const lastFollowTargetRef = useRef<Vector3 | null>(null);
  const lastHistorySampleAtRef = useRef(0);
  const lastPointerEventRef = useRef<YmirCameraInputEvent | null>(null);
  const lastWheelEventRef = useRef<YmirCameraInputEvent | null>(null);
  const registeredControlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const targetRef = useRef(new Vector3(...ORIGIN));
  const cameraTargetRef = useRef(CAMERA_HOME.clone());
  const userInteractionActiveRef = useRef(false);

  const getLiveFocusPosition = (): Vector3 | null => {
    if (selectedBodyId !== null) {
      return getReferenceBodyPositionAtElapsedSeconds(
        selectedBodyId,
        clockRef.current.orbitalElapsedSeconds,
        scaleMode
      );
    }

    if (selectedObject !== null) {
      const position = getAsteroidPositionAtElapsedDays(
        selectedObject,
        clockRef.current.orbitalElapsedSeconds
      );

      return new Vector3(position.x, position.y, position.z);
    }

    return null;
  };

  useEffect(() => {
    if (zoomRequestId === 0) {
      return;
    }

    const zoomFocusPosition = getLiveFocusPosition() ?? focusPosition;
    const nextTarget =
      zoomedIn && zoomFocusPosition !== null ? zoomFocusPosition : new Vector3(...ORIGIN);
    const nextCameraPosition =
      zoomedIn && zoomFocusPosition !== null
        ? zoomFocusPosition.clone().add(CAMERA_ZOOM_OFFSET)
        : CAMERA_HOME.clone();

    targetRef.current = nextTarget;
    cameraTargetRef.current = nextCameraPosition;
    isAnimatingRef.current = true;
  }, [focusPosition, zoomRequestId, zoomedIn]);

  useEffect(() => {
    if (!followSelection) {
      followKeyRef.current = null;
      lastFollowTargetRef.current = null;
    }
  }, [followSelection]);

  useEffect(() => {
    return () => {
      if (import.meta.env.DEV) {
        delete window.__YMIR_CAMERA_DEBUG_HISTORY__;
        delete document.documentElement.dataset.ymirCameraDebug;
        delete document.documentElement.dataset.ymirCameraDebugHistory;
      }
    };
  }, []);

  useFrame(({ camera }) => {
    const deltaLerp = Math.max(clockRef.current.smoothedDeltaSeconds, 1 / 120);
    const controls = controlsRef.current;
    const liveFocusPosition = getLiveFocusPosition();
    const selectedId = selectedBodyId ?? selectedObject?.id ?? null;
    const activeMode: YmirCameraDebugState["mode"] = followSelection
      ? "follow"
      : isAnimatingRef.current
        ? "zoom-transition"
        : "free";

    if (followSelection && controls !== null && liveFocusPosition !== null && focusKey !== null) {
      const previousTarget = lastFollowTargetRef.current;

      if (followKeyRef.current !== focusKey || previousTarget === null) {
        controls.target.copy(liveFocusPosition);
        lastFollowTargetRef.current = liveFocusPosition.clone();
        followKeyRef.current = focusKey;
        isAnimatingRef.current = false;
      } else {
        const targetDelta = liveFocusPosition.clone().sub(previousTarget);
        camera.position.add(targetDelta);
        controls.target.add(targetDelta);
        previousTarget.copy(liveFocusPosition);
      }

      controls.update();
    } else if (isAnimatingRef.current) {
      camera.position.lerp(cameraTargetRef.current, lerpFactorFromDelta(deltaLerp, 4.8));
      controls?.target.lerp(targetRef.current, lerpFactorFromDelta(deltaLerp, 7.2));
      controls?.update();

      if (
        camera.position.distanceTo(cameraTargetRef.current) < 0.04 &&
        (controls?.target.distanceTo(targetRef.current) ?? 0) < 0.04
      ) {
        isAnimatingRef.current = false;
      }
    } else {
      controls?.update();
    }

    if (import.meta.env.DEV) {
      if (controls !== null && registeredControlsRef.current !== controls) {
        registeredControlsRef.current = controls;
        const controlsDomElement = controls.domElement;

        controls.addEventListener("start", () => {
          userInteractionActiveRef.current = true;
        });
        controls.addEventListener("end", () => {
          userInteractionActiveRef.current = false;
        });

        if (controlsDomElement !== undefined) {
          controlsDomElement.addEventListener(
            "pointerdown",
            (event: PointerEvent) => {
              lastPointerEventRef.current = {
                clientX: event.clientX,
                clientY: event.clientY,
                pointerType: event.pointerType,
                targetTagName:
                  event.target instanceof HTMLElement ? event.target.tagName.toLowerCase() : null,
                timestamp: performance.now()
              };
            },
            { passive: true }
          );

          controlsDomElement.addEventListener(
            "wheel",
            (event: WheelEvent) => {
              lastWheelEventRef.current = {
                clientX: event.clientX,
                clientY: event.clientY,
                deltaY: event.deltaY,
                targetTagName:
                  event.target instanceof HTMLElement ? event.target.tagName.toLowerCase() : null,
                timestamp: performance.now()
              };
            },
            { passive: true }
          );
        }
      }

      const controlsTarget = controls?.target ?? null;
      const targetWorldPosition = liveFocusPosition ?? null;
      const offsetLength =
        targetWorldPosition === null ? null : camera.position.distanceTo(targetWorldPosition);
      const timestamp = performance.now();

      const debugState: YmirCameraDebugState = {
        cameraPosition: [camera.position.x, camera.position.y, camera.position.z],
        cameraTargetDistance:
          controlsTarget === null ? null : camera.position.distanceTo(controlsTarget),
        controlsTarget:
          controlsTarget === null ? null : [controlsTarget.x, controlsTarget.y, controlsTarget.z],
        controlsEnabled: controls?.enabled ?? null,
        controlsEnablePan: controls?.enablePan ?? null,
        controlsEnableRotate: controls?.enableRotate ?? null,
        controlsEnableZoom: controls?.enableZoom ?? null,
        followEnabled: followSelection,
        lastPointerEvent: lastPointerEventRef.current,
        lastWheelEvent: lastWheelEventRef.current,
        mode: activeMode,
        offsetLength,
        selectedId,
        targetWorldPosition:
          targetWorldPosition === null
            ? null
            : [targetWorldPosition.x, targetWorldPosition.y, targetWorldPosition.z],
        timestamp,
        userInteractionActive: userInteractionActiveRef.current,
        zoomedIn
      };

      window.__YMIR_CAMERA_DEBUG__ = debugState;
      document.documentElement.dataset.ymirCameraDebug = JSON.stringify(debugState);

      if (timestamp - lastHistorySampleAtRef.current >= 250) {
        const history = window.__YMIR_CAMERA_DEBUG_HISTORY__ ?? [];
        history.push(debugState);
        window.__YMIR_CAMERA_DEBUG_HISTORY__ = history.slice(-240);
        document.documentElement.dataset.ymirCameraDebugHistory = JSON.stringify(
          window.__YMIR_CAMERA_DEBUG_HISTORY__
        );
        lastHistorySampleAtRef.current = timestamp;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      maxDistance={64}
      minDistance={1.2}
      target={ORIGIN}
    />
  );
}

export function SceneViewport({
  clockRef,
  objects,
  onSelectBody,
  onSelectObject,
  orbitVisibility,
  selectedBodyId,
  selectedObjectId,
  showOrbits,
  simulationTime,
  scaleMode,
  followSelection,
  labelDensity,
  backgroundMode,
  bodyRenderMode,
  regionDisplayMode,
  viewMode,
  zoomedIn,
  zoomRequestId
}: SceneViewportProps): JSX.Element {
  const selectedObject = useMemo(
    () => objects.find((sceneObject) => sceneObject.id === selectedObjectId) ?? null,
    [objects, selectedObjectId]
  );
  const focusPosition = useMemo(() => {
    if (selectedBodyId !== null) {
      return getReferenceBodyPosition(selectedBodyId, simulationTime, scaleMode);
    }

    if (selectedObject === null) {
      return null;
    }

    const asteroidPosition = getAsteroidPositionAtElapsedDays(
      selectedObject,
      clockRef.current.orbitalElapsedSeconds
    );

    return new Vector3(asteroidPosition.x, asteroidPosition.y, asteroidPosition.z);
  }, [clockRef, scaleMode, selectedBodyId, selectedObject, simulationTime]);
  const focusKey =
    selectedBodyId !== null
      ? `body:${selectedBodyId}:${scaleMode}`
      : selectedObjectId !== null
        ? `object:${selectedObjectId}`
        : null;

  return (
    <Canvas
      camera={CAMERA_CONFIG}
      dpr={CANVAS_DPR}
      gl={GL_CONFIG}
      onPointerMissed={() => {
        // Intentionally keep the active focus when the user clicks empty space.
      }}
    >
      <SimulationClock clockRef={clockRef} />
      <color attach="background" args={["#05070c"]} />
      <ambientLight intensity={0.22} />
      <hemisphereLight args={["#dbeafe", "#020617", 0.18]} />
      <pointLight color="#fff7d6" decay={1.05} distance={64} intensity={118} position={ORIGIN} />
      <pointLight color="#67e8f9" intensity={2.4} position={COOL_LIGHT_POSITION} />
      <SceneBackground mode={backgroundMode} />
      <SolarSystemReference
        bodyRenderMode={bodyRenderMode}
        clockRef={clockRef}
        labelDensity={labelDensity}
        onSelectBody={onSelectBody}
        orbitVisibility={orbitVisibility}
        regionDisplayMode={regionDisplayMode}
        scaleMode={scaleMode}
        selectedBodyId={selectedBodyId}
        simulationTime={simulationTime}
        viewMode={viewMode}
      />
      {showOrbits
        ? objects.map((sceneObject) => (
            <OrbitLine
              isSelected={sceneObject.id === selectedObjectId}
              key={`orbit-${sceneObject.id}`}
              sceneObject={sceneObject}
              visibility={orbitVisibility}
            />
          ))
        : null}
      {objects.map((sceneObject) => (
        <AsteroidMesh
          isSelected={sceneObject.id === selectedObjectId}
          clockRef={clockRef}
          key={sceneObject.id}
          labelDensity={labelDensity}
          onSelect={onSelectObject}
          sceneObject={sceneObject}
          viewMode={viewMode}
        />
      ))}
      <CameraRig
        clockRef={clockRef}
        followSelection={followSelection}
        focusKey={focusKey}
        focusPosition={focusPosition}
        scaleMode={scaleMode}
        selectedBodyId={selectedBodyId}
        selectedObject={selectedObject}
        zoomedIn={zoomedIn}
        zoomRequestId={zoomRequestId}
      />
    </Canvas>
  );
}
