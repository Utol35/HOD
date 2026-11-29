ALTER TABLE crm_portal_lessons ADD COLUMN reserve_slot_id TEXT;
--> statement-breakpoint
ALTER TABLE crm_portal_lessons ADD COLUMN reserve_purpose TEXT CHECK (reserve_purpose IN ('catch_up', 'optional'));
--> statement-breakpoint
ALTER TABLE crm_portal_lessons ADD COLUMN skill_request_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX crm_calendar_reserved_slot ON crm_portal_lessons (workspace_id, track_id, student_id, reserve_slot_id)
  WHERE reserve_slot_id IS NOT NULL AND cancelled_at IS NULL;
