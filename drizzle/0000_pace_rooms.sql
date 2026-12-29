CREATE TABLE pace_rooms (
  code TEXT PRIMARY KEY NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0,
  match_no INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL DEFAULT 0,
  touched INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE pace_seats (
  code TEXT NOT NULL REFERENCES pace_rooms(code) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK (seat IN (0, 1)),
  seat_key TEXT NOT NULL UNIQUE,
  fighter INTEGER NOT NULL DEFAULT 0 CHECK (fighter BETWEEN 0 AND 2),
  ready INTEGER NOT NULL DEFAULT 0 CHECK (ready IN (0, 1)),
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (code, seat)
);
--> statement-breakpoint
CREATE TABLE pace_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL REFERENCES pace_rooms(code) ON DELETE CASCADE,
  sender INTEGER NOT NULL CHECK (sender IN (0, 1)),
  session_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('offer', 'answer')),
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX pace_signals_room_id ON pace_signals(code, id);
--> statement-breakpoint
CREATE INDEX pace_rooms_touched ON pace_rooms(touched);
