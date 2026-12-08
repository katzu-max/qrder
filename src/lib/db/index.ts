import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { seedDatabase } from "./seed";

// Database file path: data/qrder.db in project root
const DB_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "qrder.db");

// Global cached connection for Next.js hot module reloading
const globalForDb = globalThis as unknown as {
  qrderDbInstance?: Database.Database;
  qrderDbInitialized?: boolean;
};

export function getDb(customPath?: string): Database.Database {
  if (customPath) {
    const db = new Database(customPath, { timeout: 5000 });
    db.pragma("foreign_keys = ON");
    initializeSchema(db);
    return db;
  }

  if (!globalForDb.qrderDbInstance) {
    // Ensure data directory exists
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }

    const db = new Database(DB_FILE, {
      timeout: 5000,
    });

    // Configure pragmas for performance and data integrity
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    db.pragma("synchronous = NORMAL");

    globalForDb.qrderDbInstance = db;
  }

  // Auto-initialize tables and seed on first access if not yet initialized
  if (!globalForDb.qrderDbInitialized) {
    initializeSchema(globalForDb.qrderDbInstance);
    globalForDb.qrderDbInitialized = true;
  }

  return globalForDb.qrderDbInstance;
}

export function initializeSchema(db: Database.Database): void {
  // Read schema.sql or execute DDL
  const schemaPath = path.resolve(process.cwd(), "src/lib/db/schema.sql");
  if (fs.existsSync(schemaPath)) {
    const ddl = fs.readFileSync(schemaPath, "utf-8");
    db.exec(ddl);
  }

  // Auto-seed if restaurants table is empty
  try {
    const row = db.prepare("SELECT count(*) as count FROM restaurants").get() as { count: number };
    if (!row || row.count === 0) {
      seedDatabase(db);
    }
  } catch {
    // If table doesn't exist yet, it was just created above; seed it
    seedDatabase(db);
  }
}
