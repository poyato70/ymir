export class NasaClientError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "NasaClientError";
  }
}

export class NasaHttpError extends NasaClientError {
  readonly status: number;
  readonly body: string;
  readonly retryable: boolean;

  constructor(params: {
    readonly status: number;
    readonly body: string;
    readonly retryable: boolean;
  }) {
    super(`NASA request failed with HTTP ${params.status}`);
    this.name = "NasaHttpError";
    this.status = params.status;
    this.body = params.body;
    this.retryable = params.retryable;
  }
}

export class NasaTimeoutError extends NasaClientError {
  constructor(readonly timeoutMs: number) {
    super(`NASA request timed out after ${timeoutMs}ms`);
    this.name = "NasaTimeoutError";
  }
}

export class NasaValidationError extends NasaClientError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "NasaValidationError";
  }
}
