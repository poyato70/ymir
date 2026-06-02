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
  readonly zoomedIn: boolean;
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
const CAMERA_HOME = new Vector3(...CAMERA_CONFIG.position);
const lerpFactorFromDelta = (deltaSeconds: number, stiffness: number): number =>
  1 - Math.exp(-stiffness * deltaSeconds);

interface CameraRigProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly followSelection: boolean;
  readonly focusKey: string | null;
  readonly focusPosition: Vector3 | null;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly selectedObject: SceneObject | null;
  readonly zoomedIn: boolean;
}

function CameraRig({
  clockRef,
  followSelection,
  focusKey,
  focusPosition,
  scaleMode,
  selectedBodyId,
  selectedObject,
  zoomedIn
}: CameraRigProps): JSX.Element {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const isAnimatingRef = useRef(false);
  const targetRef = useRef(new Vector3(...ORIGIN));
  const cameraTargetRef = useRef(CAMERA_HOME.clone());

  useEffect(() => {
    const nextTarget = focusPosition ?? new Vector3(...ORIGIN);
    const selectedOffset = zoomedIn
      ? CAMERA_FOLLOW_OFFSET.clone().multiplyScalar(0.42)
      : CAMERA_FOLLOW_OFFSET;
    const nextCameraPosition =
      focusPosition === null ? CAMERA_HOME.clone() : focusPosition.clone().add(selectedOffset);

    targetRef.current = nextTarget;
    cameraTargetRef.current = nextCameraPosition;
    isAnimatingRef.current = true;
  }, [focusKey, zoomedIn]);

  useFrame(({ camera }) => {
    if (!isAnimatingRef.current && !zoomedIn && !followSelection) {
      return;
    }

    const liveFocusPosition =
      selectedBodyId !== null
        ? getReferenceBodyPositionAtElapsedSeconds(
            selectedBodyId,
            clockRef.current.orbitalElapsedSeconds,
            scaleMode
          )
        : selectedObject !== null
          ? (() => {
              const position = getAsteroidPositionAtElapsedDays(
                selectedObject,
                clockRef.current.orbitalElapsedSeconds
              );
              return new Vector3(position.x, position.y, position.z);
            })()
          : null;
    const shouldTrackLivePosition = (zoomedIn || followSelection) && liveFocusPosition !== null;
    const nextTarget = shouldTrackLivePosition ? liveFocusPosition : targetRef.current;
    const selectedOffset = CAMERA_FOLLOW_OFFSET.clone().multiplyScalar(0.42);
    const nextCameraPosition = shouldTrackLivePosition
      ? liveFocusPosition.clone().add(zoomedIn ? selectedOffset : CAMERA_FOLLOW_OFFSET)
      : cameraTargetRef.current;

    const deltaLerp = Math.max(clockRef.current.smoothedDeltaSeconds, 1 / 120);
    camera.position.lerp(nextCameraPosition, lerpFactorFromDelta(deltaLerp, 4.8));
    controlsRef.current?.target.lerp(nextTarget, lerpFactorFromDelta(deltaLerp, 7.2));
    controlsRef.current?.update();

    if (
      !zoomedIn &&
      !followSelection &&
      camera.position.distanceTo(nextCameraPosition) < 0.04 &&
      (controlsRef.current?.target.distanceTo(nextTarget) ?? 0) < 0.04
    ) {
      isAnimatingRef.current = false;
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
  zoomedIn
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
        clockRef={clockRef}
        labelDensity={labelDensity}
        onSelectBody={onSelectBody}
        orbitVisibility={orbitVisibility}
        scaleMode={scaleMode}
        selectedBodyId={selectedBodyId}
        simulationTime={simulationTime}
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
      />
    </Canvas>
  );
}
