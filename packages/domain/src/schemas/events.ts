import { z } from "zod";

import type { AlertSeverity, SimulationEvent, SimulationEventType } from "../events.js";

export const simulationEventTypeSchema = z.enum([
  "close_approach",
  "high_risk",
  "unusual_trajectory",
  "historical_marker"
]) satisfies z.ZodType<SimulationEventType>;

export const alertSeveritySchema = z.enum([
  "info",
  "watch",
  "warning",
  "critical"
]) satisfies z.ZodType<AlertSeverity>;

export const simulationEventSchema = z.object({
  id: z.string().min(1),
  type: simulationEventTypeSchema,
  severity: alertSeveritySchema,
  objectId: z.string().min(1).nullable(),
  title: z.string().min(1),
  description: z.string().min(1),
  time: z.string().min(1),
  metric: z.number().nullable()
}) satisfies z.ZodType<SimulationEvent>;
