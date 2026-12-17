import { Router } from 'express';
import * as notes from '../controllers/note.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

export const noteRouter = Router();
noteRouter.use(requireAuth);

noteRouter.get('/', notes.listNotes);
noteRouter.post('/', notes.createNote);
noteRouter.get('/:id', notes.getNote);
noteRouter.put('/:id', notes.updateNote);
noteRouter.delete('/:id', notes.deleteNote);
