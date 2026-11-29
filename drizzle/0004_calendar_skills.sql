ALTER TABLE crm_portal_lessons ADD COLUMN format TEXT NOT NULL DEFAULT 'online' CHECK (format IN ('online', 'offline'));
--> statement-breakpoint
ALTER TABLE crm_portal_lessons ADD COLUMN topic_ids TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(topic_ids));
--> statement-breakpoint
CREATE VIEW crm_active_calendar AS
SELECT id, workspace_id, tutor_id, student_id,
  CASE WHEN workspace_id LIKE 'browser:%' THEN substr(workspace_id, 1, 72) ELSE workspace_id END AS calendar_id,
  CAST(ROUND((julianday(start_at) - 2440587.5) * 86400000) AS INTEGER) AS start_ms,
  CAST(ROUND((julianday(start_at) - 2440587.5) * 86400000) AS INTEGER) + duration * 60000 AS end_ms
FROM crm_portal_lessons WHERE cancelled_at IS NULL;
--> statement-breakpoint
CREATE TRIGGER crm_calendar_prevent_insert_conflict
BEFORE INSERT ON crm_portal_lessons
WHEN NEW.cancelled_at IS NULL AND EXISTS (
  SELECT 1 FROM crm_active_calendar AS occupied
  WHERE occupied.calendar_id = CASE WHEN NEW.workspace_id LIKE 'browser:%' THEN substr(NEW.workspace_id, 1, 72) ELSE NEW.workspace_id END
    AND (occupied.tutor_id = NEW.tutor_id OR occupied.student_id = NEW.student_id)
    AND occupied.start_ms < CAST(ROUND((julianday(NEW.start_at) - 2440587.5) * 86400000) AS INTEGER) + NEW.duration * 60000
    AND occupied.end_ms > CAST(ROUND((julianday(NEW.start_at) - 2440587.5) * 86400000) AS INTEGER)
)
BEGIN
  SELECT RAISE(ABORT, 'calendar_conflict');
END;
--> statement-breakpoint
CREATE TRIGGER crm_calendar_prevent_update_conflict
BEFORE UPDATE OF start_at, duration ON crm_portal_lessons
WHEN NEW.cancelled_at IS NULL AND EXISTS (
  SELECT 1 FROM crm_active_calendar AS occupied
  WHERE occupied.id != NEW.id
    AND occupied.calendar_id = CASE WHEN NEW.workspace_id LIKE 'browser:%' THEN substr(NEW.workspace_id, 1, 72) ELSE NEW.workspace_id END
    AND (occupied.tutor_id = NEW.tutor_id OR occupied.student_id = NEW.student_id)
    AND occupied.start_ms < CAST(ROUND((julianday(NEW.start_at) - 2440587.5) * 86400000) AS INTEGER) + NEW.duration * 60000
    AND occupied.end_ms > CAST(ROUND((julianday(NEW.start_at) - 2440587.5) * 86400000) AS INTEGER)
)
BEGIN
  SELECT RAISE(ABORT, 'calendar_conflict');
END;
--> statement-breakpoint
CREATE TABLE crm_skill_requests (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES crm_workspace(user_id) ON DELETE CASCADE,
  track_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  hours REAL NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined')),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  lesson_id TEXT REFERENCES crm_portal_lessons(id) ON DELETE SET NULL,
  UNIQUE (workspace_id, track_id, student_id, topic_id)
);
--> statement-breakpoint
CREATE INDEX crm_skill_requests_workspace ON crm_skill_requests (workspace_id, track_id, student_id, status);
