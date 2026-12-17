-- Aether Productivity Suite: 002 tasks, subtasks, pomodoro logs (Phase 2).
-- Soft deletes (deleted_at) and updated_at on every row so Phase 6 sync can propagate edits and deletes.
-- Due dates/times are floating local values (no time zone); NULL due_time means all-day.

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status_code VARCHAR(50) NOT NULL DEFAULT 'TODO' CHECK (status_code IN ('TODO','IN_PROGRESS','DONE')),
  priority_code VARCHAR(50) NOT NULL DEFAULT 'MEDIUM' CHECK (priority_code IN ('HIGH','MEDIUM','LOW')),
  due_date DATE,
  due_time TIME,
  estimated_pomodoros INT NOT NULL DEFAULT 2 CHECK (estimated_pomodoros BETWEEN 1 AND 20),
  completed_pomodoros INT NOT NULL DEFAULT 0 CHECK (completed_pomodoros >= 0),
  position INT NOT NULL DEFAULT 0,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  completed_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_updated ON tasks(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_tasks_user_due ON tasks(user_id, due_date) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS subtasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  order_index INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks(task_id);

CREATE TABLE IF NOT EXISTS pomodoro_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
  mode VARCHAR(20) NOT NULL CHECK (mode IN ('Focus','ShortBreak','LongBreak')),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pomodoro_logs_user_updated ON pomodoro_logs(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_pomodoro_logs_user_completed ON pomodoro_logs(user_id, completed_at);
