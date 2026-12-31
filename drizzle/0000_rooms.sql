CREATE TABLE live_rooms (
  code TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  payload TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX live_expiry ON live_rooms(expires);
--> statement-breakpoint
CREATE TABLE room_limit (
  bucket TEXT PRIMARY KEY NOT NULL,
  expires INTEGER NOT NULL,
  actions INTEGER NOT NULL
);
