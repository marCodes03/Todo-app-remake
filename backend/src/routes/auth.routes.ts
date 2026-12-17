import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireTrustedOrigin } from '../middlewares/origin.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

export const authRouter = Router();

authRouter.post('/signup', validateBody(auth.signupSchema), auth.signup);
authRouter.post('/login', validateBody(auth.loginSchema), auth.login);
// Cookie-authenticated: guard against cross-site requests.
authRouter.post('/refresh', requireTrustedOrigin, auth.refresh);
authRouter.post('/logout', requireTrustedOrigin, auth.logout);
authRouter.get('/me', requireAuth, auth.me);
authRouter.post(
  '/change-password',
  requireAuth,
  validateBody(auth.changePasswordSchema),
  auth.changePassword,
);
