-- Aether Productivity Suite: 003 notes (Phase 3).
-- Soft delete + updated_at so Phase 6 sync can propagate edits and deletes.
-- extracted_keys remembers which "- [ ]" lines were already turned into tasks, so extraction is idempotent.

CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL DEFAULT 'Untitled Note',
  content TEXT NOT NULL DEFAULT '' CHECK (char_length(content) <= 200000),
  extracted_keys TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON notes(user_id, updated_at);
