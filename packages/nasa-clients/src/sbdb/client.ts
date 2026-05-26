import { NasaValidationError } from "../errors.js";
import { fetchJsonWithRetry } from "../http.js";
import type { FetchLike, RetryOptions } from "../http.js";
import { sbdbResponseSchema } from "./schemas.js";
import type { SbdbResponse } from "./schemas.js";

export interface SbdbClientOptions {
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly retry?: RetryOptions;
  readonly timeoutMs?: number;
}

export interface SbdbLookupParams {
  readonly sstr?: string;
  readonly des?: string;
  readonly spk?: string;
}

export interface SbdbClient {
  readonly lookup: (params: SbdbLookupParams) => Promise<SbdbResponse>;
}

const DEFAULT_BASE_URL = "https://ssd-api.jpl.nasa.gov/sbdb.api";
const DEFAULT_TIMEOUT_MS = 2_000;
const DEFAULT_RETRY: RetryOptions = {
  retries: 2,
  baseDelayMs: 150,
  maxDelayMs: 1_000
};

const appendLookupParams = (url: URL, params: SbdbLookupParams): void => {
  const identifiers = [params.sstr, params.des, params.spk].filter(
    (value): value is string => value !== undefined && value.length > 0
  );

  if (identifiers.length !== 1) {
    throw new Error("SBDB lookup requires exactly one of sstr, des or spk");
  }

  if (params.sstr !== undefined) {
    url.searchParams.set("sstr", params.sstr);
  }

  if (params.des !== undefined) {
    url.searchParams.set("des", params.des);
  }

  if (params.spk !== undefined) {
    url.searchParams.set("spk", params.spk);
  }

  url.searchParams.set("full-prec", "1");
  url.searchParams.set("cd-epoch", "1");
};

export const createSbdbClient = (options: SbdbClientOptions = {}): SbdbClient => {
  const fetchImpl = options.fetch ?? fetch;
  const retry = options.retry ?? DEFAULT_RETRY;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;

  return {
    lookup: async (params) => {
      const url = new URL(baseUrl);
      appendLookupParams(url, params);
      const payload = await fetchJsonWithRetry(url, {
        fetch: fetchImpl,
        retry,
        timeoutMs
      });
      const parsed = sbdbResponseSchema.safeParse(payload);

      if (!parsed.success) {
        throw new NasaValidationError("SBDB response validation failed", parsed.error);
      }

      return parsed.data;
    }
  };
};
