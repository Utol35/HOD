CREATE TABLE crm_portal_invites (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES crm_workspace(user_id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'parent', 'tutor')),
  student_id TEXT,
  track_id TEXT,
  tutor_id TEXT,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  CHECK (
    (role = 'tutor' AND tutor_id IS NOT NULL AND student_id IS NULL AND track_id IS NULL)
    OR (role IN ('student', 'parent') AND tutor_id IS NULL AND student_id IS NOT NULL AND track_id IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE INDEX crm_portal_invites_workspace ON crm_portal_invites (workspace_id, created_at);
--> statement-breakpoint
CREATE TABLE crm_portal_lessons (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES crm_workspace(user_id) ON DELETE CASCADE,
  track_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  tutor_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  start_at TEXT NOT NULL,
  duration INTEGER NOT NULL CHECK (duration BETWEEN 15 AND 240),
  created_at TEXT NOT NULL,
  cancelled_at TEXT
);
--> statement-breakpoint
CREATE INDEX crm_portal_lessons_workspace ON crm_portal_lessons (workspace_id, start_at);
--> statement-breakpoint
CREATE INDEX crm_portal_lessons_track ON crm_portal_lessons (workspace_id, track_id, student_id, start_at);
--> statement-breakpoint
CREATE INDEX crm_portal_lessons_tutor ON crm_portal_lessons (workspace_id, tutor_id, start_at);
--> statement-breakpoint
CREATE TABLE crm_portal_reports (
  lesson_id TEXT PRIMARY KEY NOT NULL REFERENCES crm_portal_lessons(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (json_valid(content)),
  updated_at TEXT NOT NULL
);
