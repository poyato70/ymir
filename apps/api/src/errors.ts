export class SceneApiError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number, options?: ErrorOptions) {
    super(message, options);
    this.name = "SceneApiError";
    this.statusCode = statusCode;
  }
}
