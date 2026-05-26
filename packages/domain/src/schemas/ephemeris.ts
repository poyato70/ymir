import { z } from "zod";

import type { EphemerisPoint, EphemerisResponse } from "../ephemeris.js";
import { orbitalStateSchema } from "./orbital.js";
import { vector3Schema } from "./vector.js";

export const ephemerisPointSchema = z.object({
  time: z.string().datetime(),
  position: vector3Schema,
  orbitalState: orbitalStateSchema
}) satisfies z.ZodType<EphemerisPoint>;

export const ephemerisResponseSchema = z.object({
  generatedAt: z.string().datetime(),
  objectId: z.string().min(1),
  label: z.string().min(1),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  stepHours: z.number().positive(),
  points: z.array(ephemerisPointSchema).readonly()
}) satisfies z.ZodType<EphemerisResponse>;
