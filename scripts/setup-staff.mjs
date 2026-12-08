import Database from "better-sqlite3";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import readline from "readline";

const DB_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "qrder.db");
const SCHEMA_FILE = path.resolve(process.cwd(), "src/lib/db/schema.sql");

// Parse CLI args
const args = process.argv.slice(2);
function getArg(flag) {
  const idx = args.indexOf(flag);
  if (idx > -1 && args[idx + 1]) {
    return args[idx + 1];
  }
  return null;
}

function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  console.log("==================================================================");
  console.log("  QRDER — Kitchen Staff Account Setup Utility");
  console.log("  Local SQLite Demonstration Security");
  console.log("==================================================================\n");

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  const db = new Database(DB_FILE);
  db.pragma("foreign_keys = ON");

  // Ensure schema is up to date
  if (fs.existsSync(SCHEMA_FILE)) {
    const ddl = fs.readFileSync(SCHEMA_FILE, "utf-8");
    db.exec(ddl);
  }

  let username = getArg("--username");
  let password = getArg("--password");
  let displayName = getArg("--name");
  let role = getArg("--role") || "kitchen";
  let restaurantId = getArg("--restaurant") || "demo-cafe";

  if (!username) {
    username = await prompt("Enter staff username (e.g. 'chef-maria' or 'kitchen'): ");
  }
  if (!password) {
    password = await prompt("Enter staff password (min 6 characters): ");
  }
  if (!displayName) {
    displayName = await prompt("Enter display name (e.g. 'Chef Maria'): ");
  }

  username = username.trim().toLowerCase();
  password = password.trim();
  displayName = displayName.trim() || username;

  if (username.length < 3) {
    console.error("❌ Error: Username must be at least 3 characters.");
    process.exit(1);
  }
  if (password.length < 6) {
    console.error("❌ Error: Password must be at least 6 characters.");
    process.exit(1);
  }

  // Check if user already exists
  const existing = db.prepare("SELECT id, username FROM staff_users WHERE username = ?").get(username);
  if (existing) {
    console.log(`⚠️ User '${username}' already exists. Updating password...`);
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    db.prepare(`
      UPDATE staff_users
      SET password_hash = ?, salt = ?, display_name = ?, role = ?, is_active = 1
      WHERE username = ?
    `).run(hash, salt, displayName, role, username);
    console.log(`✅ Staff credentials successfully updated for '${username}'!\n`);
  } else {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    const id = crypto.randomUUID();

    db.prepare(`
      INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name, role, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).run(id, restaurantId, username, hash, salt, displayName, role);

    console.log(`✅ Kitchen staff account '${username}' created successfully!`);
    console.log(`   Assigned Restaurant: ${restaurantId}`);
    console.log(`   Display Name:        ${displayName}`);
    console.log(`   Role:                ${role}\n`);
  }

  db.close();
  console.log("You can now log in at: http://localhost:3000/kitchen");
}

main().catch((err) => {
  console.error("❌ Setup failed:", err.message);
  process.exit(1);
});
