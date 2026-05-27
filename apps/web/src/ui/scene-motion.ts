import type { SceneObject, Vector3 as DomainVector3 } from "@ymir/domain";

const toMs = (time: string): number => {
  const parsed = Date.parse(time);

  return Number.isFinite(parsed) ? parsed : Date.now();
};

const interpolateVector = (
  left: DomainVector3,
  right: DomainVector3,
  ratio: number
): DomainVector3 => ({
  unit: left.unit,
  x: left.x + (right.x - left.x) * ratio,
  y: left.y + (right.y - left.y) * ratio,
  z: left.z + (right.z - left.z) * ratio
});

export const positionAtTimeMs = (sceneObject: SceneObject, targetMs: number): DomainVector3 => {
  const points = sceneObject.trajectory?.points;

  if (points === undefined || points.length < 2) {
    return sceneObject.position;
  }

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];

  if (firstPoint === undefined || lastPoint === undefined) {
    return sceneObject.position;
  }

  if (targetMs <= toMs(firstPoint.time)) {
    return firstPoint.position;
  }

  if (targetMs >= toMs(lastPoint.time)) {
    return lastPoint.position;
  }

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const next = points[index];

    if (previous === undefined || next === undefined) {
      continue;
    }

    const previousMs = toMs(previous.time);
    const nextMs = toMs(next.time);

    if (targetMs >= previousMs && targetMs <= nextMs) {
      const rangeMs = Math.max(1, nextMs - previousMs);
      const ratio = (targetMs - previousMs) / rangeMs;

      return interpolateVector(previous.position, next.position, ratio);
    }
  }

  return sceneObject.position;
};

export const positionAtTime = (sceneObject: SceneObject, simulationTime: string): DomainVector3 =>
  positionAtTimeMs(sceneObject, toMs(simulationTime));

export const projectSceneObjectsAtTime = (
  objects: readonly SceneObject[],
  simulationTime: string
): readonly SceneObject[] =>
  objects.map((sceneObject) => ({
    ...sceneObject,
    position: positionAtTime(sceneObject, simulationTime)
  }));
