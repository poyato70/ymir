import type { JSX } from "react";
import { useMemo } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  PointsMaterial
} from "three";

export type BackgroundMode = "none" | "realistic" | "galactic" | "grid";

const STAR_COUNT = 1280;
const MILKY_WAY_COUNT = 520;
const STAR_RADIUS = 74;
const GRID_RADIUS = 36;
const GRID_STEP = 4;
const TICK_HEIGHT = 0.18;

const seededNoise = (seed: number): number => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;

  return value - Math.floor(value);
};

const createStarfieldGeometry = (): BufferGeometry => {
  const positions = new Float32Array((STAR_COUNT + MILKY_WAY_COUNT) * 3);
  const colors = new Float32Array((STAR_COUNT + MILKY_WAY_COUNT) * 3);

  for (let index = 0; index < STAR_COUNT; index += 1) {
    const theta = seededNoise(index * 7 + 1) * Math.PI * 2;
    const phi = Math.acos(2 * seededNoise(index * 7 + 2) - 1);
    const radius = STAR_RADIUS * (0.68 + seededNoise(index * 7 + 3) * 0.32);
    const positionIndex = index * 3;
    const coolTint = seededNoise(index * 7 + 4);
    const brightness = 0.42 + seededNoise(index * 7 + 5) * 0.36;

    positions[positionIndex] = Math.sin(phi) * Math.cos(theta) * radius;
    positions[positionIndex + 1] = Math.cos(phi) * radius * 0.72;
    positions[positionIndex + 2] = Math.sin(phi) * Math.sin(theta) * radius;

    colors[positionIndex] = brightness * (coolTint > 0.68 ? 0.74 : 0.92);
    colors[positionIndex + 1] = brightness * (coolTint > 0.68 ? 0.88 : 0.96);
    colors[positionIndex + 2] = brightness;
  }

  for (let index = 0; index < MILKY_WAY_COUNT; index += 1) {
    const globalIndex = STAR_COUNT + index;
    const positionIndex = globalIndex * 3;
    const angle = seededNoise(index * 11 + 1) * Math.PI * 2;
    const radius = STAR_RADIUS * (0.34 + seededNoise(index * 11 + 2) * 0.54);
    const bandNoise = seededNoise(index * 11 + 3) - 0.5;
    const arcOffset = Math.sin(angle * 2.4) * 5.6;
    const brightness = 0.24 + seededNoise(index * 11 + 4) * 0.22;

    positions[positionIndex] = Math.cos(angle) * radius;
    positions[positionIndex + 1] = bandNoise * 4.2 + arcOffset;
    positions[positionIndex + 2] = Math.sin(angle) * radius * 0.62 - 18;

    colors[positionIndex] = brightness * 0.7;
    colors[positionIndex + 1] = brightness * 0.86;
    colors[positionIndex + 2] = brightness;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const createMilkyWayBandGeometry = (): BufferGeometry => {
  const positions = new Float32Array(MILKY_WAY_COUNT * 2 * 3);

  for (let index = 0; index < MILKY_WAY_COUNT; index += 1) {
    const angle = (index / MILKY_WAY_COUNT) * Math.PI * 2;
    const radius = STAR_RADIUS * 0.72;
    const width = 5.2 + seededNoise(index * 13 + 1) * 8.8;
    const arcOffset = Math.sin(angle * 2.2) * 5.8;
    const startIndex = index * 6;

    positions[startIndex] = Math.cos(angle) * (radius - width);
    positions[startIndex + 1] = arcOffset - 1.8;
    positions[startIndex + 2] = Math.sin(angle) * (radius - width) * 0.58 - 18;
    positions[startIndex + 3] = Math.cos(angle) * (radius + width);
    positions[startIndex + 4] = arcOffset + 1.8;
    positions[startIndex + 5] = Math.sin(angle) * (radius + width) * 0.58 - 18;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const createGridGeometry = (): BufferGeometry => {
  const vertices: number[] = [];

  for (let coordinate = -GRID_RADIUS; coordinate <= GRID_RADIUS; coordinate += GRID_STEP) {
    vertices.push(-GRID_RADIUS, 0, coordinate, GRID_RADIUS, 0, coordinate);
    vertices.push(coordinate, 0, -GRID_RADIUS, coordinate, 0, GRID_RADIUS);
  }

  for (let coordinate = -GRID_RADIUS; coordinate <= GRID_RADIUS; coordinate += GRID_STEP * 2) {
    vertices.push(coordinate, -TICK_HEIGHT, 0, coordinate, TICK_HEIGHT, 0);
    vertices.push(0, -TICK_HEIGHT, coordinate, 0, TICK_HEIGHT, coordinate);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const createAxisGeometry = (): BufferGeometry => {
  const vertices = new Float32Array([
    -GRID_RADIUS,
    0,
    0,
    GRID_RADIUS,
    0,
    0,
    0,
    -GRID_RADIUS * 0.25,
    0,
    0,
    GRID_RADIUS * 0.25,
    0,
    0,
    0,
    -GRID_RADIUS,
    0,
    0,
    GRID_RADIUS
  ]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

function GalacticStarfield({ realistic = false }: { readonly realistic?: boolean }): JSX.Element {
  const starGeometry = useMemo(createStarfieldGeometry, []);
  const bandGeometry = useMemo(createMilkyWayBandGeometry, []);
  const starMaterial = useMemo(
    () =>
      new PointsMaterial({
        blending: AdditiveBlending,
        depthWrite: false,
        opacity: realistic ? 0.66 : 0.72,
        size: realistic ? 0.04 : 0.052,
        sizeAttenuation: true,
        transparent: true,
        vertexColors: true
      }),
    [realistic]
  );
  const bandMaterial = useMemo(
    () =>
      new LineBasicMaterial({
        blending: AdditiveBlending,
        color: realistic ? "#c7d2fe" : "#8db7ff",
        depthWrite: false,
        opacity: realistic ? 0.026 : 0.072,
        transparent: true
      }),
    [realistic]
  );

  return (
    <group renderOrder={-100}>
      <points geometry={starGeometry} material={starMaterial} />
      <lineSegments geometry={bandGeometry} material={bandMaterial} />
    </group>
  );
}

function SpatialGrid(): JSX.Element {
  const gridGeometry = useMemo(createGridGeometry, []);
  const axisGeometry = useMemo(createAxisGeometry, []);
  const gridMaterial = useMemo(
    () =>
      new LineBasicMaterial({
        color: "#38bdf8",
        depthWrite: false,
        opacity: 0.18,
        transparent: true
      }),
    []
  );
  const axisMaterial = useMemo(
    () =>
      new LineBasicMaterial({
        color: "#67e8f9",
        depthWrite: false,
        opacity: 0.34,
        transparent: true
      }),
    []
  );

  return (
    <group renderOrder={-80}>
      <lineSegments geometry={gridGeometry} material={gridMaterial} />
      <lineSegments geometry={axisGeometry} material={axisMaterial} />
    </group>
  );
}

interface SceneBackgroundProps {
  readonly mode: BackgroundMode;
}

export function SceneBackground({ mode }: SceneBackgroundProps): JSX.Element | null {
  if (mode === "none") {
    return null;
  }

  if (mode === "grid") {
    return <SpatialGrid />;
  }

  return <GalacticStarfield realistic={mode === "realistic"} />;
}
