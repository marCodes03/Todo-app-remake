import { createApp } from './app.js';
import { env } from './config/env.js';
import { purgeExpiredRefreshTokens } from './services/token.service.js';

const SIX_HOURS = 6 * 60 * 60 * 1000;

async function purge() {
  try {
    const removed = await purgeExpiredRefreshTokens();
    if (removed) console.log(`Purged ${removed} expired refresh token(s)`);
  } catch (err) {
    console.error('Refresh-token purge failed:', err instanceof Error ? err.message : err);
  }
}

createApp().listen(env.port, () => {
  console.log(`Aether API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  void purge();
  setInterval(purge, SIX_HOURS).unref();
});
