import Database from "better-sqlite3";
import QRCode from "qrcode";
import fs from "fs";
import path from "path";
import os from "os";

const DB_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "qrder.db");
const OUT_DIR = path.resolve(process.cwd(), "public/images/qr");

// Parse CLI arguments
const args = process.argv.slice(2);
function getArg(flag) {
  const idx = args.indexOf(flag);
  return idx > -1 && args[idx + 1] ? args[idx + 1] : null;
}

function detectLocalIp() {
  const override = getArg("--ip");
  if (override) return override;

  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name] || [];
    for (const iface of list) {
      if (iface.family === "IPv4" && !iface.internal) {
        const addr = iface.address;
        const lowerName = name.toLowerCase();

        if (
          lowerName.includes("wsl") ||
          lowerName.includes("hyper-v") ||
          lowerName.includes("vmware") ||
          lowerName.includes("virtualbox") ||
          lowerName.includes("vethernet") ||
          lowerName.includes("docker") ||
          addr.startsWith("169.254.")
        ) {
          continue;
        }

        let score = 0;
        if (lowerName.includes("wi-fi") || lowerName.includes("wlan") || lowerName.includes("wireless")) {
          score += 50;
        } else if (lowerName.includes("ethernet") || lowerName.includes("eth") || lowerName.includes("lan")) {
          score += 40;
        }
        if (addr.startsWith("192.168.")) score += 20;
        else if (addr.startsWith("10.")) score += 15;
        else if (addr.startsWith("172.")) score += 10;

        candidates.push({ name, address: addr, score });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.length > 0 ? candidates[0].address : "127.0.0.1";
}

async function main() {
  const hostIp = detectLocalIp();
  const port = getArg("--port") || process.env.PORT || "3000";
  const baseUrl = `http://${hostIp}:${port}`;

  console.log("==================================================================");
  console.log("  QRDER — Real Table QR Code Generator (Milestone 4)");
  console.log("==================================================================");
  console.log(`📡 Host Machine Local IP: ${hostIp}`);
  console.log(`🌐 Local Demonstration Base URL: ${baseUrl}`);
  console.log("==================================================================\n");

  if (!fs.existsSync(DB_FILE)) {
    console.error("❌ Database file not found at:", DB_FILE);
    process.exit(1);
  }

  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const db = new Database(DB_FILE);
  const tables = db.prepare(`
    SELECT id, restaurant_id, table_number, qr_code_token, is_active
    FROM restaurant_tables
    WHERE restaurant_id = 'demo-cafe'
    ORDER BY CAST(table_number AS INTEGER) ASC
  `).all();

  console.log(`Generating QR code cards for ${tables.length} tables...\n`);

  for (const t of tables) {
    const scanUrl = `${baseUrl}/scan/${encodeURIComponent(t.qr_code_token)}`;
    const svgPath = path.join(OUT_DIR, `${t.id}.svg`);
    const pngPath = path.join(OUT_DIR, `${t.id}.png`);

    // Generate SVG
    const svgString = await QRCode.toString(scanUrl, {
      type: "svg",
      margin: 2,
      color: { dark: "#250107", light: "#ffffff" },
    });
    fs.writeFileSync(svgPath, svgString, "utf-8");

    // Generate PNG
    await QRCode.toFile(pngPath, scanUrl, {
      width: 400,
      margin: 2,
      color: { dark: "#250107", light: "#ffffff" },
    });

    console.log(`  Table ${t.table_number}: ${scanUrl}`);
    console.log(`    Saved: public/images/qr/${t.id}.svg and .png`);
  }

  db.close();

  // Print Terminal ASCII QR Code for Table 05
  console.log("\n==================================================================");
  console.log("  DEMO SCAN: Table 05 QR Code (Scan with phone camera)");
  console.log(`  URL: ${baseUrl}/scan/qr-demo-cafe-table-05`);
  console.log("==================================================================\n");

  const table05Url = `${baseUrl}/scan/qr-demo-cafe-table-05`;
  const terminalQr = await QRCode.toString(table05Url, { type: "terminal", small: true });
  console.log(terminalQr);

  console.log("\n✅ All Table QR Codes generated successfully!");
  console.log("   Web Printable View: " + baseUrl + "/kitchen/tables");
}

main().catch((err) => {
  console.error("❌ Generation failed:", err);
  process.exit(1);
});
