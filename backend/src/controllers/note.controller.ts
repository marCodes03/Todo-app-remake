import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as noteService from '../services/note.service.js';
import { parseOrThrow, parseUuidParam, uuid } from '../utils/validation.js';

/** Largest note body accepted, in characters. The database enforces the same limit. */
export const NOTE_CONTENT_MAX = 200_000;

const noteFields = {
  title: z.string().trim().max(255).optional(),
  content: z.string().max(NOTE_CONTENT_MAX).optional(),
  extractedKeys: z.array(z.string().max(300)).max(500).optional(),
};

export const createNoteSchema = z.object({ id: uuid.optional(), ...noteFields });
export const updateNoteSchema = z.object(noteFields);

export const listNotes: RequestHandler = async (req, res) => {
  res.json({ success: true, data: { notes: await noteService.listNotes(req.user!.id) } });
};

export const getNote: RequestHandler = async (req, res) => {
  const note = await noteService.getNote(req.user!.id, parseUuidParam(req.params['id']));
  res.json({ success: true, data: { note } });
};

export const createNote: RequestHandler = async (req, res) => {
  const body = parseOrThrow(createNoteSchema, req.body);
  res.status(201).json({ success: true, data: { note: await noteService.createNote(req.user!.id, body) } });
};

export const updateNote: RequestHandler = async (req, res) => {
  const patch = parseOrThrow(updateNoteSchema, req.body);
  const note = await noteService.updateNote(req.user!.id, parseUuidParam(req.params['id']), patch);
  res.json({ success: true, data: { note } });
};

export const deleteNote: RequestHandler = async (req, res) => {
  await noteService.deleteNote(req.user!.id, parseUuidParam(req.params['id']));
  res.json({ success: true, data: null });
};
