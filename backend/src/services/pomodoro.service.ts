import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';
import { assertOwnsTask } from './task.service.js';

export type PomodoroMode = 'Focus' | 'ShortBreak' | 'LongBreak';

export interface PomodoroLogDto {
  id: string;
  taskId: string | null;
  durationMinutes: number;
  mode: PomodoroMode;
  completedAt: string;
}

export interface PomodoroLogInput {
  id?: string | undefined;
  taskId?: string | null | undefined;
  durationMinutes: number;
  mode: PomodoroMode;
  completedAt?: string | undefined;
}

interface Row {
  id: string;
  task_id: string | null;
  duration_minutes: number;
  mode: PomodoroMode;
  completed_at: Date;
}

const toDto = (r: Row): PomodoroLogDto => ({
  id: r.id,
  taskId: r.task_id,
  durationMinutes: r.duration_minutes,
  mode: r.mode,
  completedAt: r.completed_at.toISOString(),
});

export async function logPomodoro(userId: string, input: PomodoroLogInput): Promise<PomodoroLogDto> {
  if (input.taskId) await assertOwnsTask(userId, input.taskId);
  try {
    const { rows } = await pool.query<Row>(
      `INSERT INTO pomodoro_logs (id, user_id, task_id, duration_minutes, mode, completed_at)
       VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, COALESCE($6::timestamptz, NOW()))
       RETURNING id, task_id, duration_minutes, mode, completed_at`,
      [input.id ?? null, userId, input.taskId ?? null, input.durationMinutes, input.mode, input.completedAt ?? null],
    );
    return toDto(rows[0]!);
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'A log with this id already exists');
    throw err;
  }
}

export async function listPomodoros(
  userId: string,
  range: { from?: string | undefined; to?: string | undefined },
): Promise<PomodoroLogDto[]> {
  const params: unknown[] = [userId];
  let where = 'user_id = $1 AND deleted_at IS NULL';
  if (range.from) {
    params.push(range.from);
    where += ` AND completed_at >= $${params.length}::timestamptz`;
  }
  if (range.to) {
    params.push(range.to);
    where += ` AND completed_at < $${params.length}::timestamptz`;
  }
  const { rows } = await pool.query<Row>(
    `SELECT id, task_id, duration_minutes, mode, completed_at FROM pomodoro_logs
     WHERE ${where} ORDER BY completed_at DESC LIMIT 5000`,
    params,
  );
  return rows.map(toDto);
}
