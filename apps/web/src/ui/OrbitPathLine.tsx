import { Line } from "@react-three/drei";
import type { JSX } from "react";
import { useMemo } from "react";

export type OrbitPoint = readonly [number, number, number];

interface OrbitPathLineProps {
  readonly cacheKey: string;
  readonly color: string;
  readonly glowOpacity?: number;
  readonly glowWidth?: number;
  readonly lineWidth?: number;
  readonly opacity: number;
  readonly points: readonly OrbitPoint[];
  readonly showGlow?: boolean;
}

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
  glowOpacity = 0.1,
  glowWidth = 2.8,
  lineWidth = 1.25,
  opacity,
  points,
  showGlow = true
}: OrbitPathLineProps): JSX.Element | null {
  const renderPoints = useMemo<readonly OrbitPoint[]>(() => {
    if (points.length < 3) {
      return points;
    }

    const firstPoint = points[0];

    if (firstPoint === undefined) {
      return points;
    }

    return [...points, firstPoint];
  }, [points]);

  if (points.length < 3) {
    return null;
  }

  return (
    <group frustumCulled={false} name={cacheKey}>
      {showGlow ? (
        <Line
          color={color}
          depthWrite={false}
          lineWidth={glowWidth}
          opacity={glowOpacity}
          points={renderPoints}
          toneMapped={false}
          transparent
        />
      ) : null}
      <Line
        color={color}
        depthWrite={false}
        lineWidth={lineWidth}
        opacity={opacity}
        points={renderPoints}
        toneMapped={false}
        transparent
      />
    </group>
  );
}
