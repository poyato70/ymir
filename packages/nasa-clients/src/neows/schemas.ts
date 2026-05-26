import { z } from "zod";

export const neowsLinkSchema = z
  .object({
    self: z.string().url().optional()
  })
  .passthrough();

export const neowsEstimatedDiameterSchema = z
  .object({
    estimated_diameter_min: z.number().nonnegative(),
    estimated_diameter_max: z.number().nonnegative()
  })
  .passthrough();

export const neowsCloseApproachDataSchema = z
  .object({
    close_approach_date: z.string().min(1).optional(),
    close_approach_date_full: z.string().min(1).optional(),
    epoch_date_close_approach: z.number().optional(),
    relative_velocity: z
      .object({
        kilometers_per_second: z.string().min(1),
        kilometers_per_hour: z.string().min(1).optional(),
        miles_per_hour: z.string().min(1).optional()
      })
      .passthrough(),
    miss_distance: z
      .object({
        astronomical: z.string().min(1),
        lunar: z.string().min(1).optional(),
        kilometers: z.string().min(1).optional(),
        miles: z.string().min(1).optional()
      })
      .passthrough(),
    orbiting_body: z.string().min(1).optional()
  })
  .passthrough();

export const neowsObjectSchema = z
  .object({
    links: neowsLinkSchema.optional(),
    id: z.string().min(1),
    neo_reference_id: z.string().min(1).optional(),
    name: z.string().min(1),
    nasa_jpl_url: z.string().url().optional(),
    absolute_magnitude_h: z.number().optional(),
    estimated_diameter: z
      .object({
        kilometers: neowsEstimatedDiameterSchema
      })
      .passthrough()
      .optional(),
    is_potentially_hazardous_asteroid: z.boolean(),
    close_approach_data: z.array(neowsCloseApproachDataSchema).default([]),
    is_sentry_object: z.boolean().optional()
  })
  .passthrough();

export const neowsFeedResponseSchema = z
  .object({
    links: neowsLinkSchema.optional(),
    element_count: z.number().int().nonnegative(),
    near_earth_objects: z.record(z.string(), z.array(neowsObjectSchema))
  })
  .passthrough();

export const neowsLookupResponseSchema = neowsObjectSchema;

export type NeowsObject = z.infer<typeof neowsObjectSchema>;

export type NeowsFeedResponse = z.infer<typeof neowsFeedResponseSchema>;

export type NeowsLookupResponse = z.infer<typeof neowsLookupResponseSchema>;
