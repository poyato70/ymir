import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { JSX } from "react";
import { useRef } from "react";
import type { Group } from "three";
import { Vector3 } from "three";

interface OrbitalLabelProps {
  readonly color?: string;
  readonly maxVisibleDistance?: number;
  readonly position: readonly [number, number, number];
  readonly size?: number;
  readonly text: string;
}

const CAMERA_POSITION = new Vector3();
const LABEL_POSITION = new Vector3();

export function OrbitalLabel({
  color = "#dbeafe",
  maxVisibleDistance = 24,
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
    labelRef.current.style.display =
      CAMERA_POSITION.distanceTo(LABEL_POSITION) <= maxVisibleDistance ? "block" : "none";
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
