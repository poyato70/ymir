import { z } from "zod";

import type { CloseApproach, DiameterRange, NeoObject, RiskAssessment } from "../neo.js";
import { orbitalElementsSchema } from "./orbital.js";
import { vector3Schema } from "./vector.js";

export const riskLevelSchema = z.enum(["unknown", "low", "medium", "high"]);

export const nasaSourceSchema = z.enum(["neows", "cad", "sentry", "sbdb", "scout"]);

export const diameterRangeSchema = z.object({
  minKm: z.number().nonnegative(),
  maxKm: z.number().nonnegative()
}) satisfies z.ZodType<DiameterRange>;

export const closeApproachSchema = z.object({
  date: z.string().min(1),
  distanceAu: z.number().nonnegative(),
  velocityKmPerSecond: z.number().nonnegative()
}) satisfies z.ZodType<CloseApproach>;

export const riskAssessmentSchema = z.object({
  level: riskLevelSchema,
  impactProbability: z.number().min(0).max(1).nullable(),
  source: nasaSourceSchema.nullable()
}) satisfies z.ZodType<RiskAssessment>;

export const neoObjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  designation: z.string().min(1).nullable(),
  sourceIds: z.partialRecord(nasaSourceSchema, z.string().min(1)),
  diameter: diameterRangeSchema.nullable(),
  velocityKmPerSecond: z.number().nonnegative().nullable(),
  distanceAu: z.number().nonnegative().nullable(),
  closeApproach: closeApproachSchema.nullable(),
  risk: riskAssessmentSchema,
  orbitalElements: orbitalElementsSchema.nullable(),
  position: vector3Schema.nullable()
}) satisfies z.ZodType<NeoObject>;
