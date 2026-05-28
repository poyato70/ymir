import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { JSX } from "react";
import { useRef } from "react";
import type { Group } from "three";
import { Vector3 } from "three";

interface OrbitalLabelProps {
  readonly color?: string;
  readonly fadeNearDistance?: number;
  readonly maxVisibleDistance?: number;
  readonly minVisibleDistance?: number;
  readonly position: readonly [number, number, number];
  readonly size?: number;
  readonly text: string;
}

const CAMERA_POSITION = new Vector3();
const LABEL_POSITION = new Vector3();

export function OrbitalLabel({
  color = "#dbeafe",
  fadeNearDistance = 1.8,
  maxVisibleDistance = 24,
  minVisibleDistance = 0.45,
  position,
  size = 0.12,
  text
}: OrbitalLabelProps): JSX.Element {
  const groupRef = useRef<Group>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useFrame(({ camera }) => {
    if (labelRef.current === null) {
      return;
    }

    camera.getWorldPosition(CAMERA_POSITION);
    groupRef.current?.getWorldPosition(LABEL_POSITION);
    const distance = CAMERA_POSITION.distanceTo(LABEL_POSITION);
    const isVisible = distance >= minVisibleDistance && distance <= maxVisibleDistance;

    labelRef.current.style.visibility = isVisible ? "visible" : "hidden";

    if (!isVisible) {
      return;
    }

    const farFadeStart = maxVisibleDistance * 0.68;
    const farFadeRange = Math.max(0.001, maxVisibleDistance - farFadeStart);
    const farOpacity =
      distance <= farFadeStart ? 1 : 1 - (distance - farFadeStart) / farFadeRange;
    const nearOpacity =
      distance >= fadeNearDistance
        ? 1
        : Math.max(0.38, (distance - minVisibleDistance) / Math.max(0.001, fadeNearDistance));
    const opacity = Math.max(0, Math.min(1, farOpacity * nearOpacity));
    const scale = Math.max(0.82, Math.min(1.08, 1.12 - distance / maxVisibleDistance * 0.22));

    labelRef.current.style.opacity = opacity.toFixed(3);
    labelRef.current.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(3)})`;
  });

  return (
    <group position={position} ref={groupRef}>
      <Html center distanceFactor={8} transform={false}>
        <span
          className="orbital-label"
          ref={labelRef}
          style={{
            color,
            fontSize: `${Math.max(10, size * 92)}px`
          }}
        >
          {text}
        </span>
      </Html>
    </group>
  );
}
