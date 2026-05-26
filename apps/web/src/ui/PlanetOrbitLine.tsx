import { Line } from "@react-three/drei";
import type { JSX } from "react";
import { useMemo } from "react";

interface PlanetOrbitLineProps {
  readonly color?: string;
  readonly inclinationDeg?: number;
  readonly opacity?: number;
  readonly radius: number;
}

const SEGMENTS = 160;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export function PlanetOrbitLine({
  color = "#94a3b8",
  inclinationDeg = 0,
  opacity = 0.2,
  radius
}: PlanetOrbitLineProps): JSX.Element {
  const points = useMemo(() => {
    const inclination = toRadians(inclinationDeg);
    const yScale = Math.sin(inclination) * 0.22;

    return Array.from({ length: SEGMENTS + 1 }, (_, index) => {
      const angle = (index / SEGMENTS) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius * 0.82;
      const y = Math.sin(angle) * radius * yScale;

      return [x, y, z] as const;
    });
  }, [inclinationDeg, radius]);

  return <Line color={color} lineWidth={0.55} opacity={opacity} points={points} transparent />;
}
