import { z } from "zod";

import type { OrbitalElements, OrbitalState } from "../orbital.js";
import { vector3Schema } from "./vector.js";

export const orbitalElementsSchema = z.object({
  epoch: z.string().min(1),
  epochJulianDay: z.number().positive().nullable(),
  semiMajorAxisAu: z.number().positive(),
  eccentricity: z.number().min(0).max(0.999_999),
  inclinationDeg: z.number(),
  longitudeAscendingNodeDeg: z.number(),
  argumentOfPeriapsisDeg: z.number(),
  meanAnomalyDeg: z.number(),
  orbitalPeriodDays: z.number().positive().nullable(),
  meanMotionDegPerDay: z.number().positive().nullable(),
  perihelionDistanceAu: z.number().positive().nullable(),
  aphelionDistanceAu: z.number().positive().nullable(),
  source: z.enum(["sbdb", "derived"])
}) satisfies z.ZodType<OrbitalElements>;

export const orbitalStateSchema = z.object({
  objectId: z.string().min(1),
  epoch: z.string().min(1),
  position: vector3Schema,
  trueAnomalyDeg: z.number(),
  eccentricAnomalyDeg: z.number(),
  meanAnomalyDeg: z.number(),
  radiusAu: z.number().positive()
}) satisfies z.ZodType<OrbitalState>;
