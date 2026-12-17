import { Router } from 'express';
import * as tasks from '../controllers/task.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

export const taskRouter = Router();
taskRouter.use(requireAuth);

taskRouter.get('/', tasks.listTasks);
taskRouter.post('/', tasks.createTask);
taskRouter.get('/:id', tasks.getTask);
taskRouter.put('/:id', tasks.updateTask);
taskRouter.delete('/:id', tasks.deleteTask);

export const pomodoroRouter = Router();
pomodoroRouter.use(requireAuth);

pomodoroRouter.get('/', tasks.listPomodoros);
pomodoroRouter.post('/', tasks.logPomodoro);
