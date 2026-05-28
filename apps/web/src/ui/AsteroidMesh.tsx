import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { SceneObject } from "@ymir/domain";
import type { JSX, MutableRefObject } from "react";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { IcosahedronGeometry } from "three";

import { OrbitalLabel } from "./OrbitalLabel.js";
import { useSceneStore } from "../store/scene-store.js";
import type { LabelDensity } from "./SolarSystemReference.js";
import {
  createAsteroidOrbitalElements,
  getAsteroidPositionAtElapsedDays,
  getOrbitalSpeed,
  propagateAsteroidOrbit
} from "./asteroid-orbit.js";
import type { SimulationClockRef } from "./simulation-clock.js";

interface AsteroidMeshProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly onSelect: (objectId: string) => void;
  readonly sceneObject: SceneObject;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const hashId = (id: string): number => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};

const createAsteroidGeometry = (id: string): IcosahedronGeometry => {
  const geometry = new IcosahedronGeometry(1, 2);
  const positions = geometry.getAttribute("position");
  const seed = hashId(id);

  if (positions === undefined) {
    throw new Error("Asteroid geometry is missing position attributes");
  }

  for (let index = 0; index < positions.count; index += 1) {
    const wave = Math.sin(index * 12.9898 + seed * 0.0001) * 43758.5453;
    const noise = wave - Math.floor(wave);
    const scale = 0.78 + noise * 0.42;

    positions.setXYZ(
      index,
      positions.getX(index) * scale,
      positions.getY(index) * (0.86 + noise * 0.22),
      positions.getZ(index) * (0.8 + noise * 0.28)
    );
  }

  geometry.computeVertexNormals();

  return geometry;
};

export function AsteroidMesh({
  clockRef,
  isSelected,
  labelDensity,
  onSelect,
  sceneObject
}: AsteroidMeshProps): JSX.Element {
  const selectObject = useSceneStore((state) => state.selectObject);
  const geometry = useMemo(() => createAsteroidGeometry(sceneObject.id), [sceneObject.id]);
  const orbitalElements = useMemo(
    () => createAsteroidOrbitalElements(sceneObject),
    [sceneObject]
  );
  const orbitalSpeed = getOrbitalSpeed(orbitalElements);
  const groupRef = useRef<Group | null>(null);
  const meanAnomalyRef = useRef(
    orbitalElements.meanAnomaly + orbitalSpeed * clockRef.current.orbitalElapsedSeconds
  );
  const revisionRef = useRef(clockRef.current.revision);
  const baseRadius = clamp(sceneObject.visual.radiusKm * 0.055, 0.045, 0.16);
  const radius = baseRadius * (isSelected ? 1.55 : 1);
  const labelPosition = [0, radius + 0.15, 0] as const;
  const initialPosition = getAsteroidPositionAtElapsedDays(
    sceneObject,
    clockRef.current.orbitalElapsedSeconds
  );

  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();
    selectObject(sceneObject.id);
    onSelect(sceneObject.id);
  };

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    if (revisionRef.current !== clock.revision) {
      meanAnomalyRef.current =
        orbitalElements.meanAnomaly + orbitalSpeed * clock.orbitalElapsedSeconds;
      revisionRef.current = clock.revision;
    } else {
      meanAnomalyRef.current += orbitalSpeed * clock.scaledDeltaSeconds;
    }

    const position = propagateAsteroidOrbit(orbitalElements, meanAnomalyRef.current);
    group.position.set(position.x, position.y, position.z);
    group.rotation.y += 0.35 * clock.scaledDeltaSeconds;
  });

  return (
    <group ref={groupRef} position={[initialPosition.x, initialPosition.y, initialPosition.z]}>
      <mesh onClick={handleClick} scale={[radius, radius, radius]}>
        <primitive attach="geometry" object={geometry} />
        <meshStandardMaterial
          color={isSelected ? sceneObject.visual.color : "#8a8178"}
          emissive={sceneObject.visual.color}
          emissiveIntensity={isSelected ? 0.24 : 0.04}
          metalness={0.02}
          opacity={isSelected ? 0.96 : 0.78}
          roughness={0.92}
          transparent
        />
      </mesh>
      {isSelected ? (
        <mesh>
          <ringGeometry args={[radius * 1.55, radius * 1.72, 48]} />
          <meshBasicMaterial color="#e0f2fe" opacity={0.86} transparent />
        </mesh>
      ) : null}
      {labelDensity === "all" || isSelected ? (
        <OrbitalLabel
          color={isSelected ? "#f8fafc" : "#cbd5e1"}
          fadeNearDistance={1.1}
          maxVisibleDistance={isSelected ? 28 : 15}
          minVisibleDistance={radius * 2.8}
          position={labelPosition}
          size={isSelected ? 0.115 : 0.085}
          text={sceneObject.label}
        />
      ) : null}
    </group>
  );
}
