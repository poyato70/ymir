import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { SceneObject } from "@ymir/domain";
import type { JSX, MutableRefObject } from "react";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { AdditiveBlending, IcosahedronGeometry } from "three";

import { OrbitalLabel } from "./OrbitalLabel.js";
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

const formatDistanceAu = (distanceAu: number | null): string =>
  distanceAu === null
    ? "distance n/a"
    : `${distanceAu.toLocaleString("en-US", {
        maximumFractionDigits: distanceAu < 0.1 ? 4 : 3,
        minimumFractionDigits: distanceAu < 0.1 ? 4 : 2
      })} AU`;

const hashId = (id: string): number => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};

const createAsteroidGeometry = (id: string): IcosahedronGeometry => {
  const geometry = new IcosahedronGeometry(1, 3);
  const positions = geometry.getAttribute("position");
  const seed = hashId(id);

  if (positions === undefined) {
    throw new Error("Asteroid geometry is missing position attributes");
  }

  for (let index = 0; index < positions.count; index += 1) {
    const waveA = Math.sin(index * 12.9898 + seed * 0.0001) * 43758.5453;
    const waveB = Math.sin(index * 4.973 + seed * 0.0007) * 24_634.6345;
    const noiseA = waveA - Math.floor(waveA);
    const noiseB = waveB - Math.floor(waveB);
    const ridge = Math.sin(index * 0.61 + seed * 0.00001) * 0.08;
    const scale = 0.68 + noiseA * 0.46 + noiseB * 0.18 + ridge;

    positions.setXYZ(
      index,
      positions.getX(index) * scale,
      positions.getY(index) * (0.76 + noiseB * 0.34),
      positions.getZ(index) * (0.72 + noiseA * 0.38)
    );
  }

  geometry.computeVertexNormals();

  return geometry;
};

const getDiameterKm = (sceneObject: SceneObject): number | null => {
  const diameter = sceneObject.neo.diameter;

  if (diameter === null) {
    return null;
  }

  return (diameter.minKm + diameter.maxKm) / 2;
};

const getAsteroidRadius = (sceneObject: SceneObject, isSelected: boolean): number => {
  const diameterKm = getDiameterKm(sceneObject);

  if (diameterKm === null) {
    return clamp(sceneObject.visual.radiusKm * 0.075, 0.065, 0.2) * (isSelected ? 1.42 : 1);
  }

  const normalizedRadius = Math.sqrt(clamp(diameterKm, 0.015, 4.5)) * 0.09;

  return clamp(normalizedRadius, 0.055, 0.28) * (isSelected ? 1.42 : 1);
};

export function AsteroidMesh({
  clockRef,
  isSelected,
  labelDensity,
  onSelect,
  sceneObject
}: AsteroidMeshProps): JSX.Element {
  const geometry = useMemo(() => createAsteroidGeometry(sceneObject.id), [sceneObject.id]);
  const orbitalElements = useMemo(
    () => createAsteroidOrbitalElements(sceneObject),
    [sceneObject]
  );
  const orbitalSpeed = getOrbitalSpeed(orbitalElements);
  const groupRef = useRef<Group | null>(null);
  const radius = getAsteroidRadius(sceneObject, isSelected);
  const labelPosition = [0, radius + 0.16, 0] as const;
  const distanceAu = sceneObject.neo.distanceAu ?? sceneObject.neo.closeApproach?.distanceAu ?? null;
  const labelText = `${sceneObject.label}\n${formatDistanceAu(distanceAu)}`;
  const shouldShowLabel =
    labelDensity === "all" ||
    isSelected ||
    sceneObject.riskLevel === "high" ||
    (distanceAu !== null && distanceAu <= 0.08);
  const initialPosition = getAsteroidPositionAtElapsedDays(
    sceneObject,
    clockRef.current.orbitalElapsedSeconds
  );

  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();
    onSelect(sceneObject.id);
  };

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    const meanAnomaly = orbitalElements.meanAnomaly + orbitalSpeed * clock.orbitalElapsedSeconds;
    const position = propagateAsteroidOrbit(orbitalElements, meanAnomaly);
    group.position.set(position.x, position.y, position.z);
    group.rotation.y += 0.35 * clock.scaledDeltaSeconds;
  });

  return (
    <group ref={groupRef} position={[initialPosition.x, initialPosition.y, initialPosition.z]}>
      <mesh onClick={handleClick} scale={[radius, radius, radius]}>
        <primitive attach="geometry" object={geometry} />
        <meshStandardMaterial
          color={isSelected ? sceneObject.visual.color : "#9a9086"}
          emissive={sceneObject.visual.color}
          emissiveIntensity={isSelected ? 0.28 : 0.055}
          metalness={0.02}
          opacity={isSelected ? 0.98 : 0.84}
          roughness={0.92}
          transparent
        />
      </mesh>
      {isSelected ? (
        <>
          <mesh>
            <sphereGeometry args={[radius * 1.95, 28, 28]} />
            <meshBasicMaterial
              blending={AdditiveBlending}
              color={sceneObject.visual.color}
              depthWrite={false}
              opacity={0.18}
              transparent
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[radius * 1.78, radius * 2.05, 64]} />
            <meshBasicMaterial color="#e0f2fe" opacity={0.88} transparent />
          </mesh>
        </>
      ) : null}
      {shouldShowLabel ? (
        <OrbitalLabel
          color={isSelected ? "#f8fafc" : "#cbd5e1"}
          fadeNearDistance={1.1}
          maxVisibleDistance={isSelected ? 34 : 18}
          minVisibleDistance={radius * 2.8}
          position={labelPosition}
          size={isSelected ? 0.112 : 0.076}
          text={labelText}
        />
      ) : null}
    </group>
  );
}
