import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';

export type StatusCode = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type PriorityCode = 'HIGH' | 'MEDIUM' | 'LOW';

export interface SubtaskDto {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskDto {
  id: string;
  title: string;
  description: string;
  statusCode: StatusCode;
  priorityCode: PriorityCode;
  dueDate: string | null;
  dueTime: string | null;
  estimatedPomodoros: number;
  completedPomodoros: number;
  position: number;
  archived: boolean;
  completedDate: string | null;
  createdAt: string;
  updatedAt: string;
  subtasks: SubtaskDto[];
}

export interface SubtaskInput {
  id?: string | undefined;
  title: string;
  completed?: boolean | undefined;
}

export interface TaskInput {
  id?: string | undefined;
  title: string;
  description?: string | undefined;
  statusCode?: StatusCode | undefined;
  priorityCode?: PriorityCode | undefined;
  dueDate?: string | null | undefined;
  dueTime?: string | null | undefined;
  estimatedPomodoros?: number | undefined;
  completedPomodoros?: number | undefined;
  position?: number | undefined;
  archived?: boolean | undefined;
  completedDate?: string | null | undefined;
  subtasks?: SubtaskInput[] | undefined;
}

export type TaskPatch = Partial<Omit<TaskInput, 'id'>>;

interface TaskRow {
  id: string;
  title: string;
  description: string;
  status_code: StatusCode;
  priority_code: PriorityCode;
  due_date: string | null;
  due_time: string | null;
  estimated_pomodoros: number;
  completed_pomodoros: number;
  position: number;
  archived: boolean;
  completed_date: Date | null;
  created_at: Date;
  updated_at: Date;
}

// DATE and TIME are formatted in SQL so the driver cannot shift them through a time zone.
const TASK_COLUMNS = `id, title, description, status_code, priority_code,
  to_char(due_date, 'YYYY-MM-DD') AS due_date, to_char(due_time, 'HH24:MI') AS due_time,
  estimated_pomodoros, completed_pomodoros, position, archived, completed_date, created_at, updated_at`;

const toTask = (row: TaskRow, subtasks: SubtaskDto[]): TaskDto => ({
  id: row.id,
  title: row.title,
  description: row.description,
  statusCode: row.status_code,
  priorityCode: row.priority_code,
  dueDate: row.due_date,
  dueTime: row.due_time,
  estimatedPomodoros: row.estimated_pomodoros,
  completedPomodoros: row.completed_pomodoros,
  position: row.position,
  archived: row.archived,
  completedDate: row.completed_date?.toISOString() ?? null,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
  subtasks,
});

async function loadSubtasks(
  client: Pick<PoolClient, 'query'>,
  taskIds: string[],
): Promise<Map<string, SubtaskDto[]>> {
  const map = new Map<string, SubtaskDto[]>();
  if (!taskIds.length) return map;
  const { rows } = await client.query<{ id: string; task_id: string; title: string; completed: boolean }>(
    `SELECT id, task_id, title, completed FROM subtasks
     WHERE task_id = ANY($1::uuid[]) AND deleted_at IS NULL
     ORDER BY order_index, id`,
    [taskIds],
  );
  for (const r of rows) {
    const list = map.get(r.task_id) ?? [];
    list.push({ id: r.id, title: r.title, completed: r.completed });
    map.set(r.task_id, list);
  }
  return map;
}

export async function listTasks(
  userId: string,
  range: { from?: string | undefined; to?: string | undefined } = {},
): Promise<TaskDto[]> {
  const params: unknown[] = [userId];
  let where = 'user_id = $1 AND deleted_at IS NULL';
  if (range.from) {
    params.push(range.from);
    where += ` AND due_date >= $${params.length}::date`;
  }
  if (range.to) {
    params.push(range.to);
    where += ` AND due_date <= $${params.length}::date`;
  }
  const { rows } = await pool.query<TaskRow>(
    `SELECT ${TASK_COLUMNS} FROM tasks WHERE ${where} ORDER BY position, created_at, id`,
    params,
  );
  const subs = await loadSubtasks(pool, rows.map((r) => r.id));
  return rows.map((r) => toTask(r, subs.get(r.id) ?? []));
}

async function getOwnedTask(
  client: Pick<PoolClient, 'query'>,
  userId: string,
  id: string,
  lock = false,
): Promise<TaskDto> {
  const { rows } = await client.query<TaskRow>(
    `SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`,
    [id, userId],
  );
  const row = rows[0];
  if (!row) throw new HttpError(404, 'Task not found');
  const subs = await loadSubtasks(client, [id]);
  return toTask(row, subs.get(id) ?? []);
}

export const getTask = (userId: string, id: string) => getOwnedTask(pool, userId, id);

/** Done tasks carry a completion time; any other status clears it. */
function resolveCompletedDate(
  status: StatusCode,
  provided: string | null | undefined,
  existing: string | null,
): string | null {
  if (status !== 'DONE') return null;
  return provided ?? existing ?? new Date().toISOString();
}

async function replaceSubtasks(client: PoolClient, taskId: string, subtasks: SubtaskInput[]) {
  const keep: string[] = [];
  for (const [index, s] of subtasks.entries()) {
    const completed = s.completed ?? false;
    // A client-supplied id may only ever touch this task's own subtasks.
    const { rows } = s.id
      ? await client.query<{ id: string }>(
          `INSERT INTO subtasks (id, task_id, title, completed, order_index)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE
             SET title = EXCLUDED.title, completed = EXCLUDED.completed,
                 order_index = EXCLUDED.order_index, deleted_at = NULL, updated_at = NOW()
             WHERE subtasks.task_id = EXCLUDED.task_id
           RETURNING id`,
          [s.id, taskId, s.title, completed, index],
        )
      : await client.query<{ id: string }>(
          `INSERT INTO subtasks (task_id, title, completed, order_index)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [taskId, s.title, completed, index],
        );
    if (!rows[0]) throw new HttpError(409, 'Subtask id belongs to another task');
    keep.push(rows[0].id);
  }
  await client.query(
    `UPDATE subtasks SET deleted_at = NOW(), updated_at = NOW()
     WHERE task_id = $1 AND deleted_at IS NULL AND NOT (id = ANY($2::uuid[]))`,
    [taskId, keep],
  );
}

async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function createTask(userId: string, input: TaskInput): Promise<TaskDto> {
  const status = input.statusCode ?? 'TODO';
  const completedDate = resolveCompletedDate(status, input.completedDate, null);
  try {
    return await withTransaction(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO tasks (id, user_id, title, description, status_code, priority_code, due_date, due_time,
           estimated_pomodoros, completed_pomodoros, position, archived, completed_date)
         VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7::date, $8::time, $9, $10, $11, $12, $13)
         RETURNING id`,
        [
          input.id ?? null,
          userId,
          input.title,
          input.description ?? '',
          status,
          input.priorityCode ?? 'MEDIUM',
          input.dueDate ?? null,
          input.dueTime ?? null,
          input.estimatedPomodoros ?? 2,
          input.completedPomodoros ?? 0,
          input.position ?? 0,
          input.archived ?? false,
          completedDate,
        ],
      );
      const id = rows[0]!.id;
      if (input.subtasks?.length) await replaceSubtasks(client, id, input.subtasks);
      return getOwnedTask(client, userId, id);
    });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'A task with this id already exists');
    throw err;
  }
}

