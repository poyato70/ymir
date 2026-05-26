import { Line } from "@react-three/drei";
import type { SceneObject } from "@ymir/domain";
import type { JSX } from "react";

interface OrbitLineProps {
  readonly isSelected: boolean;
  readonly sceneObject: SceneObject;
}

const MAX_TRAJECTORY_POINTS = 96;

export function OrbitLine({ isSelected, sceneObject }: OrbitLineProps): JSX.Element | null {
  const trajectory = sceneObject.trajectory;

  if (trajectory === null || trajectory.points.length < 2) {
    return null;
  }

  const step = Math.max(1, Math.ceil(trajectory.points.length / MAX_TRAJECTORY_POINTS));
  const sampledPoints = trajectory.points.filter((_, index) => index % step === 0);
  const points = sampledPoints.map(
    (point) => [point.position.x, point.position.y, point.position.z] as const
  );

  return (
    <Line
      color={isSelected ? "#e0f2fe" : sceneObject.visual.color}
      lineWidth={isSelected ? 1.25 : 0.45}
      opacity={isSelected ? 0.64 : 0.18}
      points={points}
      transparent
    />
  );
}
