import { spawn } from "child_process";
import os from "os";
import QRCode from "qrcode";

function detectLocalIp() {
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

async function start() {
  const hostIp = detectLocalIp();
  const port = process.env.PORT || "3000";
  const baseUrl = `http://${hostIp}:${port}`;
  const table05Url = `${baseUrl}/scan/qr-demo-cafe-table-05`;

  console.log("==================================================================");
  console.log("  🍽️  QRDER — LOCAL WI-FI DEMONSTRATION MODE");
  console.log("==================================================================");
  console.log(`  📡 Host Machine IP:     ${hostIp}`);
  console.log(`  📱 Customer Table 05:   ${table05Url}`);
  console.log(`  👨‍🍳 Kitchen Dashboard:   ${baseUrl}/kitchen`);
  console.log(`  💳 Staff Cashier Demo:  ${baseUrl}/kitchen/payments`);
  console.log(`  🖨️  Printable QR Cards:  ${baseUrl}/kitchen/tables`);
  console.log(`  📷 Photo Credits:       ${baseUrl}/credits`);
  console.log("==================================================================");
  console.log("\n  📱 Scan Table 05 with your phone (same Wi-Fi):\n");

  try {
    const qrAscii = await QRCode.toString(table05Url, { type: "terminal", small: true });
    console.log(qrAscii);
  } catch {
    // fallback if terminal ascii cannot be rendered
  }

  console.log("==================================================================");
  console.log("  Starting Next.js server on 0.0.0.0:3000...\n");

  const isWindows = process.platform === "win32";
  const cmd = isWindows ? "npx.cmd" : "npx";
  const child = spawn(cmd, ["next", "dev", "-H", "0.0.0.0", "-p", port], {
    stdio: "inherit",
    shell: true,
  });

  child.on("exit", (code) => {
    process.exit(code || 0);
  });
}

start().catch((err) => {
  console.error("Failed to start network demo:", err);
  process.exit(1);
});
