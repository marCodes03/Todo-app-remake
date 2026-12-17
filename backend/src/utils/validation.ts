import { z } from 'zod';
import { HttpError } from './http-error.js';

export const uuid = z.string().uuid('must be a UUID');

/** `YYYY-MM-DD`, and a real calendar date (rejects 2026-02-31). */
export const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
  }, 'must be a real date');

/** 24-hour `HH:mm`. */
export const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:mm');

export function parseUuidParam(value: string | string[] | undefined, name = 'id'): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new HttpError(400, `${name} must be a UUID`);
  return parsed.data;
}

/** Parses a query/body object with a schema, converting failures into a 400. */
export function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => `${i.path.join('.') || 'value'}: ${i.message}`)
      .join('; ');
    throw new HttpError(400, message);
  }
  return result.data;
}
