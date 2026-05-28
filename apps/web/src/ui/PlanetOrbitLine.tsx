import type { JSX } from "react";
import { useMemo } from "react";

import { createEllipsePoints, OrbitPathLine } from "./OrbitPathLine.js";

interface PlanetOrbitLineProps {
  readonly cacheKey?: string;
  readonly color?: string;
  readonly eccentricity?: number;
  readonly inclinationDeg?: number;
  readonly opacity?: number;
  readonly radius: number;
}

const SEGMENTS = 144;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export function PlanetOrbitLine({
  cacheKey,
  color = "#94a3b8",
  eccentricity = 0.04,
  inclinationDeg = 0,
  opacity = 0.2,
  radius
}: PlanetOrbitLineProps): JSX.Element {
  const inclination = toRadians(inclinationDeg);
  const points = useMemo(
    () => createEllipsePoints(radius, eccentricity, inclination, SEGMENTS),
    [eccentricity, inclination, radius]
  );

  return (
    <OrbitPathLine
      cacheKey={cacheKey ?? `planet:${radius}:${eccentricity}:${inclinationDeg}`}
      color={color}
      opacity={opacity}
      points={points}
    />
  );
}
