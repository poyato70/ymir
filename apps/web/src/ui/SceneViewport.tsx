import { OrbitControls, Stars } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { SceneObject } from "@ymir/domain";
import type { ComponentRef } from "react";
import type { JSX } from "react";
import { useMemo, useRef } from "react";
import { Vector3 } from "three";

import { AsteroidMesh } from "./AsteroidMesh.js";
import { OrbitLine } from "./OrbitLine.js";
import {
  getReferenceBodyPosition,
  type ReferenceBodyId,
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
  readonly zoomedIn: boolean;
}

const CAMERA_CONFIG = {
  fov: 48,
  near: 0.1,
  far: 120,
  position: [0, 7.8, 12.8] as const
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
  readonly focusPosition: Vector3 | null;
  readonly zoomedIn: boolean;
}

function CameraRig({ focusPosition, zoomedIn }: CameraRigProps): JSX.Element {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);

  useFrame(({ camera }) => {
    const nextTarget = focusPosition ?? new Vector3(...ORIGIN);
    const selectedOffset = zoomedIn
      ? CAMERA_FOLLOW_OFFSET.clone().multiplyScalar(0.42)
      : CAMERA_FOLLOW_OFFSET;
    const nextCameraPosition =
      focusPosition === null ? CAMERA_HOME : focusPosition.clone().add(selectedOffset);

    camera.position.lerp(nextCameraPosition, 0.075);
    controlsRef.current?.target.lerp(nextTarget, 0.12);
    controlsRef.current?.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      maxDistance={34}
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
  zoomedIn
}: SceneViewportProps): JSX.Element {
  const focusPosition = useMemo(() => {
    if (selectedBodyId !== null) {
      return getReferenceBodyPosition(selectedBodyId, simulationTime);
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
  }, [objects, selectedBodyId, selectedObjectId, simulationTime]);

  return (
    <Canvas camera={CAMERA_CONFIG} dpr={CANVAS_DPR} gl={GL_CONFIG}>
      <color attach="background" args={["#05070c"]} />
      <ambientLight intensity={0.45} />
      <pointLight color="#fff7ed" intensity={52} position={ORIGIN} />
      <pointLight color="#67e8f9" intensity={5} position={COOL_LIGHT_POSITION} />
      <Stars count={1200} depth={48} factor={2.6} fade radius={40} speed={0.08} />
      <SolarSystemReference
        onSelectBody={onSelectBody}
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
          onSelect={onSelectObject}
          sceneObject={sceneObject}
        />
      ))}
      <CameraRig focusPosition={focusPosition} zoomedIn={zoomedIn} />
    </Canvas>
  );
}
