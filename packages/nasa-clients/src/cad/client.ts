import { NasaValidationError } from "../errors.js";
import { fetchJsonWithRetry } from "../http.js";
import type { FetchLike, RetryOptions } from "../http.js";
import { cadRawResponseSchema } from "./schemas.js";
import type {
  CadCloseApproach,
  CadCloseApproachResponse,
  CadRawResponse,
  CadScalar
} from "./schemas.js";

export interface CadClientOptions {
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly timeoutMs?: number;
  readonly retry?: Partial<RetryOptions>;
}

export interface CadCloseApproachParams {
  readonly dateMin?: string;
  readonly dateMax?: string;
  readonly distMaxAu?: number;
  readonly body?: string;
  readonly limit?: number;
  readonly designation?: string;
}

export interface CadClient {
  readonly closeApproaches: (params?: CadCloseApproachParams) => Promise<CadCloseApproachResponse>;
}

const DEFAULT_BASE_URL = "https://ssd-api.jpl.nasa.gov/cad.api";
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

const parseOrThrow = (value: unknown): CadRawResponse => {
  try {
    return cadRawResponseSchema.parse(value);
  } catch (error) {
    throw new NasaValidationError("NASA CAD response failed schema validation", {
      cause: error
    });
  }
};

const parseNumber = (value: CadScalar | undefined): number | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const parsed = typeof value === "number" ? value : Number(value.trim());

  return Number.isFinite(parsed) ? parsed : null;
};

const parseString = (value: CadScalar | undefined): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const parsed = String(value).trim();

  return parsed.length === 0 ? null : parsed;
};

const getField = (
  record: readonly CadScalar[],
  fieldIndex: ReadonlyMap<string, number>,
  fieldName: string
): CadScalar | undefined => {
  const index = fieldIndex.get(fieldName);

  return index === undefined ? undefined : record[index];
};

const parseCount = (value: string | number): number => {
  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
};

const toCadCloseApproach = (
  record: readonly CadScalar[],
  fieldIndex: ReadonlyMap<string, number>
): CadCloseApproach | null => {
  const designation = parseString(getField(record, fieldIndex, "des"));
  const closeApproachDate = parseString(getField(record, fieldIndex, "cd"));

  if (designation === null || closeApproachDate === null) {
    return null;
  }

  return {
    designation,
    orbitId: parseString(getField(record, fieldIndex, "orbit_id")),
    julianDate: parseNumber(getField(record, fieldIndex, "jd")),
    closeApproachDate,
    distanceAu: parseNumber(getField(record, fieldIndex, "dist")),
    distanceMinAu: parseNumber(getField(record, fieldIndex, "dist_min")),
    distanceMaxAu: parseNumber(getField(record, fieldIndex, "dist_max")),
    relativeVelocityKmPerSecond: parseNumber(getField(record, fieldIndex, "v_rel")),
    infinityVelocityKmPerSecond: parseNumber(getField(record, fieldIndex, "v_inf")),
    absoluteMagnitude: parseNumber(getField(record, fieldIndex, "h")),
    fullName: parseString(getField(record, fieldIndex, "fullname"))
  };
};

export const parseCadResponse = (payload: unknown): CadCloseApproachResponse => {
  const raw = parseOrThrow(payload);
  const fieldIndex = new Map(raw.fields.map((field, index) => [field, index] as const));
  const approaches = raw.data
    .map((record) => toCadCloseApproach(record, fieldIndex))
    .filter((approach): approach is CadCloseApproach => approach !== null);

  return {
    count: parseCount(raw.count),
    total: raw.total === undefined ? null : parseCount(raw.total),
    fields: raw.fields,
    approaches,
    sourceVersion: raw.signature?.version ?? null
  };
};

const createUrl = (baseUrl: string, params: CadCloseApproachParams): URL => {
  const url = new URL(baseUrl);

  if (params.dateMin !== undefined) {
    url.searchParams.set("date-min", params.dateMin);
  }

  if (params.dateMax !== undefined) {
    url.searchParams.set("date-max", params.dateMax);
  }

  if (params.distMaxAu !== undefined) {
    url.searchParams.set("dist-max", String(params.distMaxAu));
  }

  if (params.body !== undefined) {
    url.searchParams.set("body", params.body);
  }

  if (params.limit !== undefined) {
    url.searchParams.set("limit", String(params.limit));
  }

  if (params.designation !== undefined) {
    url.searchParams.set("des", params.designation);
  }

  url.searchParams.set("sort", "date");

  return url;
};

export const createCadClient = (options: CadClientOptions = {}): CadClient => {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const fetch = resolveFetch(options.fetch);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retry: RetryOptions = {
    ...DEFAULT_RETRY,
    ...options.retry
  };

  return {
    closeApproaches: async (params = {}) => {
      const url = createUrl(baseUrl, params);
      const payload = await fetchJsonWithRetry(url, { fetch, retry, timeoutMs });

      return parseCadResponse(payload);
    }
  };
};
