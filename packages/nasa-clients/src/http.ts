import { NasaHttpError, NasaTimeoutError } from "./errors.js";

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  readonly retries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
}

export interface RequestOptions {
  readonly fetch: FetchLike;
  readonly retry: RetryOptions;
  readonly timeoutMs: number;
}

const RETRYABLE_STATUS_CODES = new Set([408, 425, 429, 500, 502, 503, 504]);

export const isRetryableStatus = (status: number): boolean => RETRYABLE_STATUS_CODES.has(status);

export const parseRetryAfterMs = (value: string | null): number | null => {
  if (value === null) {
    return null;
  }

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1_000;
  }

  const dateMs = Date.parse(value);

  if (Number.isNaN(dateMs)) {
    return null;
  }

  return Math.max(0, dateMs - Date.now());
};

export const createExponentialDelay = (
  attempt: number,
  retry: RetryOptions,
  retryAfterMs: number | null
): number => {
  const exponentialDelay = Math.min(retry.maxDelayMs, retry.baseDelayMs * 2 ** attempt);

  return retryAfterMs === null ? exponentialDelay : Math.min(retry.maxDelayMs, retryAfterMs);
};

const sleep = (delayMs: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

const isAbortError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";

export const fetchJsonWithRetry = async (url: URL, options: RequestOptions): Promise<unknown> => {
  for (let attempt = 0; attempt <= options.retry.retries; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort(new NasaTimeoutError(options.timeoutMs));
    }, options.timeoutMs);

    try {
      const response = await options.fetch(url, {
        headers: {
          Accept: "application/json"
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        return await response.json();
      }

      const body = await response.text();
      const retryable = isRetryableStatus(response.status);
      const error = new NasaHttpError({
        status: response.status,
        body,
        retryable
      });

      if (!retryable || attempt === options.retry.retries) {
        throw error;
      }

      const retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"));
      await sleep(createExponentialDelay(attempt, options.retry, retryAfterMs));
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof NasaHttpError) {
        if (!error.retryable || attempt === options.retry.retries) {
          throw error;
        }

        await sleep(createExponentialDelay(attempt, options.retry, null));
        continue;
      }

      if (isAbortError(error)) {
        throw new NasaTimeoutError(options.timeoutMs);
      }

      if (attempt === options.retry.retries) {
        throw error;
      }

      await sleep(createExponentialDelay(attempt, options.retry, null));
    }
  }

  throw new NasaTimeoutError(options.timeoutMs);
};