// Whitelisted API field -> column (+ cast). Never interpolate client keys into SQL.
const PATCH_COLUMNS: Record<string, string> = {
  title: 'title = $#',
  description: 'description = $#',
  statusCode: 'status_code = $#',
  priorityCode: 'priority_code = $#',
  dueDate: 'due_date = $#::date',
  dueTime: 'due_time = $#::time',
  estimatedPomodoros: 'estimated_pomodoros = $#',
  completedPomodoros: 'completed_pomodoros = $#',
  position: 'position = $#',
  archived: 'archived = $#',
};

export async function updateTask(userId: string, id: string, patch: TaskPatch): Promise<TaskDto> {
  return withTransaction(async (client) => {
    const current = await getOwnedTask(client, userId, id, true);

    const sets: string[] = [];
    const params: unknown[] = [id, userId];
    const record = patch as Record<string, unknown>;
    for (const [key, template] of Object.entries(PATCH_COLUMNS)) {
      if (record[key] === undefined) continue;
      params.push(record[key]);
      sets.push(template.replace('#', String(params.length)));
    }

    const status = patch.statusCode ?? current.statusCode;
    params.push(resolveCompletedDate(status, patch.completedDate, current.completedDate));
    sets.push(`completed_date = $${params.length}`);
    sets.push('updated_at = NOW()');

    await client.query(`UPDATE tasks SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2`, params);
    if (patch.subtasks) await replaceSubtasks(client, id, patch.subtasks);
    return getOwnedTask(client, userId, id);
  });
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  const res = await pool.query(
    'UPDATE tasks SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
    [id, userId],
  );
  if (res.rowCount === 0) throw new HttpError(404, 'Task not found');
}

/** Used by pomodoro logging to confirm a task belongs to the caller. */
export async function assertOwnsTask(userId: string, id: string): Promise<void> {
  const { rowCount } = await pool.query(
    'SELECT 1 FROM tasks WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
    [id, userId],
  );
  if (!rowCount) throw new HttpError(404, 'Task not found');
}
