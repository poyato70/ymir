import type { JSX } from "react";
import { useMemo } from "react";
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineLoop
} from "three";

export type OrbitPoint = readonly [number, number, number];

interface OrbitPathLineProps {
  readonly cacheKey: string;
  readonly color: string;
  readonly opacity: number;
  readonly points: readonly OrbitPoint[];
}

const geometryCache = new Map<string, BufferGeometry>();

const createGeometry = (points: readonly OrbitPoint[]): BufferGeometry => {
  const geometry = new BufferGeometry();
  const vertices = new Float32Array(points.length * 3);

  points.forEach(([x, y, z], index) => {
    const offset = index * 3;
    vertices[offset] = x;
    vertices[offset + 1] = y;
    vertices[offset + 2] = z;
  });

  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const getCachedGeometry = (cacheKey: string, points: readonly OrbitPoint[]): BufferGeometry => {
  const cachedGeometry = geometryCache.get(cacheKey);

  if (cachedGeometry !== undefined) {
    return cachedGeometry;
  }

  const geometry = createGeometry(points);
  geometryCache.set(cacheKey, geometry);

  return geometry;
};

export const createEllipsePoints = (
  semiMajorAxis: number,
  eccentricity: number,
  inclinationRadians: number,
  segmentCount: number
): readonly OrbitPoint[] => {
  const clampedEccentricity = Math.min(0.92, Math.max(0, eccentricity));
  const semiMinorAxis = semiMajorAxis * Math.sqrt(1 - clampedEccentricity ** 2);
  const focusOffset = -semiMajorAxis * clampedEccentricity;
  const yScale = Math.sin(inclinationRadians) * 0.22;

  return Array.from({ length: segmentCount }, (_value, index) => {
    const angle = (index / segmentCount) * Math.PI * 2;
    const x = Math.cos(angle) * semiMajorAxis + focusOffset;
    const z = Math.sin(angle) * semiMinorAxis;
    const y = z * yScale;

    return [x, y, z] as const;
  });
};

export function OrbitPathLine({
  cacheKey,
  color,
  opacity,
  points
}: OrbitPathLineProps): JSX.Element | null {
  const geometry = useMemo(() => getCachedGeometry(cacheKey, points), [cacheKey, points]);
  const material = useMemo(
    () =>
      new LineBasicMaterial({
        color: new Color(color),
        depthWrite: false,
        opacity,
        transparent: true
      }),
    [color, opacity]
  );
  const line = useMemo(() => {
    const orbitLine = new LineLoop(geometry, material);
    orbitLine.frustumCulled = false;

    return orbitLine;
  }, [geometry, material]);

  if (points.length < 3) {
    return null;
  }

  return <primitive object={line} />;
}
