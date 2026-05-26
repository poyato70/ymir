import { z } from "zod";

import type {
  EducationalOverlay,
  EducationalOverlayType,
  GuidedStep
} from "../education.js";

export const educationalOverlayTypeSchema = z.enum([
  "concept",
  "warning",
  "guided_step",
  "measurement"
]) satisfies z.ZodType<EducationalOverlayType>;

export const educationalOverlaySchema = z.object({
  id: z.string().min(1),
  type: educationalOverlayTypeSchema,
  title: z.string().min(1),
  body: z.string().min(1),
  objectId: z.string().min(1).nullable(),
  priority: z.number().int().nonnegative()
}) satisfies z.ZodType<EducationalOverlay>;

export const guidedStepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  focusObjectId: z.string().min(1).nullable()
}) satisfies z.ZodType<GuidedStep>;
