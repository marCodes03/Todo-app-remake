import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as taskService from '../services/task.service.js';
import * as pomodoroService from '../services/pomodoro.service.js';
import { dateString, parseOrThrow, parseUuidParam, timeString, uuid } from '../utils/validation.js';

const subtaskSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(1, 'is required').max(255),
  completed: z.boolean().optional(),
});

const taskFields = {
  title: z.string().trim().min(1, 'is required').max(255),
  description: z.string().max(5000).optional(),
  statusCode: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
  priorityCode: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  dueDate: dateString.nullable().optional(),
  dueTime: timeString.nullable().optional(),
  estimatedPomodoros: z.number().int().min(1).max(20).optional(),
  completedPomodoros: z.number().int().min(0).max(10_000).optional(),
  position: z.number().int().min(0).max(1_000_000).optional(),
  archived: z.boolean().optional(),
  completedDate: z.iso.datetime({ offset: true }).nullable().optional(),
  subtasks: z.array(subtaskSchema).max(50).optional(),
};

export const createTaskSchema = z.object({ id: uuid.optional(), ...taskFields });
export const updateTaskSchema = z.object(taskFields).partial();
const MAX_RANGE_DAYS = 366;
export const rangeQuerySchema = z
  .object({ from: dateString.optional(), to: dateString.optional() })
  .refine(
    (r) => !r.from || !r.to || (Date.parse(`${r.to}T00:00:00Z`) - Date.parse(`${r.from}T00:00:00Z`)) / 86_400_000 <= MAX_RANGE_DAYS,
    { message: `date range must not exceed ${MAX_RANGE_DAYS} days` },
  );

export const listTasks: RequestHandler = async (req, res) => {
  const range = parseOrThrow(rangeQuerySchema, req.query);
  res.json({ success: true, data: { tasks: await taskService.listTasks(req.user!.id, range) } });
};

export const getTask: RequestHandler = async (req, res) => {
  const task = await taskService.getTask(req.user!.id, parseUuidParam(req.params['id']));
  res.json({ success: true, data: { task } });
};

export const createTask: RequestHandler = async (req, res) => {
  const body = parseOrThrow(createTaskSchema, req.body);
  res.status(201).json({ success: true, data: { task: await taskService.createTask(req.user!.id, body) } });
};

export const updateTask: RequestHandler = async (req, res) => {
  const patch = parseOrThrow(updateTaskSchema, req.body);
  const task = await taskService.updateTask(req.user!.id, parseUuidParam(req.params['id']), patch);
  res.json({ success: true, data: { task } });
};

export const deleteTask: RequestHandler = async (req, res) => {
  await taskService.deleteTask(req.user!.id, parseUuidParam(req.params['id']));
  res.json({ success: true, data: null });
};

// ---- pomodoros
export const logPomodoroSchema = z.object({
  id: uuid.optional(),
  taskId: uuid.nullable().optional(),
  durationMinutes: z.number().int().min(1).max(240),
  mode: z.enum(['Focus', 'ShortBreak', 'LongBreak']),
  completedAt: z.iso.datetime({ offset: true }).optional(),
});
const pomodoroRangeSchema = z.object({
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

export const logPomodoro: RequestHandler = async (req, res) => {
  const body = parseOrThrow(logPomodoroSchema, req.body);
  res.status(201).json({ success: true, data: { log: await pomodoroService.logPomodoro(req.user!.id, body) } });
};

export const listPomodoros: RequestHandler = async (req, res) => {
  const range = parseOrThrow(pomodoroRangeSchema, req.query);
  res.json({ success: true, data: { logs: await pomodoroService.listPomodoros(req.user!.id, range) } });
};
