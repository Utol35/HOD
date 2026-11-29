CREATE TABLE crm_workspace (
  user_id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  content TEXT NOT NULL CHECK (json_valid(content)),
  write_token TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE crm_topics (
  user_id TEXT NOT NULL REFERENCES crm_workspace(user_id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  content TEXT NOT NULL CHECK (json_valid(content)),
  PRIMARY KEY (user_id, id)
);
--> statement-breakpoint
CREATE INDEX crm_topics_user_position ON crm_topics (user_id, position);
--> statement-breakpoint
CREATE INDEX crm_topics_user_subject ON crm_topics (user_id, subject_id);
