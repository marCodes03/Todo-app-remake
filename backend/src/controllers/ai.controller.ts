import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { AiGateway } from '../services/ai/gateway.js';
import {
  chatInput,
  chatOutput,
  chatPrompt,
  deconstructInput,
  deconstructOutput,
  deconstructPrompt,
  parseTaskInput,
  parseTaskOutput,
  parseTaskPrompt,
  summarizeInput,
  summarizeOutput,
  summarizePrompt,
} from '../services/ai/operations.js';
import { parseOrThrow } from '../utils/validation.js';

const consentInput = z.object({ enabled: z.boolean() });

export function createAiController(gateway: AiGateway) {
  const status: RequestHandler = async (req, res) => {
    res.json({ success: true, data: await gateway.status(req.user!.id) });
  };

  const setConsent: RequestHandler = async (req, res) => {
    const { enabled } = parseOrThrow(consentInput, req.body);
    await gateway.setConsent(req.user!.id, enabled);
    res.json({ success: true, data: await gateway.status(req.user!.id) });
  };

  const parseTask: RequestHandler = async (req, res) => {
    const input = parseOrThrow(parseTaskInput, req.body);
    const task = await gateway.run(req.user!.id, 'parse-task', parseTaskPrompt(input), parseTaskOutput);
    // A time without a date has no meaning in this app.
    res.json({ success: true, data: { task: { ...task, dueTime: task.dueDate ? task.dueTime : null }, usage: await gateway.status(req.user!.id) } });
  };

  const deconstruct: RequestHandler = async (req, res) => {
    const input = parseOrThrow(deconstructInput, req.body);
    const out = await gateway.run(req.user!.id, 'deconstruct', deconstructPrompt(input), deconstructOutput);
    res.json({ success: true, data: { subtasks: out.subtasks, usage: await gateway.status(req.user!.id) } });
  };

  const summarizeNote: RequestHandler = async (req, res) => {
    const input = parseOrThrow(summarizeInput, req.body);
    const out = await gateway.run(req.user!.id, 'summarize-note', summarizePrompt(input), summarizeOutput);
    res.json({ success: true, data: { ...out, usage: await gateway.status(req.user!.id) } });
  };

  const chat: RequestHandler = async (req, res) => {
    const input = parseOrThrow(chatInput, req.body);
    const out = await gateway.run(req.user!.id, 'chat', chatPrompt(input), chatOutput);
    res.json({ success: true, data: { reply: out.reply, usage: await gateway.status(req.user!.id) } });
  };

  return { status, setConsent, parseTask, deconstruct, summarizeNote, chat };
}
