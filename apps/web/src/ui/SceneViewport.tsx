import { OrbitControls, Stars } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { SceneObject } from "@ymir/domain";
import type { ComponentRef } from "react";
import type { JSX } from "react";
import { useEffect, useMemo, useRef } from "react";
import { Vector3 } from "three";

import { AsteroidMesh } from "./AsteroidMesh.js";
import { OrbitLine } from "./OrbitLine.js";
import {
  getReferenceBodyPosition,
  type LabelDensity,
  type ReferenceBodyId,
  type SolarScaleMode,
  SolarSystemReference
} from "./SolarSystemReference.js";

interface SceneViewportProps {
  readonly objects: readonly SceneObject[];
  readonly onSelectBody: (bodyId: ReferenceBodyId) => void;
  readonly onSelectObject: (objectId: string) => void;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly selectedObjectId: string | null;
  readonly showOrbits: boolean;
  readonly simulationTime: string;
  readonly scaleMode: SolarScaleMode;
  readonly followSelection: boolean;
  readonly labelDensity: LabelDensity;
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

interface CameraRigProps {
  readonly followSelection: boolean;
  readonly focusKey: string | null;
  readonly focusPosition: Vector3 | null;
  readonly zoomedIn: boolean;
}

function CameraRig({
  followSelection,
  focusKey,
  focusPosition,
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

    const shouldTrackLivePosition = (zoomedIn || followSelection) && focusPosition !== null;
    const nextTarget = shouldTrackLivePosition ? focusPosition : targetRef.current;
    const selectedOffset = CAMERA_FOLLOW_OFFSET.clone().multiplyScalar(0.42);
    const nextCameraPosition =
      shouldTrackLivePosition
        ? focusPosition.clone().add(zoomedIn ? selectedOffset : CAMERA_FOLLOW_OFFSET)
        : cameraTargetRef.current;

    camera.position.lerp(nextCameraPosition, 0.075);
    controlsRef.current?.target.lerp(nextTarget, 0.12);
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
  objects,
  onSelectBody,
  onSelectObject,
  selectedBodyId,
  selectedObjectId,
  showOrbits,
  simulationTime,
  scaleMode,
  followSelection,
  labelDensity,
  zoomedIn
}: SceneViewportProps): JSX.Element {
  const focusPosition = useMemo(() => {
    if (selectedBodyId !== null) {
      return getReferenceBodyPosition(selectedBodyId, simulationTime, scaleMode);
    }

    const selectedObject = objects.find((sceneObject) => sceneObject.id === selectedObjectId);

    if (selectedObject === undefined) {
      return null;
    }

    return new Vector3(
      selectedObject.position.x,
      selectedObject.position.y,
      selectedObject.position.z
    );
  }, [objects, scaleMode, selectedBodyId, selectedObjectId, simulationTime]);
  const focusKey =
    selectedBodyId !== null
      ? `body:${selectedBodyId}:${scaleMode}`
      : selectedObjectId !== null
        ? `object:${selectedObjectId}`
        : null;

  return (
    <Canvas camera={CAMERA_CONFIG} dpr={CANVAS_DPR} gl={GL_CONFIG}>
      <color attach="background" args={["#05070c"]} />
      <ambientLight intensity={0.45} />
      <pointLight color="#fff7ed" intensity={52} position={ORIGIN} />
      <pointLight color="#67e8f9" intensity={5} position={COOL_LIGHT_POSITION} />
      <Stars count={1200} depth={48} factor={2.6} fade radius={40} speed={0.08} />
      <SolarSystemReference
        labelDensity={labelDensity}
        onSelectBody={onSelectBody}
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
            />
          ))
        : null}
      {objects.map((sceneObject) => (
        <AsteroidMesh
          isSelected={sceneObject.id === selectedObjectId}
          key={sceneObject.id}
          labelDensity={labelDensity}
          onSelect={onSelectObject}
          sceneObject={sceneObject}
        />
      ))}
      <CameraRig
        followSelection={followSelection}
        focusKey={focusKey}
        focusPosition={focusPosition}
        zoomedIn={zoomedIn}
      />
    </Canvas>
  );
}
