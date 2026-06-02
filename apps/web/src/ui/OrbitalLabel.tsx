import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { JSX } from "react";
import { useEffect, useRef } from "react";
import type { Group } from "three";
import { Vector3 } from "three";

interface OrbitalLabelProps {
  readonly color?: string;
  readonly fadeNearDistance?: number;
  readonly maxVisibleDistance?: number;
  readonly minVisibleDistance?: number;
  readonly position: readonly [number, number, number];
  readonly priority?: number;
  readonly size?: number;
  readonly text: string;
}

const CAMERA_POSITION = new Vector3();
const LABEL_POSITION = new Vector3();
const HYSTERESIS_FACTOR = 0.12;
const OVERLAP_PADDING_PX = 6;

interface LabelRegistryEntry {
  readonly element: HTMLSpanElement;
  opacity: number;
  priority: number;
}

const labelRegistry = new Map<number, LabelRegistryEntry>();
let nextLabelId = 0;
let overlapResolutionScheduled = false;

const rectanglesOverlap = (first: DOMRect, second: DOMRect): boolean =>
  first.left < second.right + OVERLAP_PADDING_PX &&
  first.right + OVERLAP_PADDING_PX > second.left &&
  first.top < second.bottom + OVERLAP_PADDING_PX &&
  first.bottom + OVERLAP_PADDING_PX > second.top;

const resolveLabelOverlap = (): void => {
  overlapResolutionScheduled = false;

  const visibleEntries = Array.from(labelRegistry.values())
    .filter((entry) => entry.opacity > 0.04)
    .sort((first, second) => second.priority - first.priority);
  const acceptedRects: DOMRect[] = [];

  for (const entry of visibleEntries) {
    const rect = entry.element.getBoundingClientRect();
    const overlapsAcceptedLabel = acceptedRects.some((acceptedRect) =>
      rectanglesOverlap(rect, acceptedRect)
    );
    const finalOpacity = overlapsAcceptedLabel ? 0 : entry.opacity;

    entry.element.style.opacity = finalOpacity.toFixed(3);

    if (!overlapsAcceptedLabel) {
      acceptedRects.push(rect);
    }
  }

  for (const entry of labelRegistry.values()) {
    if (entry.opacity <= 0.04) {
      entry.element.style.opacity = "0";
    }
  }
};

const scheduleLabelOverlapResolution = (): void => {
  if (overlapResolutionScheduled) {
    return;
  }

  overlapResolutionScheduled = true;
  window.requestAnimationFrame(resolveLabelOverlap);
};

export function OrbitalLabel({
  color = "#dbeafe",
  fadeNearDistance = 1.8,
  maxVisibleDistance = 24,
  minVisibleDistance = 0.45,
  position,
  priority = 1,
  size = 0.12,
  text
}: OrbitalLabelProps): JSX.Element {
  const groupRef = useRef<Group>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const labelIdRef = useRef<number | null>(null);
  const isVisibleRef = useRef(true);

  if (labelIdRef.current === null) {
    labelIdRef.current = nextLabelId;
    nextLabelId += 1;
  }

  useEffect(() => {
    const label = labelRef.current;
    const labelId = labelIdRef.current;

    if (label === null || labelId === null) {
      return;
    }

    labelRegistry.set(labelId, {
      element: label,
      opacity: 1,
      priority
    });

    return () => {
      labelRegistry.delete(labelId);
    };
  }, [priority]);

  useFrame(({ camera }) => {
    if (labelRef.current === null) {
      return;
    }

    camera.getWorldPosition(CAMERA_POSITION);
    groupRef.current?.getWorldPosition(LABEL_POSITION);
    const distance = CAMERA_POSITION.distanceTo(LABEL_POSITION);
    const minDistance = isVisibleRef.current
      ? minVisibleDistance * (1 - HYSTERESIS_FACTOR)
      : minVisibleDistance * (1 + HYSTERESIS_FACTOR);
    const maxDistance = isVisibleRef.current
      ? maxVisibleDistance * (1 + HYSTERESIS_FACTOR)
      : maxVisibleDistance * (1 - HYSTERESIS_FACTOR);
    const isVisible = distance >= minDistance && distance <= maxDistance;
    isVisibleRef.current = isVisible;

    const farFadeStart = maxVisibleDistance * 0.68;
    const farFadeRange = Math.max(0.001, maxVisibleDistance - farFadeStart);
    const farOpacity = distance <= farFadeStart ? 1 : 1 - (distance - farFadeStart) / farFadeRange;
    const nearOpacity =
      distance >= fadeNearDistance
        ? 1
        : Math.max(0.38, (distance - minVisibleDistance) / Math.max(0.001, fadeNearDistance));
    const opacity = isVisible ? Math.max(0, Math.min(1, farOpacity * nearOpacity)) : 0;
    const scale = Math.max(0.82, Math.min(1.08, 1.12 - (distance / maxVisibleDistance) * 0.22));
    const labelId = labelIdRef.current;
    const registryEntry = labelId === null ? undefined : labelRegistry.get(labelId);

    if (registryEntry !== undefined) {
      registryEntry.opacity = opacity;
      registryEntry.priority = priority;
    }

    labelRef.current.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(3)})`;
    scheduleLabelOverlapResolution();
  });

  return (
    <group frustumCulled={false} position={position} ref={groupRef}>
      <Html center distanceFactor={8} eps={0.0001} transform={false} zIndexRange={[100, 0]}>
        <span
          className="orbital-label"
          ref={labelRef}
          style={{
            color,
            fontSize: `${Math.max(10, size * 92)}px`,
            zIndex: priority
          }}
        >
          {text}
        </span>
      </Html>
    </group>
  );
}
