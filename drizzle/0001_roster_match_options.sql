ALTER TABLE pace_rooms ADD COLUMN best_of INTEGER NOT NULL DEFAULT 3 CHECK (best_of IN (3, 5));
--> statement-breakpoint
CREATE TABLE pace_seats_next (
  code TEXT NOT NULL REFERENCES pace_rooms(code) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK (seat IN (0, 1)),
  seat_key TEXT NOT NULL UNIQUE,
  fighter INTEGER NOT NULL DEFAULT 0 CHECK (fighter BETWEEN 0 AND 6),
  costume INTEGER NOT NULL DEFAULT 0 CHECK (costume BETWEEN 0 AND 3),
  ready INTEGER NOT NULL DEFAULT 0 CHECK (ready IN (0, 1)),
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (code, seat)
);
--> statement-breakpoint
INSERT INTO pace_seats_next(code, seat, seat_key, fighter, costume, ready, last_seen)
SELECT code, seat, seat_key, fighter, 0, ready, last_seen FROM pace_seats;
--> statement-breakpoint
DROP TABLE pace_seats;
--> statement-breakpoint
ALTER TABLE pace_seats_next RENAME TO pace_seats;
