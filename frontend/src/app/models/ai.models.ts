import type { ParsedTask } from '../utils/task-parser';

/** Where an answer came from. The UI always shows this so the user knows whether their text left the device. */
export type AiSource = 'cloud' | 'local';

/** `GET /api/v1/ai/status`: what the server offers and this user's allowance. */
export interface AiStatus {
  /** The server has a provider configured and the kill switch is on. */
  available: boolean;
  /** This user agreed to send task and note text to the provider. */
  consent: boolean;
  used: number;
  limit: number;
  remaining: number;
  /** When the daily allowance resets (ISO 8601). */
  resetsAt: string;
}

export interface AiResult<T> {
  value: T;
  source: AiSource;
  /** Set when cloud AI was expected but the local helper answered instead (for example "daily limit reached"). */
  notice?: string;
}

export interface TaskPreview extends ParsedTask {
  state: 'pending' | 'added' | 'dismissed';
  source: AiSource;
}

export type AiMessageKind = 'text' | 'taskPreview' | 'recommendation' | 'deconstructPick';

/** A chat message stored in the per-user Dexie database. */
export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  kind: AiMessageKind;
  /** Plain text. It is always rendered as text, never as HTML. */
  text: string;
  timestamp: string;
  source?: AiSource;
  /** Set when the local helper answered although cloud AI was expected (for example "daily limit reached"). */
  notice?: string;
  taskPreview?: TaskPreview;
  recommendation?: { taskId: string; title: string; reason: string };
  picks?: { taskId: string; title: string }[];
}

export const MAX_STORED_MESSAGES = 100;
export const MAX_MESSAGE_LENGTH = 2000;
