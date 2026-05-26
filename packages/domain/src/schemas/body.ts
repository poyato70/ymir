import { z } from "zod";

import type { CelestialBody, CelestialBodyType } from "../body.js";
import { orbitalElementsSchema } from "./orbital.js";
import { vector3Schema } from "./vector.js";

export const celestialBodyTypeSchema = z.enum([
  "star",
  "planet",
  "moon",
  "asteroid",
  "comet",
  "artificial"
]) satisfies z.ZodType<CelestialBodyType>;

export const celestialBodySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: celestialBodyTypeSchema,
  parentId: z.string().min(1).nullable(),
  radiusKm: z.number().nonnegative(),
  massKg: z.number().positive().nullable(),
  position: vector3Schema.nullable(),
  orbitalElements: orbitalElementsSchema.nullable()
}) satisfies z.ZodType<CelestialBody>;
