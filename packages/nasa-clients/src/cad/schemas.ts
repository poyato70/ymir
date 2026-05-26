import { z } from "zod";

export const cadScalarSchema = z.union([z.string(), z.number(), z.null()]);

export const cadRawResponseSchema = z
  .object({
    signature: z
      .object({
        source: z.string().optional(),
        version: z.string().optional()
      })
      .passthrough()
      .optional(),
    count: z.union([z.string(), z.number()]),
    fields: z.array(z.string()),
    data: z.array(z.array(cadScalarSchema)).default([]),
    total: z.union([z.string(), z.number()]).optional()
  })
  .passthrough();

export interface CadCloseApproach {
  readonly designation: string;
  readonly orbitId: string | null;
  readonly julianDate: number | null;
  readonly closeApproachDate: string;
  readonly distanceAu: number | null;
  readonly distanceMinAu: number | null;
  readonly distanceMaxAu: number | null;
  readonly relativeVelocityKmPerSecond: number | null;
  readonly infinityVelocityKmPerSecond: number | null;
  readonly absoluteMagnitude: number | null;
  readonly fullName: string | null;
}

export interface CadCloseApproachResponse {
  readonly count: number;
  readonly total: number | null;
  readonly fields: readonly string[];
  readonly approaches: readonly CadCloseApproach[];
  readonly sourceVersion: string | null;
}

export type CadRawResponse = z.infer<typeof cadRawResponseSchema>;
export type CadScalar = z.infer<typeof cadScalarSchema>;
