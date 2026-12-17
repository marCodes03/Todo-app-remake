import { Router } from 'express';
import { createAiController } from '../controllers/ai.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import type { AiGateway } from '../services/ai/gateway.js';

export function createAiRouter(gateway: AiGateway): Router {
  const ai = createAiController(gateway);
  const router = Router();
  router.use(requireAuth);

  router.get('/status', ai.status);
  router.put('/consent', ai.setConsent);
  router.post('/parse-task', ai.parseTask);
  router.post('/deconstruct', ai.deconstruct);
  router.post('/summarize-note', ai.summarizeNote);
  router.post('/chat', ai.chat);
  return router;
}
