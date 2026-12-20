CREATE TABLE hod_org (
 id TEXT PRIMARY KEY NOT NULL, rev INTEGER NOT NULL, body BLOB NOT NULL, updated TEXT NOT NULL, name TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE hod_member (
 principal TEXT NOT NULL, org TEXT NOT NULL, user_id TEXT NOT NULL, PRIMARY KEY(principal,org,user_id)
);
--> statement-breakpoint
CREATE TABLE hod_revision (
 org TEXT NOT NULL, rev INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, at TEXT NOT NULL, prior BLOB NOT NULL,
 PRIMARY KEY(org,rev)
);
--> statement-breakpoint
CREATE TABLE hod_delivery (id TEXT PRIMARY KEY, state TEXT NOT NULL, attempts INTEGER NOT NULL, updated INTEGER NOT NULL, value TEXT NOT NULL DEFAULT '');
