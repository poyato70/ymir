import { z } from "zod";

import type { SceneApiStatus, SceneObject, SceneResponse, VisualConfig } from "../scene.js";
import { celestialBodySchema } from "./body.js";
import { educationalOverlaySchema } from "./education.js";
import { simulationEventSchema } from "./events.js";
import { neoObjectSchema, riskLevelSchema } from "./neo.js";
import { sceneStateSchema } from "./simulation.js";
import { trajectorySchema } from "./trajectory.js";
import { vector3Schema } from "./vector.js";

export const visualConfigSchema = z.object({
  color: z.string().min(1),
  radiusKm: z.number().nonnegative(),
  opacity: z.number().min(0).max(1),
  showOrbit: z.boolean()
}) satisfies z.ZodType<VisualConfig>;

export const sceneObjectSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  neo: neoObjectSchema,
  position: vector3Schema,
  trajectory: trajectorySchema.nullable(),
  visual: visualConfigSchema,
  riskLevel: riskLevelSchema
}) satisfies z.ZodType<SceneObject>;

export const sceneApiStatusSchema = z.object({
  source: z.enum(["live", "cache", "snapshot"]),
  feedStatus: z.enum(["ok", "timeout", "error", "empty"])
}) satisfies z.ZodType<SceneApiStatus>;

export const sceneResponseSchema = z.object({
  generatedAt: z.string().min(1),
  timeScale: z.number().positive(),
  apiStatus: sceneApiStatusSchema,
  state: sceneStateSchema,
  objects: z.array(sceneObjectSchema).readonly(),
  bodies: z.array(celestialBodySchema).readonly().default([]),
  events: z.array(simulationEventSchema).readonly().default([]),
  educationalOverlays: z.array(educationalOverlaySchema).readonly().default([])
}) satisfies z.ZodType<SceneResponse>;
