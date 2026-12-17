import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';

export interface NoteDto {
  id: string;
  title: string;
  content: string;
  extractedKeys: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteInput {
  id?: string | undefined;
  title?: string | undefined;
  content?: string | undefined;
  extractedKeys?: string[] | undefined;
}

interface Row {
  id: string;
  title: string;
  content: string;
  extracted_keys: string[];
  created_at: Date;
  updated_at: Date;
}

const COLUMNS = 'id, title, content, extracted_keys, created_at, updated_at';

const toDto = (r: Row): NoteDto => ({
  id: r.id,
  title: r.title,
  content: r.content,
  extractedKeys: r.extracted_keys,
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
});

export async function listNotes(userId: string): Promise<NoteDto[]> {
  const { rows } = await pool.query<Row>(
    `SELECT ${COLUMNS} FROM notes WHERE user_id = $1 AND deleted_at IS NULL ORDER BY updated_at DESC, id`,
    [userId],
  );
  return rows.map(toDto);
}

export async function getNote(userId: string, id: string): Promise<NoteDto> {
  const { rows } = await pool.query<Row>(
    `SELECT ${COLUMNS} FROM notes WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
    [id, userId],
  );
  if (!rows[0]) throw new HttpError(404, 'Note not found');
  return toDto(rows[0]);
}

export async function createNote(userId: string, input: NoteInput): Promise<NoteDto> {
  try {
    const { rows } = await pool.query<Row>(
      `INSERT INTO notes (id, user_id, title, content, extracted_keys)
       VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, COALESCE($3, 'Untitled Note'), $4, $5)
       RETURNING ${COLUMNS}`,
      [input.id ?? null, userId, input.title ?? null, input.content ?? '', input.extractedKeys ?? []],
    );
    return toDto(rows[0]!);
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw new HttpError(409, 'A note with this id already exists');
    throw err;
  }
}

export async function updateNote(userId: string, id: string, patch: Omit<NoteInput, 'id'>): Promise<NoteDto> {
  const sets: string[] = [];
  const params: unknown[] = [id, userId];
  if (patch.title !== undefined) {
    params.push(patch.title);
    sets.push(`title = $${params.length}`);
  }
  if (patch.content !== undefined) {
    params.push(patch.content);
    sets.push(`content = $${params.length}`);
  }
  if (patch.extractedKeys !== undefined) {
    params.push(patch.extractedKeys);
    sets.push(`extracted_keys = $${params.length}`);
  }
  sets.push('updated_at = NOW()');
  const { rows } = await pool.query<Row>(
    `UPDATE notes SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING ${COLUMNS}`,
    params,
  );
  if (!rows[0]) throw new HttpError(404, 'Note not found');
  return toDto(rows[0]);
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  const res = await pool.query(
    'UPDATE notes SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL',
    [id, userId],
  );
  if (res.rowCount === 0) throw new HttpError(404, 'Note not found');
}
