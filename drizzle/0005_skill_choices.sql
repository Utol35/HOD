CREATE TABLE crm_skill_choices (
  workspace_id TEXT NOT NULL REFERENCES crm_workspace(user_id) ON DELETE CASCADE,
  track_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  title TEXT NOT NULL,
  topic_ids TEXT NOT NULL CHECK (json_valid(topic_ids)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, track_id, student_id)
);
