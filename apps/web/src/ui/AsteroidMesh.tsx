import { useGLTF } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { SceneObject } from "@ymir/domain";
import type { JSX, MutableRefObject } from "react";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { AdditiveBlending, Box3, Color, IcosahedronGeometry, Vector3 } from "three";

import { OrbitalLabel } from "./OrbitalLabel.js";
import type { LabelDensity } from "./SolarSystemReference.js";
import {
  createAsteroidOrbitalElements,
  getAsteroidPositionAtElapsedDays,
  getOrbitalSpeed,
  propagateAsteroidOrbit
} from "./asteroid-orbit.js";
import type { ViewMode } from "./scene-style.js";
import type { SimulationClockRef } from "./simulation-clock.js";

interface AsteroidMeshProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly onSelect: (objectId: string) => void;
  readonly sceneObject: SceneObject;
  readonly viewMode: ViewMode;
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

const formatVelocity = (velocityKmPerSecond: number | null): string =>
  velocityKmPerSecond === null
    ? "velocity n/a"
    : `${velocityKmPerSecond.toLocaleString("en-US", { maximumFractionDigits: 2 })} km/s`;

const formatDiameter = (sceneObject: SceneObject): string => {
  const diameter = sceneObject.neo.diameter;

  if (diameter === null) {
    return "diameter n/a";
  }

  return `${diameter.minKm.toLocaleString("en-US", {
    maximumFractionDigits: 4
  })}-${diameter.maxKm.toLocaleString("en-US", { maximumFractionDigits: 4 })} km`;
};

const getAsteroidLabelText = (
  sceneObject: SceneObject,
  distanceAu: number | null,
  viewMode: ViewMode
): string => {
  if (viewMode === "scientific") {
    return [
      sceneObject.label,
      `Earth close approach distance: ${formatDistanceAu(distanceAu)}`,
      `v: ${formatVelocity(sceneObject.neo.velocityKmPerSecond)}`,
      `diameter: ${formatDiameter(sceneObject)}`
    ].join("\n");
  }

  if (viewMode === "educational") {
    return [
      `NEO: ${sceneObject.label}`,
      `Earth close approach distance: ${formatDistanceAu(distanceAu)}`,
      `Risk: ${sceneObject.riskLevel}`
    ].join("\n");
  }

  return sceneObject.label;
};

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

const getAsteroidRockColor = (sceneObject: SceneObject): string => {
  const seed = hashId(sceneObject.id);
  const palette = ["#8f8376", "#a59a8d", "#73675f", "#b3a18c", "#7f766d"] as const;

  return palette[seed % palette.length] ?? palette[0];
};

const getAsteroidScale = (sceneObject: SceneObject): readonly [number, number, number] => {
  const seed = hashId(sceneObject.id);
  const x = 0.86 + (seed % 17) / 70;
  const y = 0.74 + (seed % 23) / 92;
  const z = 0.8 + (seed % 29) / 84;

  return [x, y, z];
};

const craterOffsets: readonly (readonly [number, number, number, number])[] = [
  [0.42, 0.32, 0.72, 0.18],
  [-0.52, 0.1, 0.62, 0.13],
  [0.14, -0.58, 0.42, 0.11]
];

export function AsteroidMesh({
  clockRef,
  isSelected,
  labelDensity,
  onSelect,
  sceneObject,
  viewMode
}: AsteroidMeshProps): JSX.Element {
  const asteroidAsset = useGLTF("/assets/asteroid_1.glb");
  const geometry = useMemo(() => createAsteroidGeometry(sceneObject.id), [sceneObject.id]);
  const modelScene = useMemo(() => asteroidAsset.scene.clone(true), [asteroidAsset.scene]);
  const orbitalElements = useMemo(() => createAsteroidOrbitalElements(sceneObject), [sceneObject]);
  const orbitalSpeed = getOrbitalSpeed(orbitalElements);
  const groupRef = useRef<Group | null>(null);
  const radius = getAsteroidRadius(sceneObject, isSelected);
  const rockColor = getAsteroidRockColor(sceneObject);
  const asteroidScale = getAsteroidScale(sceneObject);
  const labelPosition = [0, radius + 0.16, 0] as const;
  const distanceAu =
    sceneObject.neo.distanceAu ?? sceneObject.neo.closeApproach?.distanceAu ?? null;
  const labelText = getAsteroidLabelText(sceneObject, distanceAu, viewMode);
  const modelScale = useMemo(() => {
    const bounds = new Box3().setFromObject(asteroidAsset.scene);
    const size = bounds.getSize(new Vector3());
    const largestAxis = Math.max(size.x, size.y, size.z);

    return largestAxis > 0 ? (radius * 2) / largestAxis : radius;
  }, [asteroidAsset.scene, radius]);
  const shouldShowLabel =
    viewMode !== "normal" &&
    (labelDensity === "all" ||
      isSelected ||
      sceneObject.riskLevel === "high" ||
      (distanceAu !== null && distanceAu <= 0.08));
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
    <group
      ref={groupRef}
      onClick={handleClick}
      position={[initialPosition.x, initialPosition.y, initialPosition.z]}
    >
      <mesh
        scale={[radius * asteroidScale[0], radius * asteroidScale[1], radius * asteroidScale[2]]}
        visible={false}
      >
        <primitive attach="geometry" object={geometry} />
        <meshStandardMaterial
          color={
            isSelected
              ? new Color(rockColor).lerp(new Color(sceneObject.visual.color), 0.34)
              : rockColor
          }
          emissive={sceneObject.visual.color}
          emissiveIntensity={isSelected ? 0.36 : 0.045}
          metalness={0.02}
          opacity={isSelected ? 1 : 0.9}
          roughness={0.96}
          transparent
        />
      </mesh>
      <primitive
        object={modelScene}
        rotation={[0.26, 0.42, -0.18]}
        scale={[
          modelScale * asteroidScale[0],
          modelScale * asteroidScale[1],
          modelScale * asteroidScale[2]
        ]}
      />
      {craterOffsets.map(([x, y, z, size], index) => (
        <mesh
          key={`${sceneObject.id}-crater-${index}`}
          position={[x * radius, y * radius, z * radius]}
          scale={[radius * size, radius * size * 0.72, radius * size]}
        >
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color="#292524" opacity={0.34} transparent />
        </mesh>
      ))}
      {isSelected ? (
        <>
          <mesh>
            <sphereGeometry args={[radius * 2.32, 32, 32]} />
            <meshBasicMaterial
              blending={AdditiveBlending}
              color={sceneObject.visual.color}
              depthWrite={false}
              opacity={0.26}
              transparent
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[radius * 1.92, radius * 2.32, 72]} />
            <meshBasicMaterial color="#e0f2fe" opacity={0.94} transparent />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[radius * 1.62, radius * 1.78, 64]} />
            <meshBasicMaterial color={sceneObject.visual.color} opacity={0.56} transparent />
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
          priority={isSelected ? 8 : sceneObject.riskLevel === "high" ? 5 : 1}
          size={isSelected ? 0.112 : 0.076}
          text={labelText}
        />
      ) : null}
    </group>
  );
}

useGLTF.preload("/assets/asteroid_1.glb");
