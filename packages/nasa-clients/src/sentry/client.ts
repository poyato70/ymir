import { NasaValidationError } from "../errors.js";
import { fetchJsonWithRetry } from "../http.js";
import type { FetchLike, RetryOptions } from "../http.js";
import { sentryObjectResponseSchema, sentrySummaryResponseSchema } from "./schemas.js";
import type {
  SentryObjectRawResponse,
  SentrySummaryRawResponse,
  SentrySummaryRecord
} from "./schemas.js";

export interface SentryClientOptions {
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly timeoutMs?: number;
  readonly retry?: Partial<RetryOptions>;
}

export interface SentrySummaryParams {
  readonly impactProbabilityMin?: number;
  readonly palermoScaleMin?: number;
  readonly absoluteMagnitudeMax?: number;
  readonly observedWithinDays?: number;
}

export interface SentryObjectParams {
  readonly designation?: string;
  readonly spkId?: number;
}

export interface SentrySummaryObject {
  readonly designation: string;
  readonly fullName: string | null;
  readonly sentryId: string | null;
  readonly impactProbability: number | null;
  readonly palermoScaleCumulative: number | null;
  readonly palermoScaleMax: number | null;
  readonly torinoScaleMax: number | null;
  readonly potentialImpactCount: number | null;
  readonly impactRange: string | null;
  readonly diameterKm: number | null;
  readonly infinityVelocityKmPerSecond: number | null;
  readonly lastObserved: string | null;
}

export interface SentrySummaryResponse {
  readonly count: number;
  readonly sourceVersion: string | null;
  readonly objects: readonly SentrySummaryObject[];
}

export interface SentryObjectResponse {
  readonly sourceVersion: string | null;
  readonly error: string | null;
  readonly removedAt: string | null;
  readonly summary: SentrySummaryObject | null;
  readonly virtualImpactors: readonly Record<string, unknown>[];
}

export interface SentryClient {
  readonly summary: (params?: SentrySummaryParams) => Promise<SentrySummaryResponse>;
  readonly object: (params: SentryObjectParams) => Promise<SentryObjectResponse>;
}

const DEFAULT_BASE_URL = "https://ssd-api.jpl.nasa.gov/sentry.api";
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_RETRY: RetryOptions = {
  retries: 3,
  baseDelayMs: 250,
  maxDelayMs: 2_000
};

const resolveFetch = (fetchOverride: FetchLike | undefined): FetchLike => {
  if (fetchOverride !== undefined) {
    return fetchOverride;
  }

  return globalThis.fetch.bind(globalThis);
};

const parseNumber = (value: string | number | null | undefined): number | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const parseString = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const parsed = value.trim();

  return parsed.length === 0 ? null : parsed;
};

const parseSummaryPayload = (payload: unknown): SentrySummaryRawResponse => {
  try {
    return sentrySummaryResponseSchema.parse(payload);
  } catch (error) {
    throw new NasaValidationError("NASA Sentry summary response failed schema validation", {
      cause: error
    });
  }
};

const parseObjectPayload = (payload: unknown): SentryObjectRawResponse => {
  try {
    return sentryObjectResponseSchema.parse(payload);
  } catch (error) {
    throw new NasaValidationError("NASA Sentry object response failed schema validation", {
      cause: error
    });
  }
};

const toSummaryObject = (record: SentrySummaryRecord): SentrySummaryObject => ({
  designation: record.des,
  fullName: parseString(record.fullname),
  sentryId: parseString(record.id),
  impactProbability: parseNumber(record.ip),
  palermoScaleCumulative: parseNumber(record.ps_cum),
  palermoScaleMax: parseNumber(record.ps_max),
  torinoScaleMax: parseNumber(record.ts_max),
  potentialImpactCount: parseNumber(record.n_imp),
  impactRange: parseString(record.range),
  diameterKm: parseNumber(record.diameter),
  infinityVelocityKmPerSecond: parseNumber(record.v_inf),
  lastObserved: parseString(record.last_obs)
});

const parseCount = (value: string | number): number => {
  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
};

const createSummaryUrl = (baseUrl: string, params: SentrySummaryParams): URL => {
  const url = new URL(baseUrl);

  if (params.impactProbabilityMin !== undefined) {
    url.searchParams.set("ip-min", String(params.impactProbabilityMin));
  }

  if (params.palermoScaleMin !== undefined) {
    url.searchParams.set("ps-min", String(params.palermoScaleMin));
  }

  if (params.absoluteMagnitudeMax !== undefined) {
    url.searchParams.set("h-max", String(params.absoluteMagnitudeMax));
  }

  if (params.observedWithinDays !== undefined) {
    url.searchParams.set("days", String(params.observedWithinDays));
  }

  return url;
};

const createObjectUrl = (baseUrl: string, params: SentryObjectParams): URL => {
  const url = new URL(baseUrl);

  if (params.designation !== undefined) {
    url.searchParams.set("des", params.designation);
  }

  if (params.spkId !== undefined) {
    url.searchParams.set("spk", String(params.spkId));
  }

  return url;
};

export const parseSentrySummaryResponse = (payload: unknown): SentrySummaryResponse => {
  const raw = parseSummaryPayload(payload);

  return {
    count: parseCount(raw.count),
    sourceVersion: raw.signature?.version ?? null,
    objects: raw.data.map(toSummaryObject)
  };
};

export const parseSentryObjectResponse = (payload: unknown): SentryObjectResponse => {
  const raw = parseObjectPayload(payload);

  return {
    sourceVersion: raw.signature?.version ?? null,
    error: raw.error ?? null,
    removedAt: raw.removed ?? null,
    summary: raw.summary === undefined ? null : toSummaryObject(raw.summary),
    virtualImpactors: raw.data ?? []
  };
};

export const createSentryClient = (options: SentryClientOptions = {}): SentryClient => {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const fetch = resolveFetch(options.fetch);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retry: RetryOptions = {
    ...DEFAULT_RETRY,
    ...options.retry
  };

  return {
    summary: async (params = {}) => {
      const payload = await fetchJsonWithRetry(createSummaryUrl(baseUrl, params), {
        fetch,
        retry,
        timeoutMs
      });

      return parseSentrySummaryResponse(payload);
    },
    object: async (params) => {
      const payload = await fetchJsonWithRetry(createObjectUrl(baseUrl, params), {
        fetch,
        retry,
        timeoutMs
      });

      return parseSentryObjectResponse(payload);
    }
  };
};
