import { NasaValidationError } from "../errors.js";
import { fetchJsonWithRetry } from "../http.js";
import type { FetchLike, RetryOptions } from "../http.js";
import { neowsFeedResponseSchema, neowsLookupResponseSchema } from "./schemas.js";
import type { NeowsFeedResponse, NeowsLookupResponse } from "./schemas.js";

export interface NeowsClientOptions {
  readonly apiKey?: string;
  readonly baseUrl?: string;
  readonly fetch?: FetchLike;
  readonly timeoutMs?: number;
  readonly retry?: Partial<RetryOptions>;
}

export interface NeowsFeedParams {
  readonly startDate: string;
  readonly endDate?: string;
}

export interface NeowsClient {
  readonly feed: (params: NeowsFeedParams) => Promise<NeowsFeedResponse>;
  readonly lookup: (asteroidId: string) => Promise<NeowsLookupResponse>;
}

const DEFAULT_BASE_URL = "https://api.nasa.gov/neo/rest/v1";
const DEFAULT_API_KEY = "DEMO_KEY";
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

const createUrl = (
  baseUrl: string,
  pathname: string,
  apiKey: string,
  params: Readonly<Record<string, string | undefined>>
): URL => {
  const url = new URL(`${baseUrl.replace(/\/$/, "")}${pathname}`);
  url.searchParams.set("api_key", apiKey);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      url.searchParams.set(key, value);
    }
  }

  return url;
};

const parseOrThrow = <T>(parser: { readonly parse: (value: unknown) => T }, value: unknown): T => {
  try {
    return parser.parse(value);
  } catch (error) {
    throw new NasaValidationError("NASA NeoWs response failed schema validation", {
      cause: error
    });
  }
};

export const createNeowsClient = (options: NeowsClientOptions = {}): NeowsClient => {
  const apiKey = options.apiKey ?? DEFAULT_API_KEY;
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const fetch = resolveFetch(options.fetch);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retry: RetryOptions = {
    ...DEFAULT_RETRY,
    ...options.retry
  };

  return {
    feed: async (params) => {
      const url = createUrl(baseUrl, "/feed", apiKey, {
        start_date: params.startDate,
        end_date: params.endDate
      });
      const payload = await fetchJsonWithRetry(url, { fetch, retry, timeoutMs });

      return parseOrThrow(neowsFeedResponseSchema, payload);
    },

    lookup: async (asteroidId) => {
      const url = createUrl(baseUrl, `/neo/${encodeURIComponent(asteroidId)}`, apiKey, {});
      const payload = await fetchJsonWithRetry(url, { fetch, retry, timeoutMs });

      return parseOrThrow(neowsLookupResponseSchema, payload);
    }
  };
};
