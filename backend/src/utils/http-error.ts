export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Stable machine-readable reason (for example `AI_QUOTA_USER`) that clients can branch on. */
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
