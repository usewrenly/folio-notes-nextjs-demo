CREATE TABLE users (
 id uuid PRIMARY KEY,
 email varchar(254) NOT NULL UNIQUE,
 password_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE sessions (
 token_hash varchar(64) PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX sessions_user_idx ON sessions(user_id);
--> statement-breakpoint
CREATE TABLE notes (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title varchar(160) NOT NULL,
 body text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT notes_title_check CHECK (length(trim(title)) > 0),
 CONSTRAINT notes_body_check CHECK (length(body) <= 100000)
);
--> statement-breakpoint
CREATE INDEX notes_owner_updated_idx ON notes(user_id, updated_at DESC);
