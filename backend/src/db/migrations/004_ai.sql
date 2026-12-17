-- Aether Productivity Suite: 004 AI gateway (Phase 5).
-- Cloud AI is opt-in per user: the server refuses AI calls until ai_consent_at is set, and clearing it withdraws consent.
-- ai_usage counts requests that reached the provider, per user per UTC day, so daily quotas survive restarts
-- and hold across several server instances.

ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_consent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS ai_usage (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL,
  requests INT NOT NULL DEFAULT 0 CHECK (requests >= 0),
  PRIMARY KEY (user_id, usage_date)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_date ON ai_usage(usage_date);
