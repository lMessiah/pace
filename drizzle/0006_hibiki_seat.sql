CREATE TABLE pace_seats_hibiki_next (
  code TEXT NOT NULL REFERENCES pace_rooms(code) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK (seat IN (0, 1)),
  seat_key TEXT NOT NULL UNIQUE,
  fighter INTEGER NOT NULL DEFAULT 0 CHECK (fighter BETWEEN 0 AND 9 OR fighter IN (12, 13)),
  costume INTEGER NOT NULL DEFAULT 0 CHECK (costume BETWEEN 0 AND 3),
  ready INTEGER NOT NULL DEFAULT 0 CHECK (ready IN (0, 1)),
  last_seen INTEGER NOT NULL,
  relay TEXT,
  PRIMARY KEY (code, seat)
);
--> statement-breakpoint
INSERT INTO pace_seats_hibiki_next(code, seat, seat_key, fighter, costume, ready, last_seen, relay)
SELECT code, seat, seat_key, fighter, costume, ready, last_seen, relay FROM pace_seats;
--> statement-breakpoint
DROP TABLE pace_seats;
--> statement-breakpoint
ALTER TABLE pace_seats_hibiki_next RENAME TO pace_seats;
