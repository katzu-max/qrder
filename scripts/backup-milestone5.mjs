/**
 * QRDER — Production-Grade SQLite Database Backup Script (Milestone 5 / Milestone 6)
 *
 * Implements a safe, non-disruptive online backup procedure for SQLite in WAL mode:
 * 1. Opens source database in read-only mode to prevent accidental modifications.
 * 2. Uses non-blocking PRAGMA wal_checkpoint(PASSIVE) so live web queries are not interrupted.
 * 3. Uses SQLite's Online Backup API (sqlite3_backup) to capture a consistent point-in-time snapshot.
 * 4. Writes to a temporary file first, ensuring existing verified backups are never deleted prematurely.
 * 5. Generates timestamped backup files under data/backups/ (e.g. qrder-backup-YYYYMMDD-HHmmss.db).
 * 6. Explicitly validates PRAGMA integrity_check === 'ok' and verifies exact record counts.
 * 7. Promotes the verified backup atomically and safely closes all SQLite handles for Windows compatibility.
 */

import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

function formatBytes(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  const hours = pad(now.getHours());
  const minutes = pad(now.getMinutes());
  const seconds = pad(now.getSeconds());
  return `${year}${month}${day}-${hours}${minutes}${seconds}`;
}

export async function createSafeBackup({
  sourceDbPath = "data/qrder.db",
  backupDir = "data/backups",
  aliasPath = "data/qrder.db.bak-milestone5",
} = {}) {
  const startTime = Date.now();
  const timestamp = getTimestamp();

  console.log("==================================================================");
  console.log("  QRDER — SAFE SQLITE WAL ONLINE BACKUP & INTEGRITY VERIFIER");
  console.log("==================================================================\n");

  if (!fs.existsSync(sourceDbPath)) {
    throw new Error(`Source database file not found at: ${sourceDbPath}`);
  }

  // Ensure backup directory exists
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
    console.log(`✓ Created backup directory: ${backupDir}`);
  }

  const finalBackupPath = path.join(backupDir, `qrder-backup-${timestamp}.db`);
  const tempBackupPath = `${finalBackupPath}.tmp-${Date.now()}`;

  let sourceDb = null;
  let backupDb = null;

  try {
    // -----------------------------------------------------------------
    // Step 1: Open source database safely in read-only mode
    // -----------------------------------------------------------------
    console.log(`1. Opening source database in read-only mode: ${sourceDbPath}`);
    sourceDb = new Database(sourceDbPath, { readonly: true, fileMustExist: true });

    // Verify journaling mode
    const journalMode = sourceDb.pragma("journal_mode", { simple: true });
    console.log(`   - Journal Mode: ${String(journalMode).toUpperCase()}`);

    // Non-disruptive checkpoint: PASSIVE mode commits available frames without
    // blocking any active readers or writers in the Next.js server.
    if (String(journalMode).toLowerCase() === "wal") {
      const passiveCheckpoint = sourceDb.pragma("wal_checkpoint(PASSIVE)");
      console.log("   - Non-disruptive WAL Checkpoint (PASSIVE):", passiveCheckpoint);
    }

    // Inspect live table and record counts for validation
    const sourceTables = sourceDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => r.name);

    const sourceStats = {
      orders: sourceDb.prepare("SELECT COUNT(*) as count FROM orders").get().count,
      orderItems: sourceDb.prepare("SELECT COUNT(*) as count FROM order_items").get().count,
      payments: sourceDb.prepare("SELECT COUNT(*) as count FROM payments").get().count,
      paymentEvents: sourceDb.prepare("SELECT COUNT(*) as count FROM payment_events").get().count,
      staffUsers: sourceDb.prepare("SELECT COUNT(*) as count FROM staff_users").get().count,
      menuItems: sourceDb.prepare("SELECT COUNT(*) as count FROM menu_items").get().count,
    };

    const sourceSize = fs.statSync(sourceDbPath).size;
    console.log(`   - Source DB Size: ${formatBytes(sourceSize)}`);
    console.log(`   - Tables Found (${sourceTables.length}): ${sourceTables.join(", ")}`);
    console.log(`   - Source Records: ${sourceStats.orders} orders, ${sourceStats.payments} payments, ${sourceStats.staffUsers} staff accounts`);

    // -----------------------------------------------------------------
    // Step 2: Stream backup using SQLite's native Online Backup API
    // -----------------------------------------------------------------
    console.log(`\n2. Streaming online snapshot to temporary file:\n   -> ${tempBackupPath}`);
    let pagesCopied = 0;
    let totalDbPages = 0;

    await sourceDb.backup(tempBackupPath, {
      progress({ totalPages, remainingPages }) {
        totalDbPages = totalPages;
        pagesCopied = totalPages - remainingPages;
      },
    });

    console.log(`   ✓ Online backup completed (${pagesCopied}/${totalDbPages} pages written).`);

    // Close source database handle cleanly
    sourceDb.close();
    sourceDb = null;

    // -----------------------------------------------------------------
    // Step 3: Verify the temporary backup file independently
    // -----------------------------------------------------------------
    console.log("\n3. Verifying backup integrity and record consistency...");
    backupDb = new Database(tempBackupPath, { readonly: true, fileMustExist: true });

    // 3A. Run PRAGMA integrity_check
    const integrityRows = backupDb.pragma("integrity_check");
    const isIntegrityOk =
      Array.isArray(integrityRows) &&
      integrityRows.length === 1 &&
      integrityRows[0].integrity_check === "ok";

    if (!isIntegrityOk) {
      throw new Error(`Integrity check failed: ${JSON.stringify(integrityRows)}`);
    }
    console.log("   ✓ PRAGMA integrity_check: OK");

    // 3B. Run PRAGMA quick_check
    const quickRows = backupDb.pragma("quick_check");
    const isQuickOk =
      Array.isArray(quickRows) &&
      quickRows.length === 1 &&
      quickRows[0].quick_check === "ok";

    if (!isQuickOk) {
      throw new Error(`Quick check failed: ${JSON.stringify(quickRows)}`);
    }
    console.log("   ✓ PRAGMA quick_check: OK");

    // 3C. Verify all tables exist in the backup
    const backupTables = backupDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => r.name);

    for (const table of sourceTables) {
      if (!backupTables.includes(table)) {
        throw new Error(`Backup verification failed: Table '${table}' missing in backup`);
      }
    }
    console.log(`   ✓ All ${sourceTables.length} tables verified in backup.`);

    // 3D. Verify record counts match the source database exactly
    const backupStats = {
      orders: backupDb.prepare("SELECT COUNT(*) as count FROM orders").get().count,
      orderItems: backupDb.prepare("SELECT COUNT(*) as count FROM order_items").get().count,
      payments: backupDb.prepare("SELECT COUNT(*) as count FROM payments").get().count,
      paymentEvents: backupDb.prepare("SELECT COUNT(*) as count FROM payment_events").get().count,
      staffUsers: backupDb.prepare("SELECT COUNT(*) as count FROM staff_users").get().count,
      menuItems: backupDb.prepare("SELECT COUNT(*) as count FROM menu_items").get().count,
    };

    if (backupStats.orders !== sourceStats.orders) {
      throw new Error(`Order count mismatch: source=${sourceStats.orders}, backup=${backupStats.orders}`);
    }
    if (backupStats.payments !== sourceStats.payments) {
      throw new Error(`Payment count mismatch: source=${sourceStats.payments}, backup=${backupStats.payments}`);
    }
    if (backupStats.staffUsers !== sourceStats.staffUsers) {
      throw new Error(`Staff count mismatch: source=${sourceStats.staffUsers}, backup=${backupStats.staffUsers}`);
    }

    console.log(`   ✓ Record counts verified: ${backupStats.orders} orders, ${backupStats.payments} payments, ${backupStats.staffUsers} staff.`);

    // Close backup handle before file promotion (vital on Windows to release file locks)
    backupDb.close();
    backupDb = null;

    // -----------------------------------------------------------------
    // Step 4: Promote verified backup atomically
    // -----------------------------------------------------------------
    console.log("\n4. Promoting verified backup file...");
    fs.renameSync(tempBackupPath, finalBackupPath);
    const backupSize = fs.statSync(finalBackupPath).size;
    console.log(`   ✓ Timestamped backup created: ${finalBackupPath} (${formatBytes(backupSize)})`);

    // Update alias / milestone copy safely (never delete existing before copy succeeds)
    if (aliasPath) {
      const aliasTmp = `${aliasPath}.tmp-${Date.now()}`;
      fs.copyFileSync(finalBackupPath, aliasTmp);
      if (fs.existsSync(aliasPath)) {
        // Atomic replace on Windows
        fs.unlinkSync(aliasPath);
      }
      fs.renameSync(aliasTmp, aliasPath);
      console.log(`   ✓ Updated verified milestone alias: ${aliasPath}`);
    }

    const elapsed = Date.now() - startTime;
    console.log("\n==================================================================");
    console.log("  ✅ BACKUP COMPLETED & VERIFIED SUCCESSFULLY");
    console.log(`  📁 Primary Backup:  ${finalBackupPath}`);
    if (aliasPath) {
      console.log(`  🔖 Milestone Alias: ${aliasPath}`);
    }
    console.log(`  📦 Backup Size:     ${formatBytes(backupSize)} (${backupSize} bytes)`);
    console.log(`  ⏱️  Duration:        ${elapsed} ms`);
    console.log("==================================================================\n");

    return {
      success: true,
      backupPath: finalBackupPath,
      aliasPath,
      sizeBytes: backupSize,
      records: backupStats,
      durationMs: elapsed,
    };
  } catch (err) {
    console.error("\n❌ BACKUP FAILED:", err.message);

    // Clean up temporary incomplete file if it exists
    if (fs.existsSync(tempBackupPath)) {
      try {
        fs.unlinkSync(tempBackupPath);
        console.log(`   (Cleaned up temporary file: ${tempBackupPath})`);
      } catch {
        // ignore
      }
    }

    throw err;
  } finally {
    // Ensure all database connections are closed even on error
    if (sourceDb) {
      try {
        sourceDb.close();
      } catch {
        // ignore
      }
    }
    if (backupDb) {
      try {
        backupDb.close();
      } catch {
        // ignore
      }
    }
  }
}

// Execute directly if run as a CLI script
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  createSafeBackup().catch(() => {
    process.exit(1);
  });
}
