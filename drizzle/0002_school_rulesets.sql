ALTER TABLE pace_rooms ADD COLUMN rules_json TEXT NOT NULL DEFAULT '{"preset":"standard","hp":[100,100],"timer":5400,"bestOf":3,"shield":true,"airShield":true,"aerialJumps":true,"airDashing":true,"damage":1,"knockback":1,"randomFighters":false,"randomStage":false,"seed":1}';
--> statement-breakpoint
CREATE TABLE pace_seats_school_next (
  code TEXT NOT NULL REFERENCES pace_rooms(code) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK (seat IN (0, 1)),
  seat_key TEXT NOT NULL UNIQUE,
  fighter INTEGER NOT NULL DEFAULT 0 CHECK (fighter BETWEEN 0 AND 8),
  costume INTEGER NOT NULL DEFAULT 0 CHECK (costume BETWEEN 0 AND 3),
  ready INTEGER NOT NULL DEFAULT 0 CHECK (ready IN (0, 1)),
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (code, seat)
);
--> statement-breakpoint
INSERT INTO pace_seats_school_next(code, seat, seat_key, fighter, costume, ready, last_seen)
SELECT code, seat, seat_key, fighter, costume, ready, last_seen FROM pace_seats;
--> statement-breakpoint
DROP TABLE pace_seats;
--> statement-breakpoint
ALTER TABLE pace_seats_school_next RENAME TO pace_seats;
