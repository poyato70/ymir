import type { JSX } from "react";
import { useMemo } from "react";

import { createEllipsePoints, OrbitPathLine } from "./OrbitPathLine.js";
import {
  applyOrbitOpacity,
  getOrbitRenderStyle,
  type OrbitVisibility
} from "./orbit-visibility.js";

interface PlanetOrbitLineProps {
  readonly cacheKey?: string;
  readonly color?: string;
  readonly eccentricity?: number;
  readonly inclinationDeg?: number;
  readonly opacity?: number;
  readonly radius: number;
  readonly visibility: OrbitVisibility;
}

const SEGMENTS = 144;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export function PlanetOrbitLine({
  cacheKey,
  color = "#94a3b8",
  eccentricity = 0.04,
  inclinationDeg = 0,
  opacity = 0.2,
  radius,
  visibility
}: PlanetOrbitLineProps): JSX.Element {
  const inclination = toRadians(inclinationDeg);
  const orbitStyle = getOrbitRenderStyle(visibility, false);
  const points = useMemo(
    () => createEllipsePoints(radius, eccentricity, inclination, SEGMENTS),
    [eccentricity, inclination, radius]
  );

  return (
    <OrbitPathLine
      cacheKey={cacheKey ?? `planet:${radius}:${eccentricity}:${inclinationDeg}`}
      color={color}
      glowOpacity={orbitStyle.glowOpacity}
      glowWidth={orbitStyle.glowWidth}
      lineWidth={orbitStyle.lineWidth}
      opacity={applyOrbitOpacity(opacity, orbitStyle)}
      points={points}
      showGlow={orbitStyle.showGlow}
    />
  );
}
