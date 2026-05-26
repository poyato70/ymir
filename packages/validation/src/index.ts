import type { EphemerisPoint, Vector3 } from "@ymir/domain";

export interface ReferencePoint {
  readonly time: string;
  readonly position: Vector3;
}

export interface OrbitalValidationResult {
  readonly comparedPoints: number;
  readonly meanErrorAu: number;
  readonly maxErrorAu: number;
  readonly discrepancies: readonly ReferencePoint[];
}

const distanceAu = (left: Vector3, right: Vector3): number =>
  Math.hypot(left.x - right.x, left.y - right.y, left.z - right.z);

export const validateEphemeris = (
  ephemeris: readonly EphemerisPoint[],
  referencePoints: readonly ReferencePoint[],
  discrepancyThresholdAu: number
): OrbitalValidationResult => {
  const ephemerisByTime = new Map(ephemeris.map((point) => [point.time, point]));
  const errors = referencePoints
    .map((reference) => {
      const ephemerisPoint = ephemerisByTime.get(reference.time);

      return ephemerisPoint === undefined ? null : { reference, error: distanceAu(ephemerisPoint.position, reference.position) };
    })
    .filter((entry): entry is { readonly reference: ReferencePoint; readonly error: number } => entry !== null);
  const totalError = errors.reduce((sum, entry) => sum + entry.error, 0);

  return {
    comparedPoints: errors.length,
    meanErrorAu: errors.length === 0 ? 0 : totalError / errors.length,
    maxErrorAu: errors.length === 0 ? 0 : Math.max(...errors.map((entry) => entry.error)),
    discrepancies: errors
      .filter((entry) => entry.error > discrepancyThresholdAu)
      .map((entry) => entry.reference)
  };
};
