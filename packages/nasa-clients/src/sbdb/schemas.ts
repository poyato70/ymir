import { z } from "zod";

const stringNumberSchema = z.union([z.string(), z.number()]).transform((value) => Number(value));

export const sbdbElementSchema = z.object({
  name: z.string().min(1),
  value: z.union([z.string(), z.number()]),
  units: z.string().nullable().optional()
});

export type SbdbElementResponse = z.infer<typeof sbdbElementSchema>;

export const sbdbObjectSchema = z.object({
  des: z.string().nullable().optional(),
  fullname: z.string().nullable().optional(),
  shortname: z.string().nullable().optional(),
  spkid: z.string().nullable().optional()
});

export type SbdbObjectResponse = z.infer<typeof sbdbObjectSchema>;

export const sbdbOrbitSchema = z.object({
  epoch: z.union([z.string(), z.number()]),
  orbit_id: z.string().nullable().optional(),
  elements: z.array(sbdbElementSchema)
});

export type SbdbOrbitResponse = z.infer<typeof sbdbOrbitSchema>;

export const sbdbResponseSchema = z.object({
  object: sbdbObjectSchema,
  orbit: sbdbOrbitSchema,
  signature: z
    .object({
      version: z.string().optional(),
      source: z.string().optional()
    })
    .optional()
});

export type SbdbResponse = z.infer<typeof sbdbResponseSchema>;

export const coerceSbdbNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = stringNumberSchema.safeParse(value);

  return parsed.success && Number.isFinite(parsed.data) ? parsed.data : null;
};
