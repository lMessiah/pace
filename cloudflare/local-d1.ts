import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export class LocalStatement {
  private values: any[] = [];
  constructor(private db: DatabaseSync, private sql: string) {}
  bind(...values: any[]) { this.values = values; return this; }
  async first() { return this.db.prepare(this.sql).get(...this.values) || null; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.values) }; }
  async run() {
    const result = this.db.prepare(this.sql).run(...this.values);
    return { meta: { changes: Number(result.changes) } };
  }
}

export class LocalD1 {
  private db = new DatabaseSync(":memory:");
  constructor(schemaPath = "drizzle/0000_pace_rooms.sql") {
    this.db.exec(readFileSync(schemaPath, "utf8"));
    this.db.exec(readFileSync("drizzle/0001_roster_match_options.sql", "utf8"));
    this.db.exec(readFileSync("drizzle/0002_school_rulesets.sql", "utf8"));
    this.db.exec(readFileSync("drizzle/0003_master_seat.sql", "utf8"));
    this.db.exec(readFileSync("drizzle/0004_match_relay.sql", "utf8"));
    this.db.exec(readFileSync("drizzle/0005_fairy_seat.sql", "utf8"));
    this.db.exec(readFileSync("drizzle/0006_hibiki_seat.sql", "utf8"));
  }
  prepare(sql: string) { return new LocalStatement(this.db, sql); }
  async batch(statements: LocalStatement[]) {
    this.db.exec("BEGIN");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      this.db.exec("COMMIT");
      return results;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
