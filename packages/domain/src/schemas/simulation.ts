import { z } from "zod";

import type { SceneSortMode, SceneState, SimulationMode } from "../simulation.js";
import { riskLevelSchema } from "./neo.js";

export const simulationModeSchema = z.enum([
  "realtime",
  "simulation"
]) satisfies z.ZodType<SimulationMode>;

export const sceneSortModeSchema = z.enum([
  "proximity",
  "risk",
  "name"
]) satisfies z.ZodType<SceneSortMode>;

export const sceneStateSchema = z.object({
  mode: simulationModeSchema,
  simulationTime: z.string().datetime(),
  selectedObjectId: z.string().min(1).nullable(),
  speedMultiplier: z.number().positive(),
  showOrbits: z.boolean(),
  riskFilter: z.array(riskLevelSchema).readonly(),
  maxDistanceAu: z.number().positive().nullable(),
  searchQuery: z.string(),
  sortBy: sceneSortModeSchema
}) satisfies z.ZodType<SceneState>;
