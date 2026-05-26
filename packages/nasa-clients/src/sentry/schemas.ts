import { z } from "zod";

const sentryOptionalStringSchema = z.string().min(1).nullable().optional();
const sentryOptionalNumberLikeSchema = z.union([z.string(), z.number(), z.null()]).optional();

export const sentrySignatureSchema = z
  .object({
    source: z.string().optional(),
    version: z.string().optional()
  })
  .passthrough();

export const sentrySummaryRecordSchema = z
  .object({
    des: z.string().min(1),
    fullname: sentryOptionalStringSchema,
    id: sentryOptionalStringSchema,
    ip: sentryOptionalNumberLikeSchema,
    ps_cum: sentryOptionalNumberLikeSchema,
    ps_max: sentryOptionalNumberLikeSchema,
    ts_max: sentryOptionalNumberLikeSchema,
    n_imp: sentryOptionalNumberLikeSchema,
    range: sentryOptionalStringSchema,
    diameter: sentryOptionalNumberLikeSchema,
    v_inf: sentryOptionalNumberLikeSchema,
    last_obs: sentryOptionalStringSchema
  })
  .passthrough();

export const sentrySummaryResponseSchema = z
  .object({
    signature: sentrySignatureSchema.optional(),
    count: z.union([z.string(), z.number()]),
    data: z.array(sentrySummaryRecordSchema).default([])
  })
  .passthrough();

export const sentryObjectResponseSchema = z
  .object({
    signature: sentrySignatureSchema.optional(),
    error: z.string().optional(),
    removed: z.string().optional(),
    summary: sentrySummaryRecordSchema.optional(),
    data: z.array(z.record(z.string(), z.unknown())).optional()
  })
  .passthrough();

export type SentrySummaryRecord = z.infer<typeof sentrySummaryRecordSchema>;
export type SentrySummaryRawResponse = z.infer<typeof sentrySummaryResponseSchema>;
export type SentryObjectRawResponse = z.infer<typeof sentryObjectResponseSchema>;
