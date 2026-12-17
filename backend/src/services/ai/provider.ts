/**
 * The AI gateway talks to a model only through this interface, so the provider (Gemini today) can be swapped
 * without touching routes, quotas or validation.
 */

/** A minimal JSON-schema subset that Gemini's structured output accepts. */
export interface JsonSchema {
  type: 'OBJECT' | 'ARRAY' | 'STRING' | 'INTEGER' | 'NUMBER' | 'BOOLEAN';
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  enum?: string[];
  nullable?: boolean;
  description?: string;
}

export interface AiJsonRequest {
  /** Fixed instructions. Never contains user text. */
  system: string;
  /** The task input, with any user-provided text clearly delimited as data. */
  user: string;
  schema: JsonSchema;
}

export type AiFailureKind =
  /** Provider overloaded, unreachable or timed out. */
  | 'unavailable'
  /** Provider rate or quota limit reached. */
  | 'quota'
  /** The key or request was rejected (misconfiguration). */
  | 'auth'
  /** The model answered but not with usable JSON. */
  | 'bad_response';

export class AiProviderError extends Error {
  constructor(
    public readonly kind: AiFailureKind,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export interface AiProvider {
  readonly name: string;
  /** Returns the model's answer parsed as JSON. Throws {@link AiProviderError}. */
  generateJson(request: AiJsonRequest): Promise<unknown>;
}
